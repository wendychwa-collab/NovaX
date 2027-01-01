# NovaX EVM extraction ledger — ETH / BNB phase 1

Date: 2027-01-01  
Status: initial upstream source inspection and first native decoder module committed; full transaction-builder extraction and signing remain incomplete.

## Upstream source inspected

- Repository: https://github.com/tetherto/wdk-wallet-evm
- Exact inspected upstream tree commit: `89027e11d002fd8c7cbb667dd52dcb830942df06`
- Package manifest at that commit: `@tetherto/wdk-wallet-evm@1.0.0-beta.29`
- License declared by package and repository: Apache-2.0
- Inspected source paths:
  - `src/wallet-account-evm.js`
  - `src/wallet-account-read-only-evm.js`
  - `src/signers/signer-evm.js`
  - `src/signers/private-key-signer-evm.js`
  - `src/signers/seed-signer-evm.js`
  - `package.json`, `LICENSE`, `README.md`

The package uses ethers `6.18.0` for EVM transaction objects, contract calls and provider interactions, and `@noble/secp256k1@2.2.3` in its dependency graph. Its wallet-account implementation offers both transaction signing and a send path that can submit raw signed transactions. The seed/private-key signer files and `keyPair` exposure are expressly outside NovaX's Vault trust boundary.

## Extraction decision

Do not copy the WDK account classes, signer classes, seed lifecycle, or the `sendTransaction()` orchestration. The useful reusable public-chain behavior is to be isolated behind NovaX-owned interfaces:

1. populate an unsigned EIP-1559 transaction using public RPC data only;
2. canonicalize and serialize the unsigned type-2 envelope;
3. decode contract calldata into complete user-visible effects;
4. pass the exact unsigned payload to the Rust native parser and authorization layer;
5. receive a native-signed artifact and submit that exact artifact without rebuilding or mutating it.

WDK source remains Apache-2.0. Any future source copied or adapted must preserve Tether copyright/license notices, include the Apache-2.0 license and applicable NOTICE attribution, and record file-level modifications. No WDK source code is claimed to have been copied in this pass.

## NovaX implementation added

- `native/novax-crypto-core/src/evm_abi.rs`
- Commit: `df32fafe6b5a46b7f57c3fc455cf58da1c0f306a`
- Module registration commit: `d04081dc24f0f7a030f5e1c9baf841f66f30985e`

The new native module strictly decodes standard ABI calldata for:
- `transfer(address,uint256)`
- `approve(address,uint256)`
- `transferFrom(address,address,uint256)`

It validates canonical address padding, exact calldata lengths and known selectors; reports token contract, recipient/owner/spender, atomic amount and unlimited-allowance status. It rejects unknown selectors and trailing data. Token identity must still come from a separately verified chain/network contract address, never a token name or logo.

**Important limitation:** this is a standalone native ABI decoder foundation. It is not yet wired into `parse_unsigned_eip1559`, `NxTransactionReview`, the mobile confirmation UI, authorization digest, or signer. It does not yet support EIP-2612 permit, EIP-7702 authorization lists, multicall, proxy-specific methods, or arbitrary contract execution. These must remain rejected until their effects can be represented and reviewed in full.

## Remaining ETH / BNB phase-1 work

1. Extract/rewrite unsigned transaction population and RLP serialization into a NovaX-owned module with fixed byte-for-byte vectors.
2. Extend the EIP-1559 parser to expose native transfers and supported ERC-20/BEP-20 effects through a complete review structure. Bind token contract, function selector, every actor, amount/allowance, chain ID, nonce, gas limit, fee caps, access list and exact payload digest.
3. Add a reviewed Rust secp256k1 dependency only after exact crate archive, source tag, license, checksum, feature and platform review. The current `Cargo.toml` does not yet declare a direct Rust secp256k1 signer dependency.
4. Implement deterministic low-s ECDSA signing and independent recovery/verification against pinned test vectors; verify exact EIP-1559 signed RLP and transaction hash.
5. Connect authorization to the signer, reparse the exact payload immediately before signing, compare the review digest, and keep one-time authorization semantics.
6. Run fixed vectors on Ethereum Sepolia (11155111) and BNB testnet (97), including native transfer, ERC-20/BEP-20 transfer, approval, malformed ABI, unknown selector, wrong chain, replay and fee mutation.
7. Only then add Android JNI/iOS Swift FFI calls for the reviewed EVM path. No mobile app build is authorized by this phase.

## Acceptance guardrails

- Vault Root, NXMS shares, mnemonics, private keys, derivation intermediates and payment credentials never enter WDK or JavaScript.
- No WDK stock signer, JS signer, mock signer or private-key export.
- `nx_sign_authorized_transaction()` remains `NotImplemented` and `nx_core_is_available() == 0` until the full end-to-end gates pass.
- A green Rust parser test alone is not evidence of testnet signing, broadcast, Android/iOS runtime integration, or a release artifact.


## Independent secp256k1 deterministic-signature KAT — added 2027-01-02

Reference provenance:
- Independent reference implementation: Haskoin secp256k1 RFC6979 ECDSA implementation, `Haskoin/Crypto/ECDSA.hs`.
- Published fixed vector: Bitcoin Forum, “Deterministic Usage of DSA and ECDSA Digital Signature Algorithms (RFC 6979)”, post #46 (2013-10-08), lines 193–239; original topic author confirms the vectors in post #47.
- Reference vector tuple: private scalar `1`; message UTF-8 `Everything should be made as simple as possible, but not simpler.`; SHA-256; expected compact R||S:
  `33a69cd2065432a30f3d1ce4eb0d59b8ab58c74f27c41a7fdb5696ad4e6108c96f807982866f785d3f6418d24163ddae117b7db4d5fdf0071de069fa54342262`.
- This fixed expected signature is copied as immutable test data. NovaX does not compute the expected value at test time.
- NovaX test: `external_haskoin_rfc6979_secp256k1_sha256_kat` in `evm_signer.rs`; it recomputes SHA-256(message), signs with the selected k256 API, compares all 64 signature bytes, then verifies using the public-only verifier.
- Source URL: https://bitcointalk.org/index.php?topic=285142.40 (posts #46–#47); independent implementation link cited in the post: https://github.com/plaprade/haskoin-crypto/blob/master/src/Haskoin/Crypto/ECDSA.hs.

This establishes an external deterministic secp256k1 primitive KAT. It does not by itself establish the EVM raw-transaction parser, authorization integration, sender derivation or cross-platform acceptance; those remain separate gates.
