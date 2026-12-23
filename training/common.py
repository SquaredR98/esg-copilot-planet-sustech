"""Small helpers shared by the trainer loop and train_lora.py.

sha256_file(Path("data/uploads/org01/c2edbcd45169….md"))
  -> 'c2edbcd45169…' (64 hex characters; real: org01's energy note).
  The trainer stores it for every model file and training data file.
git_sha() -> the commit the code ran from, or 'unknown'
"""

import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Presets are shared with the Node API (one source of truth):
# packages/shared/src/presets.json -> {"presets": {"quick": …}, …}
PRESETS_JSON = json.loads(
    (ROOT / "packages" / "shared" / "src" / "presets.json").read_text()
)

# train_lora.py exits with this code when it was cancelled (nothing saved)
CANCELLED_EXIT = 3


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def git_sha() -> str:
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=ROOT, text=True
        ).strip()
    except Exception:
        return "unknown"
