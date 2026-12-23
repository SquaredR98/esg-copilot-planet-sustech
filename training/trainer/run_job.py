"""One training job from start to a draft model (see __init__.py).

    run_job(conn, ('tj_…', 'org01', 'dsv_dd2bf7f8d093',
                   'Qwen/Qwen2.5-1.5B-Instruct', 'quick'))
    -> artifacts/jobs/tj_…/train.jsonl (35 lines)
    -> artifacts/adapters/org01-esg-v1/ (add-on + model-q8_0.gguf)
    -> Ollama model 'org01-esg-v1'; model_version row (draft)
Raises on failure; __main__.py writes the error on the job.
"""

import json
import subprocess
import sys
import time

from psycopg.types.json import Jsonb

from training.common import CANCELLED_EXIT, ROOT
from training.trainer.config import ARTIFACTS, LLAMA_CPP, now
from training.trainer.export import export_examples
from training.trainer.ollama import unload_ollama
from training.trainer.progress import set_progress
from training.trainer.record import model_version_name, record_success
from training.trainer.train_process import run_train_lora


def run_job(conn, job):
    job_id, customer_id, dsv_id, base_hf, preset = job
    work = ARTIFACTS / "jobs" / job_id
    data = work / "train.jsonl"
    if export_examples(conn, dsv_id, data) == 0:
        raise RuntimeError("no training examples for this dataset version")
    name = model_version_name(conn, customer_id)
    adapter_dir = ARTIFACTS / "adapters" / name

    unload_ollama()
    t0 = time.time()
    code, logs = run_train_lora(
        job_id, data, adapter_dir, base_hf, preset, work
    )
    if code == CANCELLED_EXIT or (work / "CANCEL").exists():
        return mark_cancelled(conn, job_id, logs)
    if code != 0:
        raise RuntimeError("".join(logs[-50:]))

    set_progress(conn, job_id, 0.9, "merging the add-on, converting for Ollama")
    publish(adapter_dir, name, base_hf)
    meta = json.loads((adapter_dir / "train_meta.json").read_text())
    gguf = adapter_dir / "model-q8_0.gguf"
    hours = (time.time() - t0) / 3600
    record_success(conn, job, name, gguf, Jsonb(meta), logs, hours)
    # No test job to queue: the API's test worker finds this new draft
    # within 30 s and tests it (apps/api/src/modules/evaluation/test-worker.ts)


def mark_cancelled(conn, job_id, logs):
    """status is already 'cancelled' (set by the API); close the job."""
    conn.execute(
        "UPDATE training_job SET finished_at=%s, logs=%s WHERE id=%s",
        (now(), "".join(logs[-500:]) + "\ncancelled: nothing published",
         job_id),
    )  # fmt: skip
    print(f"job {job_id} cancelled")


def publish(adapter_dir, name, base_hf):
    """Merge + convert + `ollama create` (training/publish_to_ollama.py)."""
    subprocess.run(
        [
            sys.executable,
            "-m",
            "training.publish_to_ollama",
            *("--adapter", str(adapter_dir), "--name", name),
            *("--base-hf", base_hf, "--llama-cpp", LLAMA_CPP),
        ],
        cwd=ROOT,
        check=True,
    )
