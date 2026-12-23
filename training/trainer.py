"""GPU trainer loop — runs on the GPU PC.

    python -m training.trainer

(needs DATABASE_URL pointing at the app's Postgres)

The contract with the Node app is the `training_job` table (no HTTP between
the two):
  1. Claim the oldest job with status='queued' (FOR UPDATE SKIP LOCKED: safe
     with several GPU workers)
  2. Export that dataset version's kept TRAIN examples to JSONL (test
     examples never leave the DB)
  3. Unload Ollama models (8 GB GPU can't hold Ollama + training), run
     train_lora.py
  4. While it runs: copy progress + loss into the row; if the row becomes
     'cancelled', stop training
  5. On success: register the adapter in Ollama and insert a draft
     model_version with its checksum
"""

import json
import os
import subprocess
import sys
import threading
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import psycopg
from psycopg.types.json import Jsonb

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "artifacts"
OLLAMA = os.environ.get("OLLAMA_URL", "http://localhost:11434")
BASE_OLLAMA = os.environ.get("BASE_MODEL", "qwen2.5:1.5b-instruct")
LLAMA_CPP = os.environ.get("LLAMA_CPP_DIR", str(ROOT / "tools" / "llama.cpp"))
PRESETS = json.loads((ROOT / "packages/shared/src/presets.json").read_text())
POLL_SECONDS = 5


def now():
    return datetime.now(timezone.utc)


def claim(conn):
    with conn.transaction():
        row = conn.execute(
            """SELECT id, customer_id, dataset_version_id, base_model, preset
               FROM training_job
               WHERE status = 'queued'
               ORDER BY created_at
               LIMIT 1
               FOR UPDATE SKIP LOCKED"""
        ).fetchone()
        if row:
            gpu = _gpu_name()
            conn.execute(
                """UPDATE training_job
                   SET status='running', started_at=%s, gpu=%s,
                       code_version=%s
                   WHERE id=%s""",
                (now(), gpu, _git_sha(), row[0]),
            )
    return row


def export_examples(conn, dataset_version_id: str, out: Path) -> int:
    rows = conn.execute(
        # target = the exact JSON reply chat expects (built in Node,
        # packages/shared/src/examples.ts), not the plain answer text
        """SELECT prompt, target FROM training_example
           WHERE dataset_version_id=%s AND split='train'
             AND status <> 'removed'
             AND prompt IS NOT NULL AND target IS NOT NULL""",
        (dataset_version_id,),
    ).fetchall()
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", encoding="utf-8") as f:
        for prompt, target in rows:
            f.write(
                json.dumps(
                    {
                        "prompt": prompt,
                        "completion": [
                            {"role": "assistant", "content": target}
                        ],
                    }
                )
                + "\n"
            )
    return len(rows)


def unload_ollama():
    try:
        with urllib.request.urlopen(f"{OLLAMA}/api/ps", timeout=10) as r:
            models = json.load(r).get("models", [])
        for m in models:
            req = urllib.request.Request(
                f"{OLLAMA}/api/generate",
                method="POST",
                data=json.dumps({"model": m["name"], "keep_alive": 0}).encode(),
                headers={"Content-Type": "application/json"},
            )
            urllib.request.urlopen(req, timeout=30).read()
    except OSError as e:
        print(f"warning: could not unload Ollama models: {e}")


TRAIN_SHARE = 0.85  # progress bar: training 0..85%, publishing the rest
CANCELLED_EXIT = 3  # train_lora.py exits with this when cancelled


def set_progress(conn, job_id: str, value: float, note: str):
    conn.execute(
        "UPDATE training_job SET progress=%s, logs=logs || %s WHERE id=%s",
        (value, f"\n== {note}", job_id),
    )


def sync_progress(
    job_id: str, progress: Path, work: Path, stop: threading.Event
):
    """Every 2 s while training runs: copy step + loss from the progress file
    into the job row (the page polls it), and pass a cancel on to
    train_lora.py by creating the CANCEL file it checks after every step.
    Own DB connection: a psycopg connection must not be shared by threads."""
    with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as c:
        while not stop.wait(2):
            try:
                p = json.loads(progress.read_text())
            except (OSError, ValueError):
                p = None  # not written yet, or half-written
            if p and p.get("max_steps"):
                c.execute(
                    """UPDATE training_job SET progress=%s, loss_history=%s
                       WHERE id=%s AND status='running'""",
                    (
                        TRAIN_SHARE * p["step"] / p["max_steps"],
                        Jsonb(p["loss"]),
                        job_id,
                    ),
                )
            row = c.execute(
                "SELECT status FROM training_job WHERE id=%s", (job_id,)
            ).fetchone()
            if row and row[0] == "cancelled":
                (work / "CANCEL").touch()


