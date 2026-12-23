"""The steps of train_lora.py, one file each:
base_model.py   load the base model in 4-bit + describe the LoRA add-on
data.py         read the JSONL; fewer steps per update for small data
progress.py     after every step: progress.json for the trainer loop;
                stop when a CANCEL file appears
sft_config.py   the training settings (from presets.json)
meta.py         train_meta.json: everything needed to rebuild the model
"""
