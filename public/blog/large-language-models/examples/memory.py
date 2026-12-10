"""Theoretical KV payload and latency models; excludes runtime allocation overhead."""
def kv_bytes(batch, layers, length, kv_heads, head_dim, bits):
    if min(batch, layers, length, kv_heads, head_dim, bits) <= 0:
        raise ValueError("positive dimensions and precision are required")
    total_bits = 2 * batch * layers * length * kv_heads * head_dim * bits
    return (total_bits + 7) // 8

def response_seconds(first_token_s, output_tokens, decode_tokens_per_s):
    if output_tokens < 1 or decode_tokens_per_s <= 0:
        raise ValueError("positive token count and decode speed are required")
    return first_token_s + (output_tokens - 1) / decode_tokens_per_s

assert kv_bytes(1, 32, 4096, 8, 128, 16) == 512 * 2**20
assert response_seconds(.4, 101, 25) == 4.4
print("512 MiB cache payload and 4.4 s estimated response")
