"""Take the oldest queued job and mark it running.

    claim(conn) -> ('tj_…', 'org01', 'dsv_dd2bf7f8d093',
                    'Qwen/Qwen2.5-1.5B-Instruct', 'quick') or None

FOR UPDATE SKIP LOCKED: two GPU workers never take the same job; the
second one skips the locked row and takes the next.
"""

import subprocess

from training.common import git_sha
from training.trainer.config import now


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
            conn.execute(
                """UPDATE training_job
                   SET status='running', started_at=%s, gpu=%s,
                       code_version=%s
                   WHERE id=%s""",
                (now(), gpu_name(), git_sha(), row[0]),
            )
    return row


def gpu_name() -> str:
    """'NVIDIA GeForce RTX 3060 Ti' (as nvidia-smi names it) or 'unknown'."""
    try:
        return subprocess.check_output(
            ["nvidia-smi", "--query-gpu=name", "--format=csv,noheader"],
            text=True,
        ).strip()
    except Exception:
        return "unknown"
