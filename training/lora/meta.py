"""train_meta.json, written next to the add-on after training:
everything needed to rebuild or audit this model version.

Real (org01 v3, quick, 23 Dec):
    {"base_model": "Qwen/Qwen2.5-1.5B-Instruct", "preset": "quick",
     "settings": {"lora_r": 8, …, "grad_accum": 3, …},
     "train_examples": 35, "data_sha256": "e5623ce8…",
     "adapter_sha256": "6f88cb7f…", "seconds": 6,
     "gpu": "NVIDIA GeForce RTX 3060 Ti", "code_version": "54cb94fd…"}
The trainer loop stores it as the job's settings.
"""

import json
import time
from pathlib import Path

from training.common import git_sha, sha256_file


def write_meta(out: Path, args, cfg: dict, n_train: int, t0: float) -> dict:
    import torch

    gpu = torch.cuda.get_device_name(0) if torch.cuda.is_available() else "cpu"
    meta = {
        "base_model": args.base_model,
        "preset": args.preset,
        "settings": cfg,
        "train_examples": n_train,
        "data_sha256": sha256_file(Path(args.data)),
        "adapter_sha256": sha256_file(out / "adapter_model.safetensors"),
        "seconds": round(time.time() - t0),
        "gpu": gpu,
        "code_version": git_sha(),
    }
    (out / "train_meta.json").write_text(json.dumps(meta, indent=2))
    return meta
