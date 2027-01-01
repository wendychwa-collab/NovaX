# NovaX Vault Derivation Profile v1 — Scheme A

Status: **FROZEN FOR IMPLEMENTATION; implementation and release acceptance remain pending.**

This profile records the user's explicit selection of Scheme A on 2027-01-01. It is normative for NovaX Vault-only v1. It does not enable the native key engine, assert that addresses/signatures work, or authorize an app build.

## 1. Root input

The only root input is the 32-byte root reconstructed from the original NXMS V2 Shamir k-of-n shares belonging to one ceremony.

- The 32 root bytes are passed directly as the BIP-32 seed input for secp256k1 chains.
- The 32 root bytes are passed directly as the SLIP-0010 seed input for Ed25519.
- No per-chain HKDF, custom salt, prefix, concatenation, truncation, or second derivation layer is permitted in v1.
- BIP-32 master generation uses the standard HMAC-SHA512 construction with key `Bitcoin seed`.
- SLIP-0010 Ed25519 master generation uses the standard HMAC-SHA512 construction with key `ed25519 seed`.
- The implementation MUST use reviewed, pinned implementations of these standards; do not hand-roll HMAC, curve arithmetic, scalar handling, or key serialization.
- The root and every intermediate/child private key remain inside the Rust/native security boundary and must be zeroized when no longer needed.

The word "direct" means the 32-byte Vault Root is the seed message supplied to the standard master-key algorithm. It does not mean the root bytes are themselves used as a private scalar.

## 2. Chain paths and address encodings

Address index is fixed to zero in v1. `accountIndex` is a validated non-hardened integer in the supported account range; the path's hardened account component is encoded according to BIP-32 path rules.

| Chain | Curve / derivation | Path | Address format | v1 network policy |
|---|---|---|---|---|
| Ethereum | secp256k1 / BIP-32 | `m/44'/60'/{accountIndex}'/0/0` | Ethereum EIP-55 | Sepolia for test acceptance |
| BNB Smart Chain | secp256k1 / BIP-32 | `m/44'/60'/{accountIndex}'/0/0` | EVM EIP-55 | BNB testnet (chain ID 97) |
| TRON | secp256k1 / BIP-32 | `m/44'/195'/{accountIndex}'/0/0` | Base58Check TRON address | Shasta for test acceptance |
| Bitcoin | secp256k1 / BIP-32 | `m/84'/1'/{accountIndex}'/0/0` | Native SegWit v0 P2WPKH, Bech32 | Testnet only |
| Solana | Ed25519 / SLIP-0010 | `m/44'/501'/{accountIndex}'/0'` | Base58 public key | Devnet for test acceptance |

### ETH and BNB identity

Ethereum and BNB Smart Chain intentionally derive the same private/public key and address for the same Vault and account index. Network and transaction domain separation is enforced by the transaction parser and signing digest (including the correct EVM chain ID), not by deriving a second address.

### Bitcoin network boundary

Bitcoin v1 is testnet-only. Coin type 1 is used as specified by BIP-84 test-network convention. The application MUST reject mainnet broadcast and MUST validate the expected testnet address/network encoding. This profile does not authorize Bitcoin mainnet use. A future mainnet profile requires an explicit versioned decision and compatibility review.

### Solana network boundary

Solana address derivation is network-independent; the cluster is bound and validated in the transaction message/signing review. v1 test acceptance uses Devnet. Mainnet is not enabled by this profile.

## 3. Transaction signing profile

The key derivation profile is common, but transaction parsing and signing remain chain-specific:

- Ethereum and BNB Smart Chain: parse supported EVM typed transactions; v1 supports EIP-1559; validate chain ID and all transaction fields; secp256k1 ECDSA with canonical low-S handling and correct recovery semantics.
- TRON: parse canonical protobuf transaction; compute the protocol-defined transaction ID from canonical `raw_data`; sign the protocol-defined digest with secp256k1; validate owner address, expiration and network.
- Bitcoin: v1 supports PSBT and SegWit v0 P2WPKH using BIP-143 sighash; validate every input, UTXO, script, amount, fee, change output and sighash. Taproot and unsupported script types are rejected.
- Solana: parse the serialized message; validate cluster context, fee payer, recent blockhash, account metas, instruction data and program IDs; sign the canonical message with Ed25519.

No chain may sign opaque bytes. Unsupported transaction types, non-canonical encodings, malformed payloads, wrong networks, signer mismatches and invalid signatures are hard failures before returning a signed artifact.

## 4. Three-segment payment authorization

The three-segment password is only a local, single-transaction signing authorization factor. It is not a Vault unlock, root reconstruction, share recovery or cross-device recovery mechanism.

Native Rust/platform code must bind authorization to the exact tuple:

`(Vault session, chain, network ID, account, canonical transaction digest, nonce, expiry)`

The three segments are entered only in native UI and must never cross JavaScript, WDK, RPC, analytics, crash reporting, logs or clipboard. Authorization is one-use and is invalidated on payload/account/network change, timeout, cancellation, app backgrounding, session disposal or failed validation. The signer re-parses and revalidates the exact transaction immediately before signing and locally verifies the resulting signature.

## 5. Shield and WDK boundaries

- Shield risk severity is advisory and cannot by itself veto a user's transfer intent.
- Deterministic integrity failures (digest mismatch, malformed payload, wrong chain/network/account, replayed/expired authorization, invalid signature) must refuse signing.
- Risk-provider outage, missing reputation or an absent optional risk receipt must not be misclassified as transaction-integrity failure.
- WDK may fetch public chain data, build unsigned transactions, broadcast the exact user-authorized signed artifact, and query public status. WDK never receives root/share/child private keys or password segments.

## 6. Required implementation and acceptance evidence

1. Pin and internally review exact BIP-32, SLIP-0010, secp256k1, Ed25519, Keccak/EIP-55, Base58Check, Bech32, Bitcoin transaction/PSBT, TRON protobuf and Solana message dependencies. Verify release tarballs, source correspondence, lockfiles, licenses and maintenance.
2. Generate independent known-answer vectors for root-to-master and every chain path/address. Record source/specification provenance and expected intermediate public values; never include private keys derived from production user secrets.
3. Add positive and negative tests: invalid account indexes, wrong network IDs, malformed paths, invalid points/scalars, bad checksums, invalid encodings, wrong chain IDs, altered transaction fields, invalid signatures and unsupported transaction families.
4. Implement the entire derivation/sign/verify path in Rust, then expose only public addresses and public signed artifacts through the C ABI.
5. Android JNI and iOS Swift FFI must call the same Rust implementation and produce identical public outputs for every vector.
6. Implement native-only three-segment entry, transaction review, one-use authorization, timeout and lifecycle invalidation.
7. Complete Vault create/share ceremony/backup acknowledgement/original-share restore/session lifecycle and secure-memory tests.
8. Complete Shield advisory-vs-integrity tests, WDK broadcast boundary tests, leak/log/network/memory/exception/replay/cross-device tests, and five-chain testnet transfer tests.
9. Keep `nx_core_is_available() == 0` and all release entry points fail-closed until every required implementation and acceptance gate passes.
10. Only after all gates pass, build fresh Android and iOS packages from the same commit, install and launch them, and complete testnet acceptance. Previous mobile artifacts are not eligible.

## 7. Compatibility and versioning

This is `novax-vault-derivation-v1`. Any change to root input handling, master-key labels, paths, account-index semantics, address encodings, network policy or signing serialization requires a new profile version, migration analysis and new known-answer vectors. Never silently reinterpret an existing Vault root under a changed profile.
