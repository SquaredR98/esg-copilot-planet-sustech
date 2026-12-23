"""The training settings handed to TRL's SFTTrainer.

From the preset (presets.json): epochs, batch size, gradient accumulation,
learning rate, max sequence length (quick: 1 epoch, lr 0.0002, 3072
tokens). Fixed here:
  - completion_only_loss: the loss counts only the assistant's JSON reply,
    not the prompt or the sources. The model learns HOW to answer (cite,
    quote, say not found), not to memorise the documents.
  - gradient_checkpointing: recompute instead of store; less GPU memory,
    a bit slower
  - logging_steps 1: a loss point every step, for the live chart
  - a checkpoint every 50 steps (keep 2), so --resume can continue
"""


def make_sft_config(cfg: dict, out_dir: str, has_eval: bool):
    import torch
    from trl import SFTConfig

    bf16 = torch.cuda.is_bf16_supported()
    return SFTConfig(
        output_dir=out_dir,
        num_train_epochs=cfg["epochs"],
        per_device_train_batch_size=cfg["batch_size"],
        gradient_accumulation_steps=cfg["grad_accum"],
        learning_rate=cfg["learning_rate"],
        lr_scheduler_type="cosine",
        warmup_steps=0.03,  # below 1 = a fraction: the first 3% of steps
        max_length=cfg["max_seq_len"],
        completion_only_loss=True,
        gradient_checkpointing=True,
        logging_steps=1,
        save_steps=50,
        save_total_limit=2,
        eval_strategy="epoch" if has_eval else "no",
        bf16=bf16,
        fp16=not bf16,
        report_to="none",
        seed=42,
    )
