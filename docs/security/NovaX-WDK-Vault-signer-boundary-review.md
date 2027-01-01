# WDK custom signer security review — Vault boundary

## Findings from the pinned wallet module source

The pinned WDK wallet packages publish `./signers` entry points and private-key signer classes. This confirms custom signer integration is technically possible at the module boundary, but the stock private-key signers are **not approved as the Vault key custody boundary**.

Source inspection found:
- EVM `PrivateKeySignerEvm` copies the supplied key into a `MemorySafeSigningKey` and supports `dispose()`, but its `keyPair` getter exposes `privateKeyBuffer` while live.
- TRON `PrivateKeySignerTron` copies the private key into a `Uint8Array`, exposes it through `keyPair.privateKey`, and uses `sodium_memzero` during disposal.
- Bitcoin `PrivateKeySignerBtc` exposes its account private key through `keyPair.privateKey` and zeroes it during disposal.
- Solana `PrivateKeySignerSolana` exposes `keyPair.privateKey` while live and zeroes it during disposal.

Consequently, do not instantiate these stock signer classes directly for Vault signing until an audited adapter prevents private-key getters from crossing the application boundary and the complete dependency/runtime memory model is reviewed. A JavaScript wrapper that merely hides a property is not sufficient if the underlying object or key buffer remains reachable.

## Current NovaX enforcement

`packages/wallet-core/src/vault-runtime.js` now requires:
- a 32-byte independent root buffer, never a mnemonic string;
- five chain-specific signer adapters;
- EVM/BNB/TRON/Solana: `getAddress`, `signTransaction`, `dispose`;
- Bitcoin: `getAddress`, `signPsbt`, `dispose`;
- no exposed `keyPair`, `privateKey`, `secretKey`, `mnemonic`, `seed`, or key-export methods.

The runtime remains hard-disabled. These interface checks are defense-in-depth only; they do not prove an adapter's internals are safe. Production integration should use a native signer boundary that retains key material inside native memory and returns only public addresses and signatures. WDK should be used as the transaction/account orchestration layer only if its custom signer contracts permit this without exposing key material.

## Source references

- EVM signer source: https://github.com/tetherto/wdk-wallet-evm/blob/main/src/signers/private-key-signer-evm.js
- TRON signer source: https://github.com/tetherto/wdk-wallet-tron/blob/main/src/signers/private-key-signer-tron.js
- Bitcoin signer source: https://github.com/tetherto/wdk-wallet-btc/blob/main/src/signers/private-key-signer-btc.js
- Solana signer source: https://github.com/tetherto/wdk-wallet-solana/blob/main/src/signers/private-key-signer-solana.js

## Decision

No stock WDK private-key signer is currently authorized for Vault. Five-chain Vault signing remains unimplemented and release-disabled pending a reviewed native signer design, deterministic vectors, transaction-signing tests, disposal/zeroization tests and independent review.
