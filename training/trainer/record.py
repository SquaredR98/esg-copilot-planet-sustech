"""Write down a finished training run, in one transaction:
  - model_version 'org01-esg-v1' as a DRAFT (an admin publishes it on the
    Models page, after the quality gate), with the GGUF file's sha256
  - training_job 'succeeded', progress 1, cost, last 500 log lines, and
    train_meta.json as its settings (everything needed to rebuild it)
  - the GPU hours added to the customer (quota: 5 h for org01)

Cost = hours * gpu_usd_per_hour (0.02 in presets.json): the quick preset
on org01 (~0.01 h) costs about $0.0002, shown as $0.00.
"""

from training.common import sha256_file
from training.trainer.config import BASE_OLLAMA, GPU_USD_PER_HOUR, now


def model_version_name(conn, customer_id: str) -> str:
    """'org01-esg-v1' for org01's first model, then v2, … (also the
    Ollama model name)."""
    (n,) = conn.execute(
        "SELECT count(*) FROM model_version WHERE customer_id=%s",
        (customer_id,),
    ).fetchone()
    return f"{customer_id}-esg-v{n + 1}"


def record_success(conn, job, name, gguf, meta, logs, hours):
    job_id, customer_id, dsv_id, _base_hf, _preset = job
    with conn.transaction():
        conn.execute(
            """INSERT INTO model_version (id, customer_id, job_id, base_model,
                 dataset_version_id, addon_uri, sha256, status)
               VALUES (%s,%s,%s,%s,%s,%s,%s,'draft')""",
            (name, customer_id, job_id, BASE_OLLAMA, dsv_id, str(gguf),
             sha256_file(gguf)),
        )  # fmt: skip
        conn.execute(
            """UPDATE training_job
               SET status='succeeded', progress=1, finished_at=%s,
                   cost_usd=%s, logs=%s, settings=%s
               WHERE id=%s""",
            (now(), round(hours * GPU_USD_PER_HOUR, 4),
             "".join(logs[-500:]), meta, job_id),
        )  # fmt: skip
        conn.execute(
            """UPDATE customer SET gpu_hours_used = gpu_hours_used + %s
               WHERE id=%s""",
            (hours, customer_id),
        )
