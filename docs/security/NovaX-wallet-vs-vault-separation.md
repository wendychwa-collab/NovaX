# NovaX wallet and Vault separation architecture

## Product boundary

NovaX has two distinct recovery domains. They must not share a root, recovery function, seed conversion, storage slot, or unlock fallback.

| Domain | Recovery input | Root material | Runtime |
|---|---|---|---|
| Ordinary wallet | Standard BIP-39 mnemonic (+ optional BIP-39 passphrase) | BIP-39 seed | WDK ordinary wallet runtime |
| Vault | Original NXMS-2 share mnemonics from the same original share-set, meeting the original k-of-n threshold | Independent random 256-bit Vault root | Dedicated Vault signer boundary; not the ordinary WDK seed constructor |

## Ordinary wallet path

- `generateRecoveryPhrase` and `isValidRecoveryPhrase` in `vault.js` are ordinary-wallet-only BIP-39 helpers despite the historical file name.
- `createBip39WalletRuntime` in `runtime.js` validates the ordinary phrase and derives a BIP-39 seed for the ordinary WDK wallet managers.
- The legacy `createNovaXRuntime` export is a compatibility alias only; new code must use the explicit `createBip39WalletRuntime` name.
- No ordinary wallet runtime object may be passed to Vault create, restore, unlock, or signing functions.

## Vault path

- `vault-shamir-v2.js` creates an independent random root and splits its opaque bytes using the NXMS-2 Shamir share format.
- `vault-runtime.js` is a separate module. It imports no BIP-39 package, no ordinary wallet runtime, no ordinary WDK seed constructor, and no RPC client.
- It accepts only a 32-byte mutable root buffer plus dedicated adapters for Ethereum, BNB, TRON, Bitcoin and Solana.
- The Vault signing release flag is deliberately `false`; the factory fails closed even when adapters are supplied. This is an architecture boundary and a regression guard, not a claim that five-chain signing is implemented.
- No conversion from the Vault root to a BIP-39 phrase is permitted.
- No BIP-39 phrase, ordinary wallet seed, password, cloud artifact, HMAC capsule, or device-local key may unlock or recreate a Vault.

## What is not yet complete

1. Audited root-to-chain derivation for all five chain families.
2. Dedicated local/native signer implementations with sign/verify test vectors.
3. Secure API that never exposes exportable raw private keys and never routes Vault material through the ordinary WDK constructor.
4. Production navigation and account-state wiring that keeps the two domains separate.
5. Full zero-egress and native memory review.

Until those items and the existing automated, physical-device and independent-review gates pass, Vault remains disabled. The ordinary BIP-39 wallet remains available independently.
