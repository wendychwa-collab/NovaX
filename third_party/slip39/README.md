# SLIP-0039 source archive for NovaX

This directory is a source/provenance archive. It is not the production Rust implementation and is not enabled in the wallet.

## Upstream sources pinned for this import

- Normative specification: SatoshiLabs SLIPs, `slip-0039.md`
  - Source: https://github.com/satoshilabs/slips/blob/7823506b1f38ced95670f63b92f30896954fa06f/slip-0039.md
  - Upstream repository commit: `7823506b1f38ced95670f63b92f30896954fa06f` (GitHub reports this commit as verified).
  - Archived copy: `slip-0039-specification.md`
- Reference implementation: Trezor `python-shamir-mnemonic`
  - Source: https://github.com/trezor/python-shamir-mnemonic
  - Imported commit: `4c63da0a50696e58b48f300737c4b540928d134c`
  - Commit was fetched from the upstream `master` ref at import time; GitHub reported that commit as unsigned/unverified. The source is pinned here for reproducibility, not represented as a signed release.
  - Imported source, package, tests, official wordlist, vectors, lockfile, project metadata, workflows and license are retained under `trezor-python-shamir-mnemonic/`.
- Upstream project metadata identifies version `0.3.1` and MIT licensing in `pyproject.toml`. Preserve the included LICENSE and comply with its terms when copying or adapting code.

## Security boundary

The Trezor Python package is a correctness reference and test oracle, **not hardened production secret-handling software**. Its own README warns that secrets are passed in the clear and that it is vulnerable to side-channel attacks. Do not ship it in Android/iOS, do not call it from the wallet at runtime, and do not use it to create/recover user Vault secrets. Use it only in isolated development/test tooling with synthetic test secrets.

## NovaX integration policy

1. Keep this upstream archive unchanged except for explicit, reviewable upstream refreshes.
2. Port the normative algorithm into NovaX-owned Rust in a separate crate/module. Do not add a runtime Python, FFI-to-Python, WDK, JS, RPC or network dependency for mnemonic/secret processing.
3. Preserve standard wordlist, share metadata, bit packing/padding, RS1024 checksum, GF(256), Shamir interpolation, EMS cipher/KDF parameters and encoding exactly as specified. NovaX product rules may gate which profiles users can create, but must not alter the standard format or cryptography.
4. Run the complete upstream `vectors.json` with its documented passphrase `TREZOR` exactly as supplied. Separately test NovaX's fixed empty-passphrase profile. Never rewrite upstream vectors to match product policy.
5. The official vectors include invalid mnemonic, checksum, padding, threshold, group and recovery cases. A passing subset is not acceptance.
6. This archive alone does not mean the Rust port is complete, audited, constant-time, zeroizing, or accepted. Require independent Rust tests, full-vector cross-validation, zeroization and failure-path tests, offline-boundary tests, Android/iOS FFI tests and review before any production enablement.

## Archive inventory

The vendored upstream tree includes the Python package modules, CLI/reference UX, normative wordlist, tests, vectors, build metadata, lockfile, CI workflows, changelog, README and MIT license. The separate specification copy is retained at the parent directory.

## No silent updates

Any refresh must record the new upstream commit, date, license, changed-file inventory and content hashes, and must be reviewed as a distinct change. Do not follow a moving `master` branch implicitly.
