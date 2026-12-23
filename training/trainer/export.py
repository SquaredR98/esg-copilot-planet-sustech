"""A dataset version's training examples -> one JSONL file.

    export_examples(conn, 'dsv_dd2bf7f8d093', work / 'train.jsonl') -> 35
    (org01 v3: 40 examples, 5 in the test split; removed ones skipped)

One line per example, in TRL's prompt/completion format:
    {"prompt": [{"role": "system", …}, {"role": "user", "content":
      "<sources>…</sources>\n\nQuestion: …"}],
     "completion": [{"role": "assistant", "content":
      "{\"status\":\"answered\",\"answer\":\"… [1]\", …}"}]}
prompt and target were built in Node (packages/shared/src/prompts.ts,
examples.ts), so training sees exactly what chat sends and expects.
"""

import json
from pathlib import Path


def export_examples(conn, dataset_version_id: str, out: Path) -> int:
    rows = conn.execute(
        """SELECT prompt, target FROM training_example
           WHERE dataset_version_id=%s AND split='train'
             AND status <> 'removed'
             AND prompt IS NOT NULL AND target IS NOT NULL""",
        (dataset_version_id,),
    ).fetchall()
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", encoding="utf-8") as f:
        for prompt, target in rows:
            line = {
                "prompt": prompt,
                "completion": [{"role": "assistant", "content": target}],
            }
            f.write(json.dumps(line) + "\n")
    return len(rows)
