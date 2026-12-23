# org01-esg-v3

The LoRA add-on published for org01 (Northwind Components). It is trained
on top of `Qwen/Qwen2.5-1.5B-Instruct`, which is not stored here.

| File                        | What                                                       |
| --------------------------- | ---------------------------------------------------------- |
| `adapter_model.safetensors` | the add-on weights (35 MB, sha256 `f4e854d1f5b8…`)         |
| `adapter_config.json`       | LoRA settings: r 16, alpha 32, all attention + MLP layers  |
| `train_meta.json`           | preset, settings, example count, data and add-on checksums |

Training data: [`data/training/org01-esg-v3.train.jsonl`](../../data/training/org01-esg-v3.train.jsonl)
(68 examples; its sha256 is `data_sha256` in `train_meta.json`).

Results on the 61-question test set (`data/test_questions.jsonl`):
overall 0.902 against 0.820 for the base model, 0 leaks. How they are
measured: [docs/TRAINING.md](../../docs/TRAINING.md).

## Use it

Check the files match the registry:

```bash
sha256sum models/org01-esg-v3/adapter_model.safetensors \
  data/training/org01-esg-v3.train.jsonl   # compare with train_meta.json
```

Serve it with Ollama (merges it into the base model, ~1.6 GB GGUF):

```bash
training/.venv/bin/python -m training.publish_to_ollama \
  --adapter models/org01-esg-v3 --name org01-esg-v3 \
  --base-hf Qwen/Qwen2.5-1.5B-Instruct --llama-cpp tools/llama.cpp
```

Or train it again from the same data:

```bash
training/.venv/bin/python training/train_lora.py \
  --data data/training/org01-esg-v3.train.jsonl \
  --out artifacts/adapters/repeat --preset standard
```
