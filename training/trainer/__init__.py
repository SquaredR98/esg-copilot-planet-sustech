"""GPU trainer loop: runs on the GPU PC.

    python -m training.trainer      (needs DATABASE_URL to the app's Postgres)

The contract with the Node app is the `training_job` table (no HTTP between
the two). One loop turn, one file each:
  __main__.py      poll every 5 s; a failure is written on the job
  claim.py         take the oldest 'queued' job (FOR UPDATE SKIP LOCKED:
                   safe with several GPU workers) -> 'running', GPU name
  run_job.py       the steps below, in order
  export.py        the version's TRAIN examples -> train.jsonl (test
                   examples never leave the database)
  ollama.py        unload Ollama's models (8 GB can't hold both)
  train_process.py run train_lora.py; progress.py copies step + loss to
                   the job every 2 s and passes a cancel on
  (publish_to_ollama.py: merge add-on + base, convert, `ollama create`)
  record.py        draft model_version + checksum; job 'succeeded';
                   GPU hours added to the customer's quota

Expected flow (org01, quick preset, 35 examples): job tj_… queued from the
Training page -> 'running' on "NVIDIA GeForce RTX 3060 Ti" -> progress
0..0.85 while training, 0.9 while publishing -> model 'org01-esg-v1'
(draft) -> an admin publishes it on the Models page.
"""
