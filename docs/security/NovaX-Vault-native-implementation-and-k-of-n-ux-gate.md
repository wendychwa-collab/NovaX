# NovaX Vault native implementation and K-of-N user-choice gate

Status: **IMPLEMENTATION BACKLOG / NOT A RELEASE APPROVAL**. Android Kotlin and iOS Swift cryptographic engines, deterministic five-chain vectors, native signing, native payment authorization, physical-device drills, and end-to-end zero-egress evidence are still required. Vault remains disabled.

## 1. User-facing recovery choices

Use ordinary language rather than asking users to understand Shamir, threshold, k, or n.

Screen heading: **「需要幾份備份才能恢復 Vault？」**

Supported preset choices:
- **「3 份備份中，至少需要 2 份」** — helper:「只要找回同一組備份中的任意 2 份，就能恢復；只有 1 份不能恢復。」
- **「5 份備份中，至少需要 3 份」** — helper:「只要找回同一組備份中的任意 3 份，就能恢復；少於 3 份不能恢復。」
- **「自訂備份數量」** — show two plain-language values:「總共建立幾份備份？」 and 「至少找回幾份才能恢復？」. Validate 2 <= required <= total <= 255 before creating anything.

Confirmation must restate the exact choice in plain language, e.g.「你將建立 5 份備份；日後必須找回同一組中的至少 3 份，才能恢復這個 Vault。」Explain the consequence: losing more than total - required shares makes recovery impossible. Never imply that one share, an ordinary wallet recovery phrase, the payment password, or a device account can recover the Vault.

Do not silently change a selected profile during restore. The original share descriptors determine the original required count; restore must require that exact original threshold and same share-set. A restore screen may explain the required number but must not offer a lower threshold.

## 2. Three-segment payment password is separate from K-of-N

The three fields are three parts of one outgoing-payment confirmation password. They are not three Shamir shares and do not mean 3-of-N. The password:
- is used only to approve the exact pending outgoing transaction;
- is concatenated in displayed order and must contain at least 8 characters in total;
- is verified in native UI/native code and never crosses the JS bridge;
- is bound to the exact canonical transaction digest, chain, network, account and short expiry;
- is invalidated on transaction mutation, timeout, cancellation, app background, success or failure;
- never creates, unlocks, restores or recovers a Vault and never changes the original K-of-N threshold.

The UI must say:「三段密碼只用來確認這一筆付款，不是 Vault 備份，也不能用來恢復 Vault。」

## 3. Android Kotlin and iOS Swift implementation gates

Implement the same native security boundary on both platforms. No JavaScript cryptographic fallback is permitted.

- Root generation, NXMS share creation/restore, HKDF, BIP-32/secp256k1, SLIP-0010/Ed25519, address derivation and signing remain in native memory.
- Use reviewed, pinned cryptographic libraries and document exact versions, source provenance, platform integration and independent audit scope. Do not hand-roll curve, signing, or Shamir primitives.
- Native module registration must be explicit. Missing module, unsupported algorithm, invalid payload, or failed secure UI must fail closed.
- Do not expose root, share bytes, phrases except the single active share-display step, chain seeds, private keys, or intermediate derivation material to JavaScript.
- Native transaction review must parse and canonicalize each chain's unsigned transaction/PSBT before computing the digest. A changed destination, amount, fee, nonce, memo, network, account, token contract, calldata or other material field requires a new review and password.
- Native password verification needs a reviewed password KDF, per-install random salt, calibrated cost, constant-time comparison, bounded attempts/backoff and secure clearing. Password material and authorization state never cross the bridge.

## 4. Frozen five-chain vector set

Before native implementation is accepted, publish deterministic test fixtures with:
- synthetic 32-byte root input and exact HKDF salt/info bytes;
- chain, network, account index, derivation path and derivation-profile version;
- expected derived public key and address;
- unsigned transaction fixture, canonical byte representation and expected digest;
- signed artifact fixture and independent signature-verification result.

Required coverage: Ethereum, BNB, TRON, Bitcoin mainnet/testnet, and Solana. Ethereum and BNB must prove distinct domain-separated keys. Android and iOS must produce byte-identical public outputs for every fixture. Never use a real user's Vault root or mnemonic as a test vector.

Vectors must be independently generated or independently checked; do not generate expected values using the same implementation under test.

## 5. Physical-device and zero-egress acceptance

Run both directions on physical devices: Android create -> iOS restore, and iOS create -> Android restore. Include 2-of-3 and 3-of-5, plus each supported custom profile. Verify exact same-set threshold behavior and all five chains' addresses and signatures.

Test negative cases: ordinary BIP-39, wrong share-set, duplicate share index, insufficient shares, altered phrase, wrong descriptor, wrong dictionary version, wrong network, mutated transaction, replayed authorization, expired authorization, cancelled prompt and app backgrounding.

Inspect network requests, backend ingress, app logs, crash reports, analytics, telemetry, clipboard, screenshots/app-switcher previews, Android backup, iCloud/device backup and native crash dumps. Public addresses/descriptors may use the network. A signed transaction may leave the device only after explicit user authorization. Root, shares, private keys, seeds and recovery inputs must never leave the device.

Attach device models/OS versions, commit SHA, build hashes, test outputs and independent reviewer sign-off. Simulator/CI success is not a substitute for physical-device evidence.

## 6. Release rule

Vault stays disabled until:
1. pinned Shamir implementation and coefficient-sampling semantics receive independent cryptographic approval;
2. Kotlin and Swift implementations are complete and reviewed;
3. all deterministic five-chain vectors and local-signing tests pass on both platforms;
4. native three-segment payment authorization passes mutation/replay/expiry/lifecycle tests;
5. zero-egress source-to-sink review and physical cross-platform recovery drills pass;
6. independent security review signs off.

A specification, bridge wrapper, compile check, or mocked native module is not implementation evidence.