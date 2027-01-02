# NOVA Vault Core — NovaX Vault architecture baseline

Date: 2027-01-02  
Status: architecture and native Rust integration in progress; production disabled.

## Naming and protocol boundary

- Product-facing engine name: **NOVA Vault Core**.
- Rust product crate: `nova-vault-core`.
- Rust standard primitive crate: `nova-slip39-core` (library import alias retained as `slipcore` during ABI migration).
- The cryptographic backup format remains **SLIP-0039**. This implementation does not invent or rename the SLIP-0039 standard.
- The C ABI adapter Cargo package is `nova-vault-ffi`; the exported library filename and symbols retain `slipcore_ffi_*` during this compatibility phase. Android JNI and iOS Swift entry names will be migrated only with matching ABI and platform tests.

## Active Vault creation and recovery

1. Each Vault creation generates a fresh, independent 256-bit Master Secret inside Rust.
2. The root is processed by the standard SLIP-0039 EMS and Shamir share flow, with the NovaX product passphrase fixed to empty.
3. Standard 33-word 256-bit SLIP-0039 shares, metadata, RS1024 checksum and standard recovery rules are used. No proprietary wordlist or NXMS phrase format is used in the active path.
4. The current product profile uses one SLIP-0039 group with Group threshold 1-of-1; the Member threshold is one of:
   - 1-of-1
   - 2-of-2
   - 2-of-3
   - 3-of-3
   - 3-of-5
   - 5-of-5
   - 5-of-8
   - 8-of-8
5. The low-level Rust SLIP-0039 primitive still contains the standard two-level Group / Member threshold algorithm. This does not change the first product profile's Group threshold.
6. Recovery accepts the original standard shares only. The encoded Member threshold is authoritative. For each supplied group, the standard recovery input must contain exactly the encoded Member threshold k with distinct member indexes. When a user has more than k original shares, the UI must let them choose any valid k-share subset; it must not pass k+1 shares together to the strict decoder.
7. SLIP-0039 does not encode the issued total member count N in every share phrase; original N is therefore local, non-secret issuance metadata and must not be falsely inferred from the mnemonic words. After cross-device recovery, the original N may be unknown unless retained separately by the wallet's public local index.

## One wallet, N independent Vaults

- A wallet's Vault collection is identified by a random public `WalletScopeId`. It must not be derived from the wallet's BIP-39 mnemonic, wallet seed, account private key, or any Vault root.
- A collection may contain N Vaults with no product-level fixed N. Actual device memory and local storage capacity are the practical limits.
- Every Vault owns a unique 128-bit public `VaultId` derived inside Rust using a Vault-specific domain-separated HMAC keyed by that Vault's own Master Secret.
- The Vault ID is a locator only. It is not a key, commitment, authentication factor, recovery credential or substitute for the original shares.
- A restored share set must reproduce the same Vault ID and five-chain public addresses. An independent Vault must receive a different Vault ID.
- The C ABI exposes both the stable public Vault ID and the Member threshold parsed from the original shares so the mobile index never has to guess either value.
- The mobile public index stores only wallet scope, Vault ID, SLIP-0039 metadata, display label and timestamps. It never stores share phrases, Master Secrets, private keys or signing authorization material.
- Active roots and shares remain in native Rust memory. App backgrounding, idle lock or explicit lock destroys sessions; reopening requires the original SLIP-0039 shares.

## NXMS legacy quarantine

- NXMS V1/V2/V3 source, dictionaries, fixtures and historical recovery records are legacy-only and are not dependencies of the new Vault Core.
- No new Vault may be created in an NXMS format. No new recovery path may interpret NXMS words as SLIP-0039.
- Preserve legacy decoders and migration records in a sealed, migration-only area for existing users. Do not silently delete or reinterpret old backups.
- Any future legacy migration must be a separate, explicit, user-authorized migration operation: import with the original legacy decoder in an isolated migration boundary, create a fresh SLIP-0039 Vault, verify all five chain addresses on a second device, and only then mark the legacy backup migrated. It must not be part of ordinary new Vault creation or SLIP-0039 recovery.

## Secret boundary

Master Secrets, EMS values, Shamir shares, mnemonic words, child private keys and transaction authorization state never cross the Rust/native boundary into JavaScript, React Native state, WDK, RPC, analytics, crash reports, logs, clipboard, or cloud storage. Only public IDs, public metadata, public addresses and already authorized public transaction artifacts may cross the relevant interfaces.

## Production gates

- `slipcore_ffi_core_is_available() == 0` remains mandatory until all gates pass.
- Android JNI, Swift FFI, emulator/simulator installation and real-device tests must pass.
- SLIP-0039 reference vectors, all approved threshold profiles, Vault identity parity, five-chain address known-answer vectors, recovery mutation tests, duplicate/mixed-share rejection, and fuzz tests must pass.
- Native UI memory wipe, lifecycle lock, zero external egress, storage isolation, and secret-boundary tests must pass.
- Independent cryptographic/security review and release approval remain outstanding.
- No real-asset transfer and no production signing is permitted before all gates are independently accepted.
