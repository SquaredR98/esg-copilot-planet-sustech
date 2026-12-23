"""Settings of the trainer loop (all from environment variables)."""

import os
from datetime import datetime, timezone

from training.common import PRESETS_JSON, ROOT

ARTIFACTS = ROOT / "artifacts"  # jobs/<id>/ and adapters/<model>/
OLLAMA = os.environ.get("OLLAMA_URL", "http://localhost:11434")
BASE_OLLAMA = os.environ.get("BASE_MODEL", "qwen2.5:1.5b-instruct")
LLAMA_CPP = os.environ.get("LLAMA_CPP_DIR", str(ROOT / "tools" / "llama.cpp"))
GPU_USD_PER_HOUR = PRESETS_JSON["gpu_usd_per_hour"]
POLL_SECONDS = 5


def now():
    return datetime.now(timezone.utc)
