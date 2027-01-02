#!/usr/bin/env python3
"""Independent SLIP-0039 oracle check against pinned Trezor implementation."""
import json
from pathlib import Path

from shamir_mnemonic import (
    MnemonicError,
    Share,
    combine_mnemonics,
    decode_mnemonics,
    encrypt,
    recover_ems,
)

ROOT = Path(__file__).resolve().parents[1]
VECTORS = json.loads((ROOT / "testdata" / "trezor-vectors.json").read_text())
PASSPHRASE = b"TREZOR"

applicable = valid = invalid = 0
for name, mnemonics, expected_hex, _ in VECTORS:
    if not mnemonics or len(mnemonics[0].split()) != 33:
        continue
    applicable += 1
    if not expected_hex:
        try:
            combine_mnemonics(mnemonics, PASSPHRASE)
        except (MnemonicError, ValueError):
            invalid += 1
        else:
            raise AssertionError(f"official invalid vector unexpectedly accepted: {name}")
        continue

    expected = bytes.fromhex(expected_hex)
    actual = combine_mnemonics(mnemonics, PASSPHRASE)
    assert actual == expected, f"master-secret mismatch: {name}"

    # Independently compare Trezor's EMS ciphertext with its standard cipher
    # output for the vector's recovered Master Secret and metadata.
    groups = decode_mnemonics(mnemonics)
    recovered = recover_ems(groups)
    first = Share.from_mnemonic(mnemonics[0])
    expected_ems = encrypt(
        expected,
        PASSPHRASE,
        first.iteration_exponent,
        first.identifier,
        first.extendable,
    )
    assert recovered.ciphertext == expected_ems, f"EMS ciphertext mismatch: {name}"
    assert recovered.decrypt(PASSPHRASE) == expected, f"EMS decrypt mismatch: {name}"
    if name.startswith("20."):
        empty_profile_ems = encrypt(
            expected, b"", first.iteration_exponent, first.identifier, first.extendable
        )
        assert empty_profile_ems.hex() == (
            "8ef284e640a42cca8156e17c3f6fc535"
            "cb2f730f07d85ad6e77483cf701ba783"
        ), "empty-passphrase product EMS KAT mismatch"
    valid += 1

assert (applicable, valid, invalid) == (13, 7, 6), (
    f"unexpected vector totals: applicable={applicable}, valid={valid}, invalid={invalid}"
)
print(
    "Trezor independent reference PASS: "
    f"{applicable} applicable 256-bit vectors; {valid} valid; {invalid} invalid; "
    "EMS ciphertext/encrypt/decrypt cross-checks passed."
)
