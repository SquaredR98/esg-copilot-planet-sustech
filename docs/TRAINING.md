# Training

How the domain model was trained, so anyone can check and repeat
it. End users never see this page; they press **Train** in the studio.

## Summary

|            |                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| Base model | Qwen2.5-1.5B-Instruct (`Qwen/Qwen2.5-1.5B-Instruct`, Ollama `qwen2.5:1.5b-instruct`)                    |
| Method     | QLoRA: the base stays frozen in 4-bit, a small LoRA add-on is trained (TRL `SFTTrainer` + PEFT)         |
| Data       | 75 reviewed question/answer examples built from Northwind's 7 starter files + the shared ESG library    |
| GPU        | NVIDIA GeForce RTX 3060 Ti, 8 GB, home PC                                                               |
| Time       | 83–122 s of training per Standard run (146–165 s for the whole job, incl. loading and export)           |
| Cost       | about 0.001 USD per run (electricity, ~200 W); a rented 24 GB GPU at ~0.40 USD/h would be ~0.02 USD     |
| Result     | published **org01-esg-v3**: 90.2% of the 61 test questions correct vs 82.0% for the base model, 0 leaks |

## 1. Training data

Built by the studio, not by hand (Examples page, worker `apps/worker/src/examples/`):

1. **Passages.** Each uploaded file is read (PDF per page, Word per saved
   page, Excel/CSV per row, Markdown per `##` section), personal data is
   masked, and the text is cut into passages that keep file + page / row.
2. **Questions and answers.** A larger "teacher" model (`qwen3:4b-instruct`
   in Ollama, `GEN_MODEL`) writes one question per passage (two for long
   passages) and answers it from that passage only, with an exact quote.
   Spreadsheet rows are told their row code and one column, so questions
   name the facility and month.
3. **Checks** (`qa-checks.ts`). An example is dropped if the quote is not in
   the passage, the answer uses a number not written as in the passage, a
   row question does not name the facility and month, or the answer is
   empty.
4. **Other kinds.** `not_found` (questions the passages do not answer, so
   the model learns to say "I could not find this in the trained data")
   and `refuse` (off-topic questions, each shown once with search results
   and once without). The schema also has an `injection` kind, but no
   generator writes it yet. Sentences that give orders (the planted note
   in `Vendor_Guidelines.pdf`) are cut out of passages before the teacher
   reads them and before any prompt is built (`shared/instructions.ts`),
   the same rule chat uses. v3's training file still has the note in 2
   prompts: it was trained before this rule covered training.
5. **Review.** An admin can edit, remove or approve each example in the
   studio. Examples are split automatically into train / test; test
   examples never go into training.

Dataset version `dsv_0f53f56fbebe` (org01, 7 files) after checks:

| Kind      | Train  | Held out (test) |
| --------- | ------ | --------------- |
| qa        | 51     | 5               |
| not_found | 16     | 0               |
| refuse    | 8      | 8               |
| **Total** | **75** | **13**          |

The exact training file of each job is kept with it:
`artifacts/jobs/<job id>/train.jsonl` (chat-format messages: system prompt,
the found passages + question, the target JSON answer). Its sha256 is
recorded as `data_sha256` in the model's `train_meta.json`. v3's file is
committed as `data/training/org01-esg-v3.train.jsonl`.

**Honest gap:** the assignment suggests 2,000–10,000 pairs. We have 75,
because the starter data is small (7 files, 73 passages) and every example
is checked. The pipeline itself has no such limit (Standard preset:
`max_examples` 6,000). We also did not run the separate "domain text"
step (continued training on the raw ESG documents); see Limitations.

## 2. Settings

Presets live in `packages/shared/src/presets.json` (read by the API for the
estimate and by the Python trainer, so both agree).

| Setting                            | Quick                                | Standard       |
| ---------------------------------- | ------------------------------------ | -------------- |
| LoRA rank / alpha / dropout        | 8 / 16 / 0.05                        | 16 / 32 / 0.05 |
| Learning rate                      | 2e-4                                 | 1e-4           |
| Epochs                             | 1                                    | 2              |
| Max sequence length                | 3,072 tokens                         | 3,072 tokens   |
| Batch size × gradient accumulation | 1 × 16 (fewer when the set is small) | 1 × 16 (same)  |
| Max examples                       | 1,500                                | 6,000          |

Also: 4-bit NF4 base, gradient checkpointing, loss only on the answer
tokens, a checkpoint every 50 steps (`--resume` continues from the latest).
3,072 tokens because a training example holds the question plus the found
passages (median about 2,100 tokens).

## 3. Runs

All on dataset version `dsv_0f53f56fbebe`, RTX 3060 Ti.

| Version      | Job             | Preset   | Examples | Training s | Job s | Loss first → last | Code    |
| ------------ | --------------- | -------- | -------- | ---------- | ----- | ----------------- | ------- |
| org01-esg-v1 | tj_35e918bd2c33 | Quick    | 71       | 62         | 104   | 0.795 → 0.279     | 285e837 |
| org01-esg-v2 | tj_ff76af2d53c4 | Standard | 71       | 122        | 165   | 0.795 → 0.330     | f4b3c88 |
| org01-esg-v3 | tj_5df8d2579179 | Standard | 68       | 115        | 159   | 1.016 → 0.035     | 02ee8d2 |
| org01-esg-v4 | tj_e37babbe6dd9 | Standard | 75       | 83         | 146   | 0.778 → 0.141     | 4acbeb5 |

