"""
Utility script to generate XOR-encoded byte arrays for x77-auth.h / side.h.

Usage:
    python3 gen_enc.py "https://your-domain.com/api/YourAuth"
    python3 gen_enc.py "XKS_your_project_key_here"

Paste the printed array into ENC_ENDPOINT / ENC_STATUS_URL / ENC_PROJECT_KEY
as appropriate. This mirrors the exact XOR key schedule used by decode_xor()
in x77-auth.h -- do not change k1/k2 or the per-byte key formula without
updating decode_xor() to match.
"""
import sys

K1 = 0x77
K2 = 0x5A

def encode(s: str):
    enc = []
    for i, ch in enumerate(s.encode("utf-8")):
        key_byte = ((K1 ^ ((i * 13 + 0x5A) & 0xFF)) if i % 2 == 0
                    else (K2 ^ ((i * 7 + 0xA5) & 0xFF)))
        enc.append(ch ^ key_byte)
    return enc

def main():
    if len(sys.argv) != 2:
        print("Usage: python3 gen_enc.py \"<string to encode>\"")
        sys.exit(1)
    enc = encode(sys.argv[1])
    print(f"// Encodes: {sys.argv[1]}")
    print("static constexpr uint8_t ENC_VALUE[] = {")
    for i in range(0, len(enc), 16):
        chunk = enc[i:i+16]
        print("    " + ", ".join(f"0x{b:02X}" for b in chunk) + ("," if i + 16 < len(enc) else ""))
    print("};")
    print(f"static constexpr size_t ENC_VALUE_LEN = {len(enc)};")

if __name__ == "__main__":
    main()
