#!/usr/bin/env python3
"""Independent, dependency-free NovaX Shamir/NXMS V2 reference KAT.

This deliberately uses Python integer arithmetic and polynomial long
multiplication, not the Rust implementation's byte-mask multiplication.
Run: python3 docs/security/shamir_reference_kat.py
"""
import hashlib

ROOT = bytes(range(32))
K, N = 3, 5
DOMAIN = b"NovaX/NXMS-V2/share-set-commitment\0"
COEFFICIENTS = bytes((i * 29 + 17) & 0xFF for i in range(32 * (K - 1)))


def gf_mul(a: int, b: int) -> int:
    product = 0
    while b:
        if b & 1:
            product ^= a
        a <<= 1
        b >>= 1
    # Reduce x^8+x^4+x^3+x+1 (0x11b) by polynomial long division.
    for bit in range(product.bit_length() - 1, 7, -1):
        if product & (1 << bit):
            product ^= 0x11B << (bit - 8)
    return product


def eval_polynomial(constant: int, coefficients: bytes, x: int) -> int:
    value = 0
    for coefficient in reversed(coefficients):
        value = gf_mul(value, x) ^ coefficient
    return gf_mul(value, x) ^ constant


def pack_41_words(frame: bytes) -> list[int]:
    bits = "".join(f"{byte:08b}" for byte in frame) + "000"
    return [int(bits[offset:offset + 11], 2) for offset in range(0, 451, 11)]


def main() -> None:
    shares = []
    for coordinate in range(1, N + 1):
        value = bytes(
            eval_polynomial(
                ROOT[index],
                COEFFICIENTS[index * (K - 1):(index + 1) * (K - 1)],
                coordinate,
            )
            for index in range(32)
        )
        shares.append((coordinate, value))

    preimage = DOMAIN + bytes((2, K, N)) + len(ROOT).to_bytes(2, "big") + ROOT
    preimage += b"".join(bytes((coordinate,)) + value for coordinate, value in shares)
    commitment = hashlib.sha256(preimage).digest()[:16]

    for coordinate, value in shares:
        print(f"share[{coordinate}]={value.hex()}")
    print(f"commitment={commitment.hex()}")

    coordinate, value = shares[0]
    frame_prefix = bytes((2, K, N, coordinate)) + value + commitment
    frame = frame_prefix + hashlib.sha256(frame_prefix).digest()[:4]
    print(f"frame[1]={frame.hex()}")
    print(f"words[1]={pack_41_words(frame)}")


if __name__ == "__main__":
    main()