def run_job(conn, job):
    job_id, customer_id, dsv_id, base_hf, preset = job
    work = ARTIFACTS / "jobs" / job_id
    data = work / "train.jsonl"
    n = export_examples(conn, dsv_id, data)
    if n == 0:
        raise RuntimeError("no training examples for this dataset version")

    version_no = (
        conn.execute(
            "SELECT count(*) FROM model_version WHERE customer_id=%s",
            (customer_id,),
        ).fetchone()[0]
        + 1
    )
    name = f"{customer_id}-esg-v{version_no}"
    adapter_dir = ARTIFACTS / "adapters" / name
    progress = work / "progress.json"

    unload_ollama()
    t0 = time.time()
    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "training.train_lora",
            "--data",
            str(data),
            "--out",
            str(adapter_dir),
            "--base-model",
            base_hf,
            "--preset",
            preset,
            "--progress-file",
            str(progress),
        ],
        cwd=ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    logs: list[str] = []
    stop = threading.Event()
    sync = threading.Thread(
        target=sync_progress, args=(job_id, progress, work, stop), daemon=True
    )
    sync.start()
    for line in proc.stdout:  # blocks per line; the thread does the syncing
        logs.append(line)
    proc.wait()
    stop.set()
    sync.join()

    if proc.returncode == CANCELLED_EXIT or (work / "CANCEL").exists():
        conn.execute(
            "UPDATE training_job SET finished_at=%s, logs=%s WHERE id=%s",
            (
                now(),
                "".join(logs[-500:]) + "\ncancelled: nothing published",
                job_id,
            ),
        )
        print(f"job {job_id} cancelled")
        return
    if proc.returncode != 0:
        raise RuntimeError("".join(logs[-50:]))

    set_progress(
        conn, job_id, 0.9, "merging the add-on and converting for Ollama"
    )

    meta = json.loads((adapter_dir / "train_meta.json").read_text())
    subprocess.run(
        [
            sys.executable,
            "-m",
            "training.publish_to_ollama",
            "--adapter",
            str(adapter_dir),
            "--name",
            name,
            "--base-hf",
            base_hf,
            "--llama-cpp",
            LLAMA_CPP,
        ],
        cwd=ROOT,
        check=True,
    )
    gguf_sha = _sha(adapter_dir / "model-q8_0.gguf")

    hours = (time.time() - t0) / 3600
    with conn.transaction():
        conn.execute(
            """INSERT INTO model_version (id, customer_id, job_id, base_model,
                 dataset_version_id, addon_uri, sha256, status)
               VALUES (%s,%s,%s,%s,%s,%s,%s,'draft')""",
            (
                name,
                customer_id,
                job_id,
                BASE_OLLAMA,
                dsv_id,
                str(adapter_dir / "model-q8_0.gguf"),
                gguf_sha,
            ),
        )
        conn.execute(
            """UPDATE training_job
               SET status='succeeded', progress=1, finished_at=%s,
                   cost_usd=%s, logs=%s, settings=%s
               WHERE id=%s""",
            (
                now(),
                round(hours * PRESETS["gpu_usd_per_hour"], 4),
                "".join(logs[-500:]),
                Jsonb(meta),
                job_id,
            ),
        )
        conn.execute(
            """UPDATE customer SET gpu_hours_used = gpu_hours_used + %s
               WHERE id=%s""",
            (hours, customer_id),
        )
    # TODO: enqueue the Node 'evaluate' job for this model version (base vs
    # previous vs new)


def main():
    url = os.environ["DATABASE_URL"]
    print(f"trainer started; polling every {POLL_SECONDS}s")
    with psycopg.connect(url, autocommit=True) as conn:
        while True:
            job = claim(conn)
            if not job:
                time.sleep(POLL_SECONDS)
                continue
            print(f"training job {job[0]} ({job[4]})")
            try:
                run_job(conn, job)
            except Exception as e:
                # record the failure on the job; keep the loop alive
                conn.execute(
                    """UPDATE training_job
                       SET status='failed', finished_at=%s, logs=logs || %s
                       WHERE id=%s""",
                    (now(), f"\nERROR: {e}", job[0]),
                )


def _sha(p: Path) -> str:
    import hashlib

    h = hashlib.sha256()
    with p.open("rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def _gpu_name() -> str:
    try:
        return subprocess.check_output(
            ["nvidia-smi", "--query-gpu=name", "--format=csv,noheader"],
            text=True,
        ).strip()
    except Exception:
        return "unknown"


def _git_sha() -> str:
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=ROOT, text=True
        ).strip()
    except Exception:
        return "unknown"


if __name__ == "__main__":
    main()
