# Trezor SLIP-0039 conformance vectors

- Upstream: https://github.com/trezor/python-shamir-mnemonic/blob/4c63da0a50696e58b48f300737c4b540928d134c/vectors.json
- Reference repository: https://github.com/trezor/python-shamir-mnemonic
- Pinned upstream commit: `4c63da0a50696e58b48f300737c4b540928d134c`
- Local copy: `trezor-vectors.json`
- License/provenance: copied from the upstream Trezor python-shamir-mnemonic repository; retain its upstream license and attribution.
- The Rust 256-bit conformance harness selects all 33-word (256-bit) cases from this file. 20-word (128-bit) cases are outside NovaX's fixed 256-bit product profile and are not represented as passed.
- Official vectors use the explicit test passphrase `TREZOR`. This is test-only; the NovaX product API remains fixed to the empty passphrase and executes the same complete EMS cipher.
- Internal round-trip tests are supplementary and do not replace these vectors or independent reference comparison.
