# NXMS legacy archive and quarantine index

Date: 2027-01-02  
Status: **legacy material preserved; excluded from the new Vault path**.

## Active product rule

All new NovaX Vault creation and ordinary recovery use only `nova-vault-core` over `nova-slip39-core` (standard SLIP-0039). The new native adapter is `nova-vault-ffi`. The active FFI dependency graph must not link `novax-crypto-core`; this is an enforced CI check.

## Preserved legacy paths

The following paths are retained for existing backup compatibility, historical source review and a future explicit migration-only workflow:

- `native/novax-crypto-core/` — legacy native implementation. In particular:
  - `src/nxms_frame.rs`
  - `src/nxms_dictionary.rs`
  - `src/shamir.rs`
  - `data/nxms-v3-wordlist-candidate.txt`
  - `include/novax_crypto_core.h`
  - legacy JNI/Swift smoke source under `tests/`
- `packages/wallet-core/src/nxms-1.js` and `nxms-1-wordlist.js`.
- `packages/wallet-core/src/nxms-2.js` and `nxms-2-wordlist.js`.
- Legacy NXMS unit tests under `packages/wallet-core/test/nxms-*.test.js`.
- Historical NXMS security baselines and protocol documents under `docs/security/NXMS-*` and `docs/security/NovaX-NXMS-*`.
- Historical fixtures under `test-vectors/fixtures/novax-nxms-*`.
- `.github/workflows/nxms-vault-validation.yml` — isolated legacy validation only; not a new Vault acceptance gate.

## Do not do

1. Do not use any NXMS wordlist, frame, root, share, checksum, commitment or decoder in a new Vault.
2. Do not pass NXMS phrases to the SLIP-0039 parser, or SLIP-0039 phrases to an NXMS parser.
3. Do not silently auto-detect formats, fall back between decoders, or reuse legacy data in a new Vault namespace.
4. Do not delete or overwrite a legacy decoder, dictionary, fixture, backup or recovery record before separately accepted migration and verified five-chain recovery.
5. Do not connect this crate to `nova-vault-core`, `nova-vault-ffi`, Android new Vault JNI or iOS new Vault Swift FFI.

## Why source paths are not physically moved in this change

The legacy crate also contains historical candidate key-derivation and transaction code and is referenced by legacy validation artifacts. Moving or deleting its paths before a repository-wide compatibility/migration audit risks breaking recoverability or unrelated historical validation. Therefore this change applies a logical archive boundary, removes it from the new active dependency graph, and records the exact preservation inventory. A later path relocation can be done without changing the historical formats, but it is not required for the new Vault runtime to exclude NXMS.

## Migration-only rule

The only permitted future use of an NXMS decoder is an explicit user-authorized migration:
1. Recover the old Vault with the matching original NXMS decoder.
2. Create a distinct fresh Vault using standard SLIP-0039 through NOVA Vault Core.
3. Back up the new original 33-word SLIP-0039 shares.
4. Restore those shares on a second device.
5. Compare Ethereum, BNB, TRON, Bitcoin and Solana public addresses and derivation context.
6. Obtain the user's explicit confirmation that the new backup is safely stored.
7. Keep the old backup as fallback until a separate security/product review approves retirement.

This archive index records preservation policy and known paths; it is not evidence that a complete NXMS-to-SLIP-0039 migration has already been implemented or audited.
