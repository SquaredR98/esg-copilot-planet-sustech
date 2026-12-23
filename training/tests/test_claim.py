"""claim() against Postgres, on a TEMPORARY copy of training_job.

A temp table is private to this connection and is searched before the
real table, so the real SQL runs and no real job is ever touched; it is
dropped when the connection closes. Skipped when Postgres is not reachable.
"""

import os
import unittest

from training.trainer.claim import claim

URL = os.environ.get("DATABASE_URL", "postgres://esg:esg@localhost:5434/esg")


def connect():
    import psycopg

    return psycopg.connect(URL, autocommit=True, connect_timeout=3)


class Claim(unittest.TestCase):
    def setUp(self):
        try:
            self.conn = connect()
        except Exception as e:  # no database here: nothing to test against
            self.skipTest(f"Postgres not reachable: {e}")
        self.conn.execute(
            """CREATE TEMP TABLE training_job
               (LIKE public.training_job INCLUDING DEFAULTS)"""
        )
        for job_id, age in (("tj_new", "1 minute"), ("tj_old", "1 hour")):
            self.conn.execute(
                """INSERT INTO training_job (id, customer_id,
                     dataset_version_id, base_model, preset, created_at)
                   VALUES (%s, 'org01', 'dsv_x', 'Qwen/x', 'quick',
                           now() - %s::interval)""",
                (job_id, age),
            )

    def tearDown(self):
        self.conn.close()  # the temp table goes with the connection

    def test_takes_the_oldest_queued_job_and_marks_it_running(self):
        self.assertEqual(claim(self.conn)[0], "tj_old")
        self.assertEqual(claim(self.conn)[0], "tj_new")
        self.assertIsNone(claim(self.conn))  # nothing left
        status, gpu, code = self.conn.execute(
            """SELECT status, gpu, code_version FROM training_job
               WHERE id = 'tj_old'"""
        ).fetchone()
        self.assertEqual(status, "running")
        self.assertTrue(gpu and code)  # recorded for every job


if __name__ == "__main__":
    unittest.main()
