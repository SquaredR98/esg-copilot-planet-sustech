"""Train a LoRA add-on on question/answer pairs (QLoRA: base model loaded in
4-bit).

Standalone, so the SAME script runs on the GPU PC (via training/trainer/),
Colab or Kaggle:
    python -m training.train_lora --data train.jsonl \
        --out artifacts/adapters/org01-esg-v1 --preset quick

Input JSONL, one example per line, in TRL's conversational prompt/completion
format. The prompt is rendered by the Node app with the production prompt
(packages/shared/src/prompts.ts):
    {"prompt": [{"role": "system", ...}, {"role": "user", ...}],
     "completion": [{"role": "assistant", ...}]}
With this format TRL computes the loss on the completion only (works with any
chat template).

------------------------------------------------------------------------------
HOW FINE-TUNING WORKS (short version)
  1. Load a pre-trained model (it already speaks English and reasons).
  2. Freeze all its weights; attach small trainable LoRA matrices to the
     attention/MLP layers. Only those (~0.5-2% of params) are trained.
  3. Show it examples. For each, it predicts the assistant's answer token by
     token; the "loss" measures how wrong the prediction was. The optimiser
     nudges the LoRA weights to reduce loss. Loss falling = it is learning.
  4. Save only the LoRA weights (tens of MB). At serving time: base + add-on.
We compute loss only on the assistant's answer (not on the prompt/sources),
so the model learns *how to answer*, not to memorise the documents' text.
------------------------------------------------------------------------------
"""

import argparse
import json
import sys
import time
from pathlib import Path

from training.common import CANCELLED_EXIT, PRESETS_JSON
from training.lora.base_model import load_base_4bit, lora_config
from training.lora.data import fit_small_dataset, load_examples
from training.lora.meta import write_meta
from training.lora.progress import make_progress_callback, was_cancelled
from training.lora.sft_config import make_sft_config

PRESETS = PRESETS_JSON["presets"]


def parse_args():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--eval-data")
    ap.add_argument("--out", required=True)
    ap.add_argument("--base-model", default="Qwen/Qwen2.5-1.5B-Instruct")
    ap.add_argument("--preset", default="quick", choices=list(PRESETS))
    ap.add_argument(
        "--resume",
        action="store_true",
        help="resume from the latest checkpoint in --out",
    )
    ap.add_argument(
        "--progress-file", help="JSON file the worker polls for progress/loss"
    )
    return ap.parse_args()


def main() -> None:
    args = parse_args()
    cfg = dict(PRESETS[args.preset])
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    model, tok = load_base_4bit(args.base_model)
    train, eval_set = load_examples(args.data, args.eval_data, cfg)
    fit_small_dataset(cfg, len(train))

    from trl import SFTTrainer

    trainer = SFTTrainer(
        model=model,
        args=make_sft_config(cfg, str(out / "checkpoints"), bool(eval_set)),
        train_dataset=train,
        eval_dataset=eval_set,
        processing_class=tok,
        peft_config=lora_config(cfg),
        callbacks=[make_progress_callback(args.progress_file)],
    )
    t0 = time.time()
    trainer.train(resume_from_checkpoint=args.resume or None)
    if was_cancelled(args.progress_file):
        # Save nothing, so a half-trained model is never published.
        print("cancelled: adapter not saved")
        sys.exit(CANCELLED_EXIT)
    trainer.save_model(str(out))  # ONLY the add-on (adapter_model.safetensors)
    meta = write_meta(out, args, cfg, len(train), t0)
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
