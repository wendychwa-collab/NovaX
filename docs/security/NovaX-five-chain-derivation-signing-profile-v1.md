# NovaX five-chain derivation and signing profile v1

Status: **profile contract defined; native implementations and chain-specific known-answer vectors are NOT complete; Vault remains disabled.**

## Root separation

- Ordinary wallet: standard BIP-39 mnemonic processing and its BIP-39 passphrase semantics.
- Vault: independently generated 256-bit root reconstructed only from the same Vault's original NXMS V2 Shamir share mnemonics meeting the original threshold.
- The two root domains are opaque, typed and non-convertible. No BIP-39 restore, wallet seed, password, HMAC capsule, cloud record or device identifier may create, unlock, attach to or recover a Vault.
- A shared low-level primitive implementation does not imply shared root material or recovery state.
- All root material, share phrases, child private keys, signing password segments and reusable authorization state stay inside native code/native UI. The JS bridge receives only opaque session IDs, public addresses and signed public transaction artifacts.

## Chain profile table

All paths use account index `a`; address index is fixed to zero in this profile. These are normative path identifiers for implementation and vector review, not evidence that native derivation is implemented.

| Chain | Key derivation | Account path | Address |
|---|---|---|---|
| Ethereum | BIP-32 secp256k1 | `m/44'/60'/a'/0/0` | Keccak-256 public-key hash, EIP-55 |
| BNB Smart Chain | BIP-32 secp256k1 | `m/44'/60'/a'/0/0` | Same EVM key/address convention as Ethereum |
| TRON | BIP-32 secp256k1 | `m/44'/195'/a'/0/0` | Keccak-256, 0x41 prefix, Base58Check |
| Bitcoin | BIP-32 secp256k1, BIP-84 | `m/84'/coinType'/a'/0/0`; coinType 0 mainnet, 1 testnet | P2WPKH, Bech32 (bc1/tb1) |
| Solana | SLIP-0010 Ed25519 | `m/44'/501'/a'/0'` | Ed25519 public key, Base58 |

BNB is explicitly BNB Smart Chain (EVM), not the legacy Binance Beacon Chain. The earlier custom BNB derivation-domain override has been removed because it would produce a non-standard, non-interoperable path while the wallet is intended to use BNB Smart Chain. ETH and BNB therefore intentionally derive the same address for a given root and account index; chain/network authorization still distinguishes their transactions.

## Transaction signing and validation

- Ethereum / BNB: parse the exact unsigned transaction; enforce chain ID and account nonce/value/fee fields; support the agreed EIP-1559 typed transaction (and legacy EIP-155 only if explicitly enabled); sign the canonical signing hash with secp256k1; independently decode and recover the signer from the signed result.
- TRON: parse the protobuf transaction and exact `raw_data`; verify network/chain context and contract payload; sign SHA-256(`raw_data`) with secp256k1; verify the recovered address and transaction ID before returning the artifact.
- Bitcoin: accept a validated PSBT; enforce network, UTXO/script ownership, amounts, fee, change outputs and sighash policy; sign native SegWit v0 P2WPKH inputs using BIP-143; verify each signature and final transaction before returning it. Taproot is out of v1 scope.
- Solana: parse the exact serialized message; validate cluster, fee payer, account, recent blockhash, instructions and program IDs; sign the message with Ed25519; verify the signature against the expected public key.
- No chain may sign an opaque byte blob without chain-specific parsing and semantic checks.
- The same Shield attestation must bind the canonical unsigned transaction digest, chain, network, account and single-use nonce. Shield risk warnings are advisory, but native signature authorization and payload-integrity checks remain mandatory.

## Native shared-core interface

The public TypeScript contract in `packages/mobile/src/security/vault-native-key-engine.contract.ts` defines:
- `wallet-bip39` and `vault-nxms-v2` as separate opaque session domains.
- Public-only address derivation and authorized transaction signing requests.
- No bridge method accepting a mnemonic, phrase, share words, seed, root, private key or password.
- A capability response that must remain unavailable until the native implementation and vectors are independently approved.

Kotlin and Swift currently contain registration/fail-closed scaffolds only. They are not cryptographic implementations and must not advertise availability. The Rust/native implementation, FFI, memory lifecycle, and platform-specific tests remain outstanding.

## Required known-answer vectors before enabling

The existing `novax-native-vectors-v1` fixture currently verifies HKDF-SHA-512 chain-domain outputs and Shield receipt canonicalization only. It does not prove BIP-32, SLIP-0010, EVM/TRON address encodings, Bitcoin Bech32 addresses, transaction serialization or signatures.

The next vector set must contain independently sourced expected values for:
1. BIP-32 master and child keys at each secp256k1 path, with public-only expected xpub/point/address outputs.
2. SLIP-0010 Ed25519 master and child public keys for Solana.
3. Ethereum and BNB address equality for the same root/account and chain-specific transaction domain separation.
4. TRON Base58Check address and SHA-256 transaction signing/recovery.
5. Bitcoin BIP-84 testnet address, PSBT/BIP-143 sighash, signature and final transaction.
6. Solana devnet public key, message bytes and Ed25519 signature.
7. Invalid path, wrong network, wrong chain ID, wrong account, wrong payload, replayed receipt and signer mismatch rejection.
8. The same vectors on Android and iOS, compared byte-for-byte.

Do not invent expected outputs or derive expected values using the same implementation under test. Generate them from independently reviewed reference implementations and record exact source versions and provenance.

## Activation gate

Vault remains fail-closed until exact dependency archives/SRI, audit scope, native primitives, chain vectors, cross-platform tests, native-only share ceremony, recovery, zeroization and independent security review all pass. No real assets or mainnet transfers are permitted before testnet acceptance.
