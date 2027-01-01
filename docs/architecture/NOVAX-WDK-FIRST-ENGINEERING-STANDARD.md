# NovaX WDK-First Source Reuse and Integration Standard

**Status:** Baseline engineering rule  
**Applies to:** Every NovaX project, module, interface, package, and implementation  
**Effective:** 2027-01-01

## 1. Mandatory default

Before writing new code, inspect the official Tether Wallet Development Kit (WDK) source packages and map the capability at source level. The long-term default is to extract, decompose, selectively adapt or rewrite license-compatible protocol logic into NovaX-owned Rust modules. WDK is the primary upstream reference, not the permanent runtime wallet framework.

Disposition order:
1. Inspect and map the exact WDK source implementation, dependencies, license and tests.
2. Extract the smallest coherent protocol/codec/builder/serializer/fee/public-data module and adapt it behind a NovaX-owned Rust interface.
3. Rewrite the required behavior in Rust when the upstream language, dependency graph, architecture or security boundary makes direct extraction unsuitable; retain fixed upstream-vs-NovaX vectors.
4. Use a narrow, pinned WDK runtime dependency behind a NovaX adapter only when a written technical/security/maintenance decision proves it is safer than extraction or rewrite. It must not own Vault lifecycle or signing.
5. Reject adoption when provenance, license, security, maintenance or product requirements cannot be satisfied.

Do not reimplement blindly, but do not retain a runtime dependency merely because upstream code exists. Every adopt/modify/rewrite/reject decision must be recorded with evidence.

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
1. NovaX-owned Rust protocol modules build or obtain the unsigned transaction; a narrow upstream adapter may provide public chain data or broadcast where justified.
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


## 10. WDK source decomposition into a NovaX-owned kernel

This is a mandatory architectural principle in addition to WDK-first reuse: for every WDK capability selected for NovaX, evaluate source-level decomposition and extraction as the preferred long-term integration path. The objective is to build a NovaX-owned, modular kernel from reusable, license-compliant WDK-derived components, rather than making the product permanently dependent on WDK as a monolithic runtime wallet framework.

For each selected WDK module:

1. Map its source tree, public APIs, internal dependencies, protocol logic, cryptographic primitives, platform bindings and tests.
2. Separate chain/protocol functionality from wallet orchestration, seed management, signer implementations, UI/runtime assumptions and unrelated dependencies.
3. Extract the smallest coherent reusable units needed by NovaX (for example transaction codecs, serializers, fee/resource estimators, RPC adapters, address utilities and protocol-specific builders).
4. Replace WDK-owned wallet/seed/private-key flows with NovaX-owned interfaces. No extracted component may gain access to Vault Root, Shamir shares, recovery phrases or payment authorization secrets.
5. Place extracted code behind stable NovaX interfaces, with explicit ownership, module boundaries and dependency direction.
6. Add NovaX tests and independent test vectors before treating an extracted component as integrated.
7. Track upstream WDK changes and security fixes, and periodically reconcile or rebase the extracted components.

## 11. NovaX kernel ownership and source governance

- The target architecture is a NovaX-owned kernel with independently versioned modules for the five chain adapters, transaction parsing/review, fee/resource estimation, serialization, broadcast integration and shared interfaces.
- WDK is the primary upstream source and reference implementation for source-level decomposition; it is not automatically the permanent runtime authority for transaction execution, wallet lifecycle or signing.
- Keep a source-provenance register for every copied, forked, stripped or adapted file: upstream repository, exact commit/release, original path, local path, modifications, license and required notices.
- Preserve all applicable copyright, license and attribution notices. Never copy code whose license is incompatible with NovaX distribution; choose a clean-room reimplementation or another compatible source when necessary.
- Do not copy cryptographic code blindly. Review its assumptions, algorithms, constant-time properties, memory handling, error paths, platform behavior and audit/version correspondence before adoption.
- Avoid uncontrolled forks and duplicated implementations. Prefer small, documented modules with clear update procedures and pinned dependencies.
- The NovaX kernel must be buildable and testable independently of WDK's application-level wallet orchestration. Where a WDK package remains the safest or most maintainable choice, it may remain a pinned dependency behind a NovaX adapter; source extraction is a preferred evaluation, not a reason to discard a secure, license-compliant dependency without evidence.
- This decomposition principle applies to all NovaX modules and interfaces, not only the five chain engines. NovaX-specific NXMS V2, Shamir, Vault lifecycle, authorization, security policy, Shield and fee business logic remain NovaX-owned implementations.

## 13. Mandatory module record and three acceptance gates

Every extracted, modified, rewritten, adapted or rejected module must have a separate record containing all seven fields in `docs/integration/NOVAX-MODULE-EXTRACTION-RECORD-TEMPLATE.md`. These records are mandatory engineering artifacts.

The following status rules are hard gates:
1. Without a complete upstream source record, a module must not be marked **extraction complete**.
2. Without fixed test-vector comparison between the original implementation and NovaX Rust implementation, a module must not be marked **port complete**. Rust compilation alone is insufficient.
3. Without CI, Android/iOS cross-platform compilation evidence where applicable, and security-test evidence, a module must not be marked **accepted**.

A project-level green CI run cannot substitute for missing module-level provenance, vector comparisons or platform/security evidence. Report each module's state separately: inspected, decision recorded, extracted/reimplemented, vector-matched, CI-passed, cross-platform-compiled, security-tested, testnet-verified, accepted.

## 12. Required decision record for each WDK-derived module

Before integration, record one selected disposition:
- **Extract and own:** source is compatible and a bounded module can be maintained inside the NovaX kernel.
- **Fork and adapt:** a coherent upstream module requires changes that are best maintained as a tracked fork.
- **Pinned dependency behind adapter:** retaining the upstream package is safer or more maintainable than extraction.
- **Reimplement compatible interface:** extraction is blocked by license, architecture or security constraints; document the reason and implement only the necessary gap.
- **Do not use:** module fails license, security, maintenance or product requirements.

No module is considered complete until provenance, license review, boundary review, tests and update strategy are recorded.