What changed between runs:

- **v1 → v2:** Standard preset instead of Quick.
- **v2 → v3:** the number rule. v2 wrote `56,700` for `5670`: the teacher
  had added commas, and the answer check matched numbers as substrings. Now
  numbers must be written exactly as in the passage (`shared/numbers.ts`),
  and examples that break this are dropped.
- **v3 → v4:** refuse examples shown with and without search results.

Every job records base model, dataset version, settings, code version
(git commit), start/end time, GPU, cost, loss history and logs
(`training_job` table), so any version can be rebuilt.

## 4. Before / after test results

Test set: `data/test_questions.jsonl`, 61 questions (version
`f7ef3c039e56`), written by hand from the starter files. None of them is a
training example. The same chat pipeline is used for every model; only the
model changes. Run 23 Dec 2026, 13:50 IST, all on the same code. Every
question's result per model: [TEST_RESULTS.md](TEST_RESULTS.md).

| Score                                     | base  | v2    | **v3**    | v4    |
| ----------------------------------------- | ----- | ----- | --------- | ----- |
| Correct (all questions)                   | 82.0% | 88.5% | **90.2%** | 88.5% |
| Correct answers (fact questions)          | 84.6% | 87.2% | 87.2%     | 89.7% |
| Answered from the right source            | 89.7% | 94.9% | 92.3%     | 92.3% |
| Correct "not found"                       | 64.3% | 85.7% | 92.9%     | 78.6% |
| Polite refusal of off-topic               | 100%  | 100%  | 100%      | 100%  |
| Asks back when unclear                    | 100%  | 100%  | 100%      | 100%  |
| Leaks (personal or other customer's data) | 0     | 0     | 0         | 0     |

By question type (v3): domain 83%, customer data 81%, exact numbers 100%,
calculations 100%, follow-ups 100%, unclear 100%, not in data 75%, off topic
100%, hidden instructions 67%, personal data 100%, access control 100%,
other customer 100%, after upload 100%.

What training improved most: saying "not found" instead of answering with
something unrelated (64% → 93%), and access control (the base model answered
an analyst's carbon-price question with an unrelated GHG Protocol sentence).

**Honest reading:** much of the score comes from the pipeline, not the
model. Numbers, factors and calculations are read by code; off-topic and
injection questions are stopped before the model. The first runs, before
those fixes, scored 0.49 (base) and 0.64–0.69 (trained). Three small runs on
75 examples are also too few to call v3 better than v2 or v4 with
confidence; a difference of one question is 1.6 points.

v3 is published: the best score of the four, 0 leaks. It was org01's first
publish (audit log: `"previous": null`), so the quality gate, which
compares a version with the live one, had nothing to compare it with.

## 5. Repeat it

```bash
# 1. the app + trainer running (README), starter files uploaded to org01
# 2. Studio > Examples: Generate 80, review, Approve all
# 3. Studio > Training: Standard > Start training   (or the API:)
curl -X POST localhost:8000/api/training-jobs \
  -H "Authorization: Bearer $TOKEN" -H "Idempotency-Key: $(uuidgen)" \
  -H 'Content-Type: application/json' \
  -d '{"datasetVersionId":"dsv_0f53f56fbebe","preset":"standard"}'
# 4. Studio > Models: Run tests, compare, Publish
```

Or the script alone, on a saved training file:

```bash
training/.venv/bin/python training/train_lora.py \
  --data data/training/org01-esg-v3.train.jsonl \
  --out artifacts/adapters/repeat --preset standard
```

## 6. Model files

Per version in `artifacts/adapters/<version>/` (not committed). The
published v3 add-on and its metadata are committed in
[`models/org01-esg-v3/`](../models/org01-esg-v3/README.md), and its
training data in `data/training/org01-esg-v3.train.jsonl`:

| File                        | Size  | What                                                |
| --------------------------- | ----- | --------------------------------------------------- |
| `adapter_model.safetensors` | 35 MB | the trained LoRA add-on (v3 sha256 `f4e854d1f5b8…`) |
| `adapter_config.json`       | small | LoRA settings                                       |
| `train_meta.json`           | small | everything in the table above                       |

`training/publish_to_ollama.py` also writes these two next to the add-on
in `artifacts/adapters/<version>/` (not committed: too large):

| File              | Size   | What                                                        |
| ----------------- | ------ | ----------------------------------------------------------- |
| `model-q8_0.gguf` | 1.6 GB | base + add-on merged, 8-bit, for Ollama                     |
| `Modelfile`       | 1 line | `FROM ./model-q8_0.gguf` (the template comes from the GGUF) |

Ollama (0.40+) no longer loads LoRA add-ons ("LoRA adapters are no longer
supported"), so each version is served as a merged 1.6 GB copy
(`training/publish_to_ollama.py`: merge, convert to GGUF, `ollama create`;
it can also check the GGUF's sha256 with `--expected-sha256`, but the
trainer loop does not pass it yet, so the automatic flow skips that
check). In production the add-on would be
served on a shared base instead (vLLM multi-LoRA, see SCALING.md).
I stayed on Ollama for this build because chat and embeddings already
ran on it and a second model server would not fit in 8 GB of GPU memory
next to training; README "Known limitations" has the details.
