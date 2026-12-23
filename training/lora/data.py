"""The training data, and the step size that suits its amount.

load_examples('artifacts/jobs/tj_…/train.jsonl', None, cfg)
  -> (train, eval) Hugging Face datasets; train shuffled (seed 42) and cut
     to cfg['max_examples']; eval None unless --eval-data was given.

fit_small_dataset: one optimizer step = batch_size * grad_accum examples
  (quick preset: 1 * 16 = 16). org01's 35 examples would give ~2 steps per
  epoch: too few to learn and no loss points for the chart. So grad_accum
  shrinks until one epoch has at least MIN_STEPS (10) steps.
  Example (real numbers): 35 examples -> grad_accum = max(1, 35 // (1 * 10))
  = 3 -> 3 examples per step -> 12 steps.
The values actually used are saved in train_meta.json.

KNOWN ISSUE (23 Dec): 31 of org01's 35 examples are longer than the quick
preset's max_seq_len (1536 tokens; median 2143, max 2823, because each
carries up to 6 sources), and TRL leaves them out: the real run made 2
steps on ~4 examples. To decide before the real training run.
"""

MIN_STEPS = 10


def load_examples(data: str, eval_data: str | None, cfg: dict):
    from datasets import load_dataset

    files = {"train": data, **({"test": eval_data} if eval_data else {})}
    ds = load_dataset("json", data_files=files)
    train = (
        ds["train"]
        .shuffle(seed=42)
        .select(range(min(len(ds["train"]), cfg["max_examples"])))
    )
    return train, ds.get("test")


def fit_small_dataset(cfg: dict, n_examples: int) -> None:
    per_step = cfg["batch_size"] * cfg["grad_accum"]
    if n_examples / per_step < MIN_STEPS:
        cfg["grad_accum"] = max(
            1, n_examples // (cfg["batch_size"] * MIN_STEPS)
        )
