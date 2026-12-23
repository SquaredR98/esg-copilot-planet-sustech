"""The loop: `python -m training.trainer`.

Every 5 s: claim a queued job, run it. Any error is written on the job
('failed', plus "ERROR: …" in its log) and the loop keeps going, so one
bad job never stops the trainer.
"""

import os
import time

import psycopg

from training.trainer.claim import claim
from training.trainer.config import POLL_SECONDS, now
from training.trainer.run_job import run_job


def main():
    print(f"trainer started; polling every {POLL_SECONDS}s")
    with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
        while True:
            job = claim(conn)
            if not job:
                time.sleep(POLL_SECONDS)
                continue
            print(f"training job {job[0]} ({job[4]})")
            try:
                run_job(conn, job)
            except Exception as e:
                conn.execute(
                    """UPDATE training_job
                       SET status='failed', finished_at=%s, logs=logs || %s
                       WHERE id=%s""",
                    (now(), f"\nERROR: {e}", job[0]),
                )


if __name__ == "__main__":
    main()
