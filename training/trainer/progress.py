"""Progress of a running job, as the Training page sees it.

The progress bar: training is 0 .. 0.85, publishing 0.9, done 1.

sync_progress runs in its own thread while train_lora.py trains. Every 2 s:
  - progress.json (written by train_lora.py after every step), e.g.
    {"step": 1, "max_steps": 2, "loss": [{"step": 1, "loss": 2.5003}]}
    -> job.progress = 0.85 * 1 / 2 = 0.425, job.loss_history = the list
  - job.status became 'cancelled' (Cancel button) -> create the CANCEL
    file; train_lora.py checks it after every step and stops
"""

import json
import os
import threading
from pathlib import Path

import psycopg
from psycopg.types.json import Jsonb

TRAIN_SHARE = 0.85


def set_progress(conn, job_id: str, value: float, note: str):
    """Jump the bar (e.g. 0.9) and add a '== note' line to the job log."""
    conn.execute(
        "UPDATE training_job SET progress=%s, logs=logs || %s WHERE id=%s",
        (value, f"\n== {note}", job_id),
    )


def sync_progress(
    job_id: str, progress: Path, work: Path, stop: threading.Event
):
    # Own connection: a psycopg connection must not be shared by threads.
    with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as c:
        while not stop.wait(2):
            p = _read(progress)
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


def _read(progress: Path):
    try:
        return json.loads(progress.read_text())
    except (OSError, ValueError):
        return None  # not written yet, or half-written
