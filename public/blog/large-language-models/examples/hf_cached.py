"""Requires PyTorch, Transformers and predownloaded GPT-2 files."""
import argparse
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

parser = argparse.ArgumentParser()
parser.add_argument("model_dir", help="Local GPT-2 checkpoint and tokenizer")
parser.add_argument("--steps", type=int, default=15)
args = parser.parse_args()
tokenizer = AutoTokenizer.from_pretrained(args.model_dir, local_files_only=True)
model = AutoModelForCausalLM.from_pretrained(args.model_dir, local_files_only=True).eval()
inputs = tokenizer("The purpose of a KV cache is", return_tensors="pt")
history = inputs["input_ids"]
mask = inputs["attention_mask"]
with torch.inference_mode():
    output = model(input_ids=history, attention_mask=mask, use_cache=True)
    for step in range(args.steps):
        token = output.logits[:, -1].argmax(dim=-1, keepdim=True)
        history = torch.cat((history, token), dim=-1)
        if token.item() == tokenizer.eos_token_id or step + 1 == args.steps:
            break
        mask = torch.cat((mask, torch.ones_like(token)), dim=-1)
        output = model(input_ids=token, attention_mask=mask,
                       past_key_values=output.past_key_values, use_cache=True)
print(tokenizer.decode(history[0], skip_special_tokens=True))
