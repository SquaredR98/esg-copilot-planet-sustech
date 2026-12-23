"""Train a LoRA add-on on question/answer pairs (QLoRA: base model loaded in
4-bit).

Standalone, so the SAME script runs on the GPU PC (via training/trainer.py),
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
import hashlib
import json
import subprocess
import sys
import time
from pathlib import Path

# Presets are shared with the Node API (one source of truth)
PRESETS_FILE = (
    Path(__file__).resolve().parents[1]
    / "packages"
    / "shared"
    / "src"
    / "presets.json"
)
PRESETS = json.loads(PRESETS_FILE.read_text())["presets"]


MIN_STEPS = 10  # optimizer steps per epoch, at least
CANCELLED_EXIT = 3  # exit code the trainer reads as "cancelled"


def main() -> None:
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
    args = ap.parse_args()

    import torch
    from datasets import load_dataset
    from peft import LoraConfig
    from transformers import (
        AutoModelForCausalLM,
        AutoTokenizer,
        BitsAndBytesConfig,
        TrainerCallback,
    )
    from trl import SFTConfig, SFTTrainer

    cfg = PRESETS[args.preset]
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    # --- 1. base model in 4-bit (fits a 1.5B model in ~2GB of VRAM) ---------
    bnb = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=torch.bfloat16
        if torch.cuda.is_bf16_supported()
        else torch.float16,
    )
    tok = AutoTokenizer.from_pretrained(args.base_model)
    model = AutoModelForCausalLM.from_pretrained(
        args.base_model, quantization_config=bnb, device_map="auto"
    )

    # --- 2. the add-on ----------------------------------------------------
    lora = LoraConfig(
        r=cfg["lora_r"],
        lora_alpha=cfg["lora_alpha"],
        lora_dropout=cfg["lora_dropout"],
        target_modules=[
            "q_proj",
            "k_proj",
            "v_proj",
            "o_proj",
            "gate_proj",
            "up_proj",
            "down_proj",
        ],
        task_type="CAUSAL_LM",
    )

    # --- 3. data ----------------------------------------------------------
    files = {
        "train": args.data,
        **({"test": args.eval_data} if args.eval_data else {}),
    }
    ds = load_dataset("json", data_files=files)
    train = (
        ds["train"]
        .shuffle(seed=42)
        .select(range(min(len(ds["train"]), cfg["max_examples"])))
    )

    # Small datasets: with 16 examples per optimizer step, 36 examples would
    # be ~2 steps, which learns almost nothing and logs no loss. Shrink the
    # accumulation so one epoch has at least MIN_STEPS steps. The values
    # actually used are saved in train_meta.json.
    per_step = cfg["batch_size"] * cfg["grad_accum"]
    if len(train) / per_step < MIN_STEPS:
        cfg["grad_accum"] = max(
            1, len(train) // (cfg["batch_size"] * MIN_STEPS)
        )

    # --- 4. progress reporting (loss chart + cancel) ------------------------
    class Progress(TrainerCallback):
        def __init__(self):
            self.loss = []

        def on_log(self, a, state, control, logs=None, **kw):
            if logs and "loss" in logs:
                self.loss.append(
                    {"step": state.global_step, "loss": round(logs["loss"], 4)}
                )
            if args.progress_file:
                p = Path(args.progress_file)
                Path(p).write_text(
                    json.dumps(
                        {
                            "step": state.global_step,
                            "max_steps": state.max_steps,
                            "loss": self.loss,
                        }
                    )
                )
                if (
                    p.parent / "CANCEL"
                ).exists():  # worker creates this file on cancel
                    control.should_training_stop = True

    sft = SFTConfig(
        output_dir=str(out / "checkpoints"),
        num_train_epochs=cfg["epochs"],
        per_device_train_batch_size=cfg["batch_size"],
        gradient_accumulation_steps=cfg["grad_accum"],
        learning_rate=cfg["learning_rate"],
        lr_scheduler_type="cosine",
        warmup_steps=0.03,  # below 1 = a fraction: the first 3% of steps
        max_length=cfg["max_seq_len"],
        completion_only_loss=True,  # learn the answers, not the prompt/sources
        gradient_checkpointing=True,  # trade speed for memory (6GB laptop GPU)
        logging_steps=1,  # a loss point every step (live chart)
        save_steps=50,
        save_total_limit=2,  # checkpoints -> resumable
        eval_strategy="epoch" if args.eval_data else "no",
        bf16=torch.cuda.is_bf16_supported(),
        fp16=not torch.cuda.is_bf16_supported(),
        report_to="none",
        seed=42,
    )
    trainer = SFTTrainer(
        model=model,
        args=sft,
        train_dataset=train,
        eval_dataset=ds.get("test"),
        processing_class=tok,
        peft_config=lora,
        callbacks=[Progress()],
    )

    t0 = time.time()
    trainer.train(resume_from_checkpoint=args.resume or None)
    if (
        args.progress_file
        and (Path(args.progress_file).parent / "CANCEL").exists()
    ):
        # Cancelled: save nothing, so a half-trained model is never published.
        print("cancelled: adapter not saved")
        sys.exit(CANCELLED_EXIT)
    trainer.save_model(
        str(out)
    )  # saves ONLY the adapter (adapter_model.safetensors)

    # --- 5. record everything needed to rebuild this version ----------------
    weights = out / "adapter_model.safetensors"
    meta = {
        "base_model": args.base_model,
        "preset": args.preset,
        "settings": cfg,
        "train_examples": len(train),
        "data_sha256": _sha(Path(args.data)),
        "adapter_sha256": _sha(weights),
        "seconds": round(time.time() - t0),
        "gpu": torch.cuda.get_device_name(0)
        if torch.cuda.is_available()
        else "cpu",
        "code_version": _git_sha(),
    }
    (out / "train_meta.json").write_text(json.dumps(meta, indent=2))
    print(json.dumps(meta, indent=2))


def _sha(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def _git_sha() -> str:
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "HEAD"], text=True
        ).strip()
    except Exception:
        return "unknown"


if __name__ == "__main__":
    main()
