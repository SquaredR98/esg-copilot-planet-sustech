"""The base model, loaded in 4-bit, and the LoRA add-on trained on top.

4-bit (QLoRA, "nf4"): the 1.5B model's weights take ~1 GB instead of
~3 GB, so training fits an 8 GB GPU. The base stays frozen.

LoRA: small trainable matrices added next to the attention (q/k/v/o) and
MLP (gate/up/down) layers of all 28 blocks. Only they learn: with the
quick preset's rank 8 that is ~9.2 million of 1.5 billion weights (~0.6%),
saved as adapter_model.safetensors (real: 18.5 MB = 9.2 M x 2 bytes).
"""

LORA_TARGETS = [
    "q_proj",
    "k_proj",
    "v_proj",
    "o_proj",
    "gate_proj",
    "up_proj",
    "down_proj",
]


def load_base_4bit(base_model: str):
    """-> (model, tokenizer). Downloads once into the Hugging Face cache."""
    import torch
    from transformers import (
        AutoModelForCausalLM,
        AutoTokenizer,
        BitsAndBytesConfig,
    )

    bnb = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=torch.bfloat16
        if torch.cuda.is_bf16_supported()
        else torch.float16,
    )
    tok = AutoTokenizer.from_pretrained(base_model)
    model = AutoModelForCausalLM.from_pretrained(
        base_model, quantization_config=bnb, device_map="auto"
    )
    return model, tok


def lora_config(cfg: dict):
    from peft import LoraConfig

    return LoraConfig(
        r=cfg["lora_r"],
        lora_alpha=cfg["lora_alpha"],
        lora_dropout=cfg["lora_dropout"],
        target_modules=LORA_TARGETS,
        task_type="CAUSAL_LM",
    )
