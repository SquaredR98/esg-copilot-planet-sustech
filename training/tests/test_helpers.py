"""Trainer helpers that need no GPU and no database.

python -m unittest discover -s training/tests -t .   (or pnpm test:py)
"""

import json
import tempfile
import unittest
from pathlib import Path

from training.common import PRESETS_JSON
from training.lora.data import MIN_STEPS, fit_small_dataset
from training.trainer.export import export_examples
from training.trainer.record import model_version_name


class FakeConn:
    """Answers every execute() with the given rows; remembers the SQL."""

    def __init__(self, rows):
        self.rows, self.sql = rows, []

    def execute(self, sql, params=()):
        self.sql.append((sql, params))
        return self

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.rows[0]


class FitSmallDataset(unittest.TestCase):
    def test_35_examples_get_12_steps(self):
        # the real case in lora/data.py: quick preset, org01's 35 examples
        cfg = dict(PRESETS_JSON["presets"]["quick"])
        fit_small_dataset(cfg, 35)
        self.assertEqual(cfg["grad_accum"], 3)  # 35 // 3 = 11.7 -> 12 steps
        self.assertGreaterEqual(35 / cfg["grad_accum"], MIN_STEPS)

    def test_large_set_keeps_the_preset(self):
        cfg = dict(PRESETS_JSON["presets"]["standard"])
        fit_small_dataset(cfg, 6000)
        self.assertEqual(cfg["grad_accum"], 16)


class Presets(unittest.TestCase):
    def test_both_presets_have_every_setting_the_trainer_reads(self):
        keys = {"lora_r", "lora_alpha", "lora_dropout", "learning_rate",
                "epochs", "max_seq_len", "batch_size", "grad_accum",
                "max_examples"}  # fmt: skip
        for name in ("quick", "standard"):
            self.assertEqual(set(PRESETS_JSON["presets"][name]), keys)


class ExportExamples(unittest.TestCase):
    def test_one_jsonl_line_per_example_in_trl_format(self):
        system = {"role": "system", "content": "rules"}
        user = {"role": "user", "content": "<sources>…</sources>"}
        prompt = [system, user]
        target = '{"status":"answered","answer":"5670 kL. [1]"}'
        conn = FakeConn([(prompt, target)])
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "job" / "train.jsonl"
            self.assertEqual(export_examples(conn, "dsv_x", out), 1)
            line = json.loads(out.read_text().splitlines()[0])
        self.assertEqual(line["prompt"], prompt)
        self.assertEqual(
            line["completion"], [{"role": "assistant", "content": target}]
        )
        sql, params = conn.sql[0]
        self.assertIn("split='train'", sql)  # test examples never trained
        self.assertIn("status <> 'removed'", sql)
        self.assertEqual(params, ("dsv_x",))


class ModelVersionName(unittest.TestCase):
    def test_next_number_per_customer(self):
        self.assertEqual(model_version_name(FakeConn([(0,)]), "org01"),
                         "org01-esg-v1")  # fmt: skip
        self.assertEqual(model_version_name(FakeConn([(4,)]), "org01"),
                         "org01-esg-v5")  # fmt: skip


if __name__ == "__main__":
    unittest.main()
