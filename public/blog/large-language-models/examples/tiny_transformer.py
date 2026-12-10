"""Toy pre-norm causal Transformer. Requires PyTorch."""
import torch
from torch import nn
from torch.nn import functional as F

class Block(nn.Module):
    def __init__(self, width, heads):
        super().__init__()
        self.heads = heads
        self.norm1 = nn.LayerNorm(width)
        self.norm2 = nn.LayerNorm(width)
        self.qkv = nn.Linear(width, 3 * width)
        self.proj = nn.Linear(width, width)
        self.ffn = nn.Sequential(nn.Linear(width, 4 * width), nn.GELU(),
                                 nn.Linear(4 * width, width))

    def forward(self, x):
        batch, time, width = x.shape
        def split(t):
            return t.reshape(batch, time, self.heads, width // self.heads).transpose(1, 2)

        q, k, v = map(split, self.qkv(self.norm1(x)).chunk(3, dim=-1))
        attn = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        x = x + self.proj(attn.transpose(1, 2).reshape(batch, time, width))
        return x + self.ffn(self.norm2(x))

class TinyGPT(nn.Module):
    def __init__(self, vocab=16, width=32, max_len=64):
        super().__init__()
        self.tokens = nn.Embedding(vocab, width)
        self.positions = nn.Embedding(max_len, width)
        self.blocks = nn.Sequential(Block(width, 4), Block(width, 4))
        self.output = nn.Sequential(nn.LayerNorm(width), nn.Linear(width, vocab))

    def forward(self, ids):
        pos = torch.arange(ids.size(-1), device=ids.device)
        return self.output(self.blocks(self.tokens(ids) + self.positions(pos)))

if __name__ == "__main__":
    torch.manual_seed(7)
    model = TinyGPT()
    batch = torch.tensor([[2, 4, 7, 5, 3], [3, 9, 8, 0, 4]])
    logits = model(batch[:, :-1])
    loss = F.cross_entropy(logits.flatten(0, 1), batch[:, 1:].reshape(-1))
    loss.backward()
    assert logits.shape == (2, 4, 16)
    print(f"Logits: {tuple(logits.shape)}, loss: {loss.item():.3f}")
