"""Register a trained LoRA add-on with Ollama as a new model version.
Runs on the GPU PC.

    python -m training.publish_to_ollama \
        --adapter artifacts/adapters/org01-esg-v1 --name org01-esg-v1 \
        --base-ollama qwen2.5:1.5b-instruct \
        --base-hf Qwen/Qwen2.5-1.5B-Instruct \
        --llama-cpp ../llama.cpp [--expected-sha256 <from model registry>]

Steps:
  1. Convert the PEFT adapter (safetensors) to a GGUF LoRA with llama.cpp's
     convert_lora_to_gguf.py (Ollama runs GGUF).
  2. Verify the checksum against the model registry (refuse to load unknown
     files).
  3. Write a Modelfile:   FROM <base tag>  +  ADAPTER ./adapter.gguf
     Ollama stores the base weights once; each customer version adds only the
     small adapter layer -> "one shared base, many add-ons".
  4. `ollama create <name>` -> the chat API can now ask for model=<name>.

VERIFY ON THE GPU PC: the Ollama base must be the same model as the one
trained (Qwen2.5-1.5B-Instruct). Ollama's base is 4-bit quantised; the adapter
is applied on top of it, which matches how QLoRA trained it, but compare scores
against the HF model once and note any gap in TRAINING.md.
"""

import argparse
import hashlib
import subprocess
import sys
from pathlib import Path


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--adapter", required=True, type=Path)
    ap.add_argument("--name", required=True)
    ap.add_argument("--base-ollama", required=True)
    ap.add_argument("--base-hf", required=True)
    ap.add_argument(
        "--llama-cpp",
        required=True,
        type=Path,
        help="path to a llama.cpp checkout",
    )
    ap.add_argument(
        "--expected-sha256",
        help="adapter.gguf checksum from the registry, if already recorded",
    )
    a = ap.parse_args()

    gguf = a.adapter / "adapter.gguf"
    if not gguf.exists():
        subprocess.run(
            [
                sys.executable,
                str(a.llama_cpp / "convert_lora_to_gguf.py"),
                str(a.adapter),
                "--base-model-id",
                a.base_hf,
                "--outfile",
                str(gguf),
            ],
            check=True,
        )

    digest = sha256(gguf)
    if a.expected_sha256 and digest != a.expected_sha256:
        sys.exit(
            f"checksum mismatch: {digest} != {a.expected_sha256} — "
            "refusing to publish"
        )

    (a.adapter / "Modelfile").write_text(
        f"FROM {a.base_ollama}\nADAPTER ./adapter.gguf\n"
    )
    subprocess.run(
        ["ollama", "create", a.name, "-f", "Modelfile"],
        cwd=a.adapter,
        check=True,
    )
    print(f"created ollama model {a.name}  adapter sha256={digest}")


if __name__ == "__main__":
    main()
