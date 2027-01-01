# NovaX NXMS V3 dictionary fingerprint freeze — 2027-01-01

## Frozen protocol data

- Dictionary ID: `novax-nxms2-en-2048-v3`
- Candidate file: `native/novax-crypto-core/data/nxms-v3-wordlist-candidate.txt`
- Entry count: 2,048 unique entries
- Token shape: seven lowercase ASCII characters, CVCVCVC
- Canonical encoding: exactly 41 words for the 56-byte NXMS frame
- SHA-256 (exact UTF-8 file bytes, including the final LF): `b69f8a3c24127497c42a834d5f445a31623c62272a71d143390c43cb0f0171ec`

## Compatibility and CI enforcement

The frozen candidate has zero word overlaps with both legacy NXMS-1 and NXMS-2 2,048-entry dictionaries. `scripts/verify-novax-native-ffi.mjs` enforces the exact SHA-256, dictionary cardinality and uniqueness, seven-character shape, zero legacy overlap, and the shared 41-word phrase KAT mapping.

Any byte-level change to this candidate is a protocol change. Do not edit the file in place or silently regenerate it. A replacement must receive a new dictionary ID/version, a new immutable fingerprint, and an explicit migration/compatibility decision.

## Approval status

**Fingerprint frozen; production dictionary approval is still pending.** This file records protocol bytes, not a claim that the generated tokens have passed human linguistic, pronunciation, handwriting, accessibility, or confusion review. The dictionary is public protocol data and must never be treated as secret entropy. Old dictionary versions are decode-only for legacy recovery; they must not be used to issue new shares.
