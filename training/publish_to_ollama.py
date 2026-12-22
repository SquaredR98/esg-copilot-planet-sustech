"""Register a trained LoRA add-on with Ollama as a new model version.
Runs on the GPU PC.

    python -m training.publish_to_ollama \
        --adapter artifacts/adapters/org01-esg-v1 --name org01-esg-v1 \
        --base-hf Qwen/Qwen2.5-1.5B-Instruct \
        --llama-cpp tools/llama.cpp [--expected-sha256 <from registry>]

Ollama (0.40+) no longer loads LoRA add-ons ("LoRA adapters are no longer
supported"), so each version is served as a merged model:
  1. Merge: base model (bf16, local Hugging Face cache) + add-on -> a normal
     model with the training baked in (peft merge_and_unload).
  2. Convert it to ONE GGUF file, 8-bit (llama.cpp convert_hf_to_gguf.py,
     --outtype q8_0, ~1.6 GB). Ollama runs GGUF.
  3. Verify the checksum against the model registry (refuse unknown files).
  4. Modelfile `FROM ./model-q8_0.gguf` -> `ollama create <name>`.
The add-on (adapter_model.safetensors, tens of MB) stays the real artifact of
the version: production would serve it with vLLM multi-LoRA (one shared base,
many add-ons) instead of a merged copy per customer.
"""

import argparse
import hashlib
import shutil
import subprocess
import sys
from pathlib import Path

GGUF_NAME = "model-q8_0.gguf"


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def merge(adapter: Path, base_hf: str, out: Path) -> None:
    """Base + add-on -> one normal model folder (safetensors)."""
    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer

    # local_files_only: use the exact base the add-on was trained on, from
    # the cache; never download here
    base = AutoModelForCausalLM.from_pretrained(
        base_hf, dtype=torch.bfloat16, local_files_only=True
    )
    model = PeftModel.from_pretrained(base, str(adapter)).merge_and_unload()
    model.save_pretrained(out)
    AutoTokenizer.from_pretrained(str(adapter)).save_pretrained(out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--adapter", required=True, type=Path)
    ap.add_argument("--name", required=True)
    ap.add_argument("--base-hf", required=True)
    ap.add_argument(
        "--llama-cpp",
        required=True,
        type=Path,
        help="path to llama.cpp (only its Python converter is used)",
    )
    ap.add_argument(
        "--expected-sha256",
        help="GGUF checksum from the registry, if already recorded",
    )
    a = ap.parse_args()

    gguf = a.adapter / GGUF_NAME
    if not gguf.exists():
        merged = a.adapter / "merged"
        merge(a.adapter, a.base_hf, merged)
        subprocess.run(
            [
                sys.executable,
                str(a.llama_cpp / "convert_hf_to_gguf.py"),
                str(merged),
                "--outtype",
                "q8_0",
                "--outfile",
                str(gguf),
            ],
            check=True,
        )
        shutil.rmtree(merged)  # 3 GB, not needed once the GGUF exists

    digest = sha256(gguf)
    if a.expected_sha256 and digest != a.expected_sha256:
        sys.exit(
            f"checksum mismatch: {digest} != {a.expected_sha256} — "
            "refusing to publish"
        )

    (a.adapter / "Modelfile").write_text(f"FROM ./{GGUF_NAME}\n")
    subprocess.run(
        ["ollama", "create", a.name, "-f", "Modelfile"],
        cwd=a.adapter,
        check=True,
    )
    print(f"created ollama model {a.name}  gguf sha256={digest}")


if __name__ == "__main__":
    main()
