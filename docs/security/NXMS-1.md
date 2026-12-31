# NovaX Native Vault Mnemonic Standard (NXMS-1)
Status: implementation draft; NOT production-approved.

## Scope
NXMS-1 is the NovaX-only mnemonic transport encoding for opaque Tether WDK Shamir share bytes. It does not replace, modify, or reimplement WDK Shamir. It is not BIP-39, SLIP-0039, or interoperable with either.

## Frozen policy
- Dictionary: exactly 2,048 unique NovaX Vault words, index 0..2047, 11 bits per word.
- Per-share display policy: minimum 8 words, maximum 30 words.
- The minimum is a validation floor, not permission to truncate, discard, hash, or shorten WDK share bytes.
- The maximum is a hard rejection boundary. Never silently split one share into multiple phrases or drop bytes.
- WDK remains the sole Shamir split/combine implementation.
- Supported threshold profiles: 2-of-3 and 3-of-5.
- Every share is shown on its own isolated, forward-only page and requires its own backup confirmation.
- Phrase display defaults masked; reveal is user-triggered and transient.
- Never display private keys, raw WDK hex, or xprv values.

## NXMS-1 encoding draft
1. Input is the complete byte-aligned WDK share payload, represented internally as hex only at the WDK adapter boundary.
2. Append the first four bytes of SHA-256(payload) as a transcription-error checksum.
3. Interpret the framed byte stream as consecutive 11-bit big-endian indices.
4. Zero-pad only the final incomplete 11-bit word; padding must decode to zero.
5. The decoder requires authenticated metadata containing scheme, version, original payload byte length, share-set ID, share index, threshold and total shares. Metadata is not a substitute for the words and must be authenticated separately.
6. Decoder maps every word to its unique index, reconstructs the exact byte length, verifies zero padding and checksum, then passes the unchanged WDK share bytes to WDK combine.
7. Existing HMAC authentication remains mandatory and must cover the exact share payload plus all share metadata. The HMAC key is stored separately in platform-protected storage.

## Length constraint
A 37-byte WDK share plus 4 checksum bytes is 41 bytes = 328 bits, requiring ceil(328/11)=30 words. This is the current maximum-size design target. It must be confirmed against the pinned WDK version with actual fixtures for all supported BIP-39 entropy sizes. Any actual payload that requires 31+ words fails closed; do not enable Vault until the implementation meets the 30-word rule or the format is formally revised.

## Dictionary requirements
The production wordlist is a separate immutable asset with exactly 2,048 entries. Every entry must be unique, normalized, unambiguous in writing and speech, and reviewed for spelling/phonetic collisions. Publish a stable index mapping, version identifier, SHA-256 fingerprint, licensing provenance, and test vectors. Do not copy/reorder BIP-39 and claim it is NovaX-exclusive. The test suite's synthetic dictionary is test-only and must never ship in a wallet.

## Required validation before enablement
- Actual WDK fixtures for 12/15/18/21/24-word source mnemonics.
- Both 2-of-3 and 3-of-5, with every valid threshold subset.
- Exact byte-for-byte WDK share round trip.
- Wrong word, reordered word, duplicate share, wrong set, wrong threshold, corrupted checksum, wrong metadata, insufficient shares.
- Full recovery and exact BTC, ETH, BNB, TRON and SOL address comparison.
- Secure random source validation on Android and iOS.
- HMAC key separation and secure-store lifecycle review.
- No production enablement until all checks pass.

## Compatibility and recovery longevity
Keep NXMS-1 dictionary assets, format parser, vectors and documentation versioned in source control. A future implementation must retain an NXMS-1 recovery reader even if a newer format is introduced.
