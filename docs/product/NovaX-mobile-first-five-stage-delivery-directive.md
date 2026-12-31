# NovaX Mobile-First Delivery Directive

**Status:** Active delivery priority  
**Primary platforms:** Android and iOS  
**Deferred platforms:** Web wallet and browser Extension

## Product delivery decision

All five NovaX delivery stages are now mobile-first. Android and iOS are the primary product surfaces, integration targets, test targets, and release artifacts. Web and browser Extension work is paused or kept to maintenance-only scope; it must not consume the main implementation capacity while mobile delivery gates remain open.

This is a prioritization change, not a reduction in security requirements. Mobile functionality must not be declared complete because a web shell or design document exists.

## Five-stage execution order

### Stage 1 — Android/iOS product UI and application foundations (highest priority)

Build the complete mobile information architecture and reusable native UI system across both platforms:
- onboarding, create wallet, restore ordinary wallet, wallet unlock, account and asset overview;
- five-chain account/address presentation for ETH, BNB, TRON, BTC and SOL;
- receive, send, transaction review, activity/history, network selection and fee states;
- Nova Shield security centre, risk explanations and safe empty/loading/error states;
- Vault entry, setup, share creation, backup confirmation and recovery screens, kept visibly unavailable until release gates pass;
- settings, privacy, security, language, currency and app lifecycle states.

Use shared design tokens and components where practical, while respecting platform-native navigation, secure input, accessibility, keyboard, biometric and lifecycle behaviour. All balances, activity, risk verdicts and chain states must be sourced from real integrations or clearly labelled as unavailable/test data. Never invent live values.

Acceptance: Android and iOS screen parity, responsive layouts, accessibility/touch targets, no secret exposure through screenshots/logging/analytics, navigation and lifecycle tests, and successful install/launch builds on supported devices.

### Stage 2 — Vault native key engine and recovery

Implement and review native-only Vault root generation, original-share creation, local share handling, same-set k-of-n restore, secure memory lifecycle and fail-closed platform interfaces. Preserve every universal Vault invariant:
- only original share mnemonics from the same original share-set at the original threshold can restore;
- ordinary BIP39, passwords, cloud data, device state, HMAC capsules and other artifacts cannot recover a Vault;
- root secrets, shares, private keys and reconstruction material never leave the device;
- Vault remains disabled until independent review and physical-device acceptance pass.

### Stage 3 — Five-chain native derivation and transaction signing

Implement native derivation/address and signing paths for Ethereum, BNB, TRON, Bitcoin and Solana. Keep root and derived private key material in native memory. WDK may orchestrate public metadata, RPC, fee estimation, transaction construction and broadcast only where the signer boundary is proven safe. Parse and review each chain's transaction format natively; reject unsupported or ambiguous payloads. BTC must retain its PSBT-specific validation boundary.

### Stage 4 — Three-segment transaction authorization

Keep the three visible input segments as one passphrase concatenated in displayed order. This credential authorizes only the currently reviewed outgoing transaction signature. It is not a Vault unlock or recovery credential and is not three Shamir shares. Collect and verify it in native secure UI; bind one-shot authorization to the exact transaction digest, chain, network, account and short-lived session. Any material transaction mutation requires fresh review and authorization. Never provide cloud/email/password-reset recovery.

### Stage 5 — Integration, security validation and mobile release

Run end-to-end integration and adversarial tests on Android and iOS, including cross-platform original-share recovery, five-chain address/signature vectors, transaction mutation, app background/termination, memory clearing, backup exclusions, telemetry/log/crash inspection, secret egress source-to-sink review and dependency provenance. Complete independent cryptographic/security review and physical-device drills before enabling Vault or authorizing production use.

## Delivery rules

1. Android and iOS CI/build gates are first-class and required for every relevant change.
2. Provide installable Android artifacts and iOS build/test artifacts when the corresponding CI and signing environment supports them; never imply an iOS install package can be produced without the required Apple signing/distribution setup.
3. Web and Extension receive maintenance-only attention unless a mobile blocker depends on a shared package.
4. Keep testnet and production boundaries explicit; do not make mainnet transactions during development validation.
5. Do not mark a stage complete based on documentation, UI mockups, stubs, or compile-only scaffolds.
6. Vault stays fail-closed (isAvailable=false) until every required security gate has passed.
7. Report status concisely with verified commit, build/test outcome, and remaining release blockers.