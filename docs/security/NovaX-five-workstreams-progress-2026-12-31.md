# NovaX five workstreams progress — 2026-12-31

## Architecture separation implemented (code-level, not release approval)

The ordinary wallet and Vault now have explicit package entry points and separate runtime modules:

- Ordinary wallet: `createBip39WalletRuntime` in `packages/wallet-core/src/runtime.js`. It validates standard BIP-39 and derives the ordinary WDK seed. The former `createNovaXRuntime` remains only as a backwards-compatibility alias; new code must use the explicit BIP-39 name.
- Vault: `packages/wallet-core/src/vault-runtime.js`, exported as `@novax/wallet-core/vault-runtime`. It imports neither BIP-39 nor the ordinary runtime and does not create a WDK instance from a seed phrase.
- Vault accepts only a mutable 32-byte independent root and dedicated adapters for Ethereum, BNB, TRON, Bitcoin and Solana. It rejects mnemonic strings and incomplete adapter sets.
- `NOVAX_VAULT_SIGNING_RELEASE_ENABLED` is hard-coded false. Even with placeholder adapters, the Vault runtime fails closed until audited root-to-chain derivation and dedicated signers are implemented.
- Added tests for ordinary BIP-39 rejection at the Vault boundary, required five-chain adapters, no direct network/logging imports in the Vault runtime, and disabled release state.
- Added `docs/security/NovaX-wallet-vs-vault-separation.md`.

This is a genuine code-level isolation boundary, but not a claim that the five Vault signers or production navigation wiring are complete. Existing ordinary wallet functionality remains on the BIP-39 path. Vault creation/restoration remains NXMS-2 original-share-only.

## Five workstreams

1. **Shamir provenance/SRI — partial.** v0.0.4 exact version and corroborating SRI were identified, but NovaX still has no committed root `package-lock.json`. The v0.0.4 source commit differs from the Cure53 report commit; release-specific independent review remains required.
2. **WDK five-chain Vault integration — partial architecture only.** Separate signer boundary and five-chain adapter contract are now present. No root-to-EVM/BNB/TRON/BTC/Solana key derivation or production signer adapter is approved yet.
3. **Zero-egress — initial regression guard only.** The Vault runtime itself has no direct network/logging imports, and a static regression test checks this module. This does not yet audit the full app call graph, RPC/API, telemetry, crash reporting, analytics, clipboard, OS backup, logs or runtime traffic.
4. **Memory residue — open.** Existing JavaScript zeroization remains best-effort. Native secure-memory implementation and memory/crash-dump testing remain outstanding.
5. **Physical Android/iOS acceptance — open.** Simulator/CI builds are not physical-device acceptance. Cross-device recovery, lifecycle, secure-store and OS-backup drills remain outstanding.

## Release state

Vault remains disabled. No Vault commercial test readiness is claimed. Continue ordinary wallet testing independently; do not allow BIP-39, ordinary wallet seed, password, cloud artifact, HMAC capsule or device-local key to create, restore, unlock, attach to, or sign for any Vault.
