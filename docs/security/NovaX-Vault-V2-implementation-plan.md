# NovaX Vault V2 implementation plan and mandatory security boundary

Status: implementation in progress; Vault remains disabled.

## Frozen security invariants

These rules apply to every Vault profile, without exceptions, regardless of the values of k and n:

1. Restore only with the original Vault's own NXMS V2 share mnemonics, meeting that Vault's original k-of-n threshold.
2. Reject ordinary BIP-39 restore as a way to restore, unlock, recreate, attach, or gain access to any Vault.
3. Reject HMAC capsules, independent passwords, cloud backups, device-local keys, identity manifests, and any other artifact as a substitute for original share mnemonics.
4. Shares must belong to the same original Vault set; reject mixed sets, duplicate indexes, wrong profile metadata, corrupt phrases, and fewer than k shares.
5. After backup completion, never export the Vault root secret, private keys, wallet mnemonics, or any secret capable of reconstructing them.
6. Address mismatch is diagnostic only; it is not a substitute for share verification and must not by itself reject an otherwise valid original-share recovery.
7. No ordinary wallet BIP-39 code path may auto-discover, attach, unlock, or restore a Vault.
8. Keep Vault disabled until implementation, automated adversarial tests, physical Android/iOS recovery drills, and independent security review pass.

## Required architecture change

The current prototype is non-compliant: `splitMnemonicToNxmsShamirShares` accepts a BIP-39 wallet phrase, WDK's BIP-39 Shamir routine splits that phrase, and restore returns that phrase. The current HMAC capsule is also an alternate recovery dependency. Do not ship or enable this path.

V2 implementation must create an independent, cryptographically random Vault root secret that is not a BIP-39 phrase and is never imported by the ordinary wallet restore path. Apply a reviewed, audited k-of-n secret-sharing construction to that root secret; encode each opaque share losslessly as NXMS V2 words. The original Vault shares alone, at the original threshold, reconstruct the Vault root secret. The root secret then feeds isolated per-chain key derivation/signing inside the Vault boundary.

Do not improvise cryptography or claim this is complete until the secret-sharing primitive and derivation design receive code review and independent security review. Preserve the existing 8–30 word constraints and exact byte round-tripping.

## NXMS V2 dictionary versioning

- V2 dictionary ID: `novax-nxms1-en-2048-v2`.
- Freeze its ordered 2,048-entry list and SHA-256 fingerprint.
- Existing V1 backup decoding must remain supported through an explicit versioned decoder using the exact V1 dictionary. Never silently reinterpret V1 words with V2.
- New backups may use V2 only after linguistic review, compatibility tests, and release approval.

## Address handling

Derive and compare BTC, ETH, BNB, TRON, and SOL addresses after root recovery as a diagnostic and integrity signal. Address mismatch must be surfaced clearly, but cannot independently override a valid original-share recovery result. Never use address equality to accept a BIP-39 or alternate-credential recovery.

## Implementation phases

1. **Policy and fail-closed boundary:** universal k-of-n rules, BIP-39 isolation, no alternate credentials, no post-backup secret export.
2. **Cryptographic core:** independent Vault root generation, audited generic k-of-n sharing, NXMS V2 encode/decode, versioned V1 compatibility.
3. **Wallet integration:** isolated Vault derivation/signing for BTC, ETH, BNB, TRON, SOL; no cross-path from ordinary BIP-39 restore.
4. **Mobile:** sequential share-only backup/restore UX, per-share masking, app-background clearing, backup completion lock.
5. **QA:** property/fuzz tests, all threshold subsets, mixed/duplicate/corrupt shares, wrong Vault, insufficient threshold, ordinary BIP-39 negative tests, no-export tests, device-to-device Android/iOS drills.
6. **Release:** independent security review; only then may the Vault release gate be enabled.




## Optional three-segment payment-signing confirmation

See `docs/security/NovaX-Vault-three-segment-password-gate.md`. This password is exclusively for authorizing one explicitly reviewed outgoing payment-signing request in an already active Vault session. It is not a Vault login/unlock credential and must never be used for creation, recovery, root reconstruction, share recovery, migration or cross-device recovery. The three ordered UI segments form one password with a combined minimum length of 8 characters. Authorization must be bound to the specific transaction digest and cleared after use, failure, cancellation, timeout, app background or transaction mutation. This remains design-only pending native implementation and independent review.
