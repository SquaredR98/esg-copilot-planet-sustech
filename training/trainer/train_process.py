"""Run train_lora.py as a child process and wait for it, while
progress.sync_progress keeps the job row up to date in a thread.

    code, logs = run_train_lora(job_id, data, adapter_dir, base_hf,
                                'quick', work)
    code 0 = trained and saved; 3 = cancelled (nothing saved);
    anything else = failed (the last 50 log lines go on the job)

A child process, not an import: when training ends, the GPU memory it
held is fully freed, and a crash can't take the loop down with it.
"""

import subprocess
import sys
import threading
from pathlib import Path

from training.common import ROOT
from training.trainer.progress import sync_progress


def run_train_lora(job_id, data, adapter_dir, base_hf, preset, work: Path):
    progress = work / "progress.json"
    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "training.train_lora",
            *("--data", str(data), "--out", str(adapter_dir)),
            *("--base-model", base_hf, "--preset", preset),
            *("--progress-file", str(progress)),
        ],
        cwd=ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    stop = threading.Event()
    sync = threading.Thread(
        target=sync_progress, args=(job_id, progress, work, stop), daemon=True
    )
    sync.start()
    logs = list(proc.stdout)  # blocks per line until the child exits
    proc.wait()
    stop.set()
    sync.join()
    return proc.returncode, logs
