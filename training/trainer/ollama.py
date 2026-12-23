"""Free the GPU before training: ask Ollama to unload every loaded model
(keep_alive 0). An 8 GB GPU can't hold qwen3:4b + training at once.

    unload_ollama()  # /api/ps lists e.g. qwen2.5:1.5b-instruct -> unloaded
Ollama not running -> a warning, training goes on.
"""

import json
import urllib.request

from training.trainer.config import OLLAMA


def unload_ollama():
    try:
        with urllib.request.urlopen(f"{OLLAMA}/api/ps", timeout=10) as r:
            models = json.load(r).get("models", [])
        for m in models:
            req = urllib.request.Request(
                f"{OLLAMA}/api/generate",
                method="POST",
                data=json.dumps({"model": m["name"], "keep_alive": 0}).encode(),
                headers={"Content-Type": "application/json"},
            )
            urllib.request.urlopen(req, timeout=30).read()
    except OSError as e:
        print(f"warning: could not unload Ollama models: {e}")
