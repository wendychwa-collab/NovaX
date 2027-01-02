# NovaX Vault Core

This is the product-level Rust core for NovaX Vault. It composes the standard
SLIP-0039 implementation with NovaX's five-chain native derivation layer.

## Active path

- New Vault creation and recovery are exclusively backed by the native Rust
  SLIP-0039 implementation.
- Each Vault receives an independently generated 256-bit Master Secret.
- A wallet scope is a public local container identifier only. It is not derived
  from BIP-39, does not unlock a Vault, and is not a recovery credential.
- One wallet scope can own any number of independent Vault instances. There is
  no product-level fixed N in this collection; practical use is bounded by
  device memory and local storage.
- Each Vault has a stable public 128-bit identifier derived inside Rust using a
  domain-separated HMAC keyed by that Vault's Master Secret. This identifier
  is not a key, commitment, or recovery factor; it never replaces original
  SLIP-0039 shares.
- Recovery accepts only original SLIP-0039 mnemonics and reconstructs the same
  Vault identifier. The standard format's encoded member threshold is honored.
  SLIP-0039 does not encode the original total member count in each share, so
  the exact issuance N is public local metadata and is not required for
  threshold recovery.

## Profiles

New single-group Vault issuance is restricted to these member profiles:
1/1, 2/2, 2/3, 3/3, 3/5, 5/5, 5/8, and 8/8.
The Group threshold remains 1-of-1 for this first product profile. The
underlying SLIP-0039 engine retains standard two-level Group / Member support.

## Legacy NXMS quarantine

NXMS V1/V2/V3 and their wordlists, source, fixtures, and migration records are
not part of this crate's dependency graph and must never be used to create or
restore a new Vault. Preserve legacy material in a sealed, migration-only
archive until existing users' backups have completed a separately verified
migration. Do not delete historical decoders or reinterpret legacy phrases as
SLIP-0039; format boundaries must remain strict.

## Secret boundary

Master Secrets, share values, mnemonics, child private keys, and signing
authorization state remain inside native Rust / trusted native UI. No secret
may cross JavaScript, WDK, RPC, analytics, logs, crash reporting, clipboard,
or cloud storage. This crate does not enable production signing or real-asset
transfers. The mobile bridge remains fail-closed until Android and iOS
acceptance, adversarial testing, five-chain KATs, and independent security
review pass.
