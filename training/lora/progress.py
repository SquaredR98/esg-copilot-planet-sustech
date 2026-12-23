"""A callback the trainer calls after every logged step (every step).

It writes progress.json, which the trainer loop copies to the job row.
Real (org01 v3, quick, 23 Dec):
    {"step": 2, "max_steps": 2,
     "loss": [{"step": 1, "loss": 2.5003}, {"step": 2, "loss": 2.2032}]}
and stops training when a CANCEL file appears next to it (the loop
creates it when the job is cancelled on the Training page).
"""

import json
from pathlib import Path


def make_progress_callback(progress_file: str | None):
    from transformers import TrainerCallback

    class Progress(TrainerCallback):
        def __init__(self):
            self.loss = []

        def on_log(self, a, state, control, logs=None, **kw):
            if logs and "loss" in logs:
                point = {"step": state.global_step, "loss": logs["loss"]}
                point["loss"] = round(point["loss"], 4)
                self.loss.append(point)
            if not progress_file:
                return
            p = Path(progress_file)
            p.write_text(
                json.dumps(
                    {
                        "step": state.global_step,
                        "max_steps": state.max_steps,
                        "loss": self.loss,
                    }
                )
            )
            if (p.parent / "CANCEL").exists():
                control.should_training_stop = True

    return Progress()


def was_cancelled(progress_file: str | None) -> bool:
    return (
        bool(progress_file) and (Path(progress_file).parent / "CANCEL").exists()
    )
