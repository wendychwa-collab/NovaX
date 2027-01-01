# NovaX WDK-First Source Reuse and Integration Standard

**Status:** Baseline engineering rule  
**Applies to:** Every NovaX project, module, interface, package, and implementation  
**Effective:** 2027-01-01

## 1. Mandatory default

Before writing new code, inspect the official Tether Wallet Development Kit (WDK) source packages and determine whether the required capability already exists. Prefer, in order, as appropriate:

1. Directly depend on and configure the official WDK package.
2. Extend or adapt its public interfaces.
3. Copy and maintain a clearly attributed, license-compliant source subset.
4. Extract a smaller module from WDK and integrate it behind a NovaX adapter.
5. Fuse WDK components with NovaX native components.
6. Write new code only for verified gaps, incompatible interfaces, or NovaX-specific security/business logic.

Do not reimplement an existing WDK capability merely because a new implementation seems easier. Record why a reuse option was rejected.

## 2. Required WDK-first audit

For every capability, record:
- Official repository/package, exact version or commit, source path, release status and supported platforms.
- License and notice/attribution obligations; preserve copyright and license files when copying or extracting.
- API maturity, dependency tree, build reproducibility, security advisories and maintenance status.
- Supported chains, networks, transaction types, token standards and edge cases.
- Whether the component can operate with a NovaX-controlled signer without receiving Vault secrets.
- Required adapter work, test vectors, known limitations and acceptance evidence.

Do not describe a capability as supported merely because a chain-level package exists. Verify the exact operation and transaction type.

## 3. Preferred reuse scope

Audit and reuse WDK first for:
- Five-chain account/address and public-chain data adapters.
- Balance and token metadata retrieval.
- Unsigned transaction construction and serialization.
- Fee/resource estimation.
- Chain-specific transaction formats, codecs and protocol utilities.
- Broadcast and transaction-status/confirmation queries.
- Supported token standards and chain-specific helpers.
- Custom signer interfaces and platform integration points.

Audit Ethereum and BNB together as EVM-family implementations while retaining distinct chain IDs, networks and transaction-domain checks. Audit TRON, Bitcoin and Solana independently. Treat Bitcoin Ordinals/Runes and other non-standard asset protocols as separate adapters requiring explicit review.

## 4. NovaX-owned security boundary — must not be delegated to WDK

WDK reuse must not weaken these NovaX-owned components:
- NXMS V2, NovaX-exclusive wordlist descriptor and original Shamir k-of-n share recovery.
- Vault Root generation, reconstruction, session lifecycle, isolation, locking and zeroization.
- Root-to-chain derivation policy and account/path validation.
- Native transaction parsing/review policy and exact transaction-digest binding.
- Three-segment local payment authorization and one-time authorization lifecycle.
- Final signing boundary and independent signature verification.
- Shield advisory policy, asset eligibility policy and the 0.7% net-deduction fee policy.

WDK must not receive or persist Vault Root, Shamir shares, recovery phrases, payment password material, or unrestricted private keys. Prefer a NovaX-controlled native signer/custom-signer adapter. Any unavoidable secret-bearing integration must be treated as a security exception and must not proceed without explicit architecture review and tests.

## 5. Five-chain integration requirements

For each chain, prove the complete path:
1. WDK builds or obtains an unsigned transaction.
2. NovaX independently parses and validates the exact transaction effects.
3. Asset identity is verified by chain, network and contract/Mint/address, not symbol or logo.
4. Amounts, decimals, recipient, change, fees/resources, nonce/sequence, chain ID and all relevant instructions are reviewed.
5. NovaX binds the complete transaction digest and fee/quote facts to a short-lived, one-time authorization.
6. The NovaX native signer signs only the authorized payload.
7. The signature is independently verified.
8. WDK may broadcast the exact signed bytes and query confirmation; the broadcast payload must match the reviewed transaction.

Required chain coverage:
- Ethereum: native ETH, ERC-20, EIP-1559, contract calls and calldata effects.
- BNB Smart Chain: native BNB, BEP-20, chain/network IDs and contract calls.
- TRON: TRX, TRC-20, protobuf transaction fields, txid and resource/fee checks.
- Bitcoin: UTXO, PSBT, inputs, outputs, change, fee and SegWit; Ordinals/Runes separate.
- Solana: SOL, SPL Token, Token-2022, Message/Instruction/account validation and rent/fee checks.

## 6. Fee and asset-policy integration

The NovaX 0.7% service fee is deducted from the user-entered gross transfer amount; it is not added on top. Network/miner/resource fees remain separate. Reuse WDK fee estimation where suitable, but NovaX owns quote validation, asset eligibility, fee calculation, net recipient amount, collector routing and authorization binding.

Each chain requires a reviewed atomic fee-routing design. Do not silently add a second transfer, use an unreviewed contract/program, or treat a parsable token as an eligible fee asset. Missing/stale quotes, ineligible assets, unsupported routes or changed transaction facts must fail closed.

## 7. Platform and build rules

- Android and iOS are the primary product platforms.
- Reuse WDK mobile-compatible packages only after verifying native dependency and ABI compatibility.
- Keep secrets out of JavaScript, WebView, analytics, RPC, crash reports, logs, clipboard and cloud storage.
- Browser/Web product work remains deprioritized unless explicitly re-authorized.
- Do not rebuild mobile packages until all existing Vault acceptance gates pass. Do not reuse retired legacy APK/iOS artifacts.

## 8. Acceptance and reporting

Every reused or extracted WDK component must have:
- Pinned version/commit and reproducible dependency lock.
- License compliance record.
- Adapter-level unit and integration tests.
- Positive, negative, malformed-input and wrong-network tests.
- Independent test vectors for parsing, serialization, signing and verification.
- Android and iOS native runtime evidence where applicable.
- Explicit status: inspected, integrated, compiled, tested, testnet-verified, or production-accepted.

WDK reuse is a development strategy, not proof of completion or security. Keep `nx_core_is_available() == 0` until all eight NovaX Vault acceptance gates and five-chain testnet end-to-end checks pass.

## 9. Immediate execution order

1. Inventory official WDK repositories/packages and pin exact versions/commits.
2. Build a capability matrix for all five chains and NovaX requirements.
3. Identify custom-signer and secret-boundary integration paths.
4. Reuse/adapt WDK modules before implementing missing transaction/token functionality.
5. Complete deterministic cross-platform NXMS V2 recovery and native signer integration.
6. Complete chain parsers, token eligibility, fee routing and independent signature verification.
7. Run security regressions and five-chain testnet end-to-end acceptance.
8. Only then rebuild Android and iOS release candidates.
