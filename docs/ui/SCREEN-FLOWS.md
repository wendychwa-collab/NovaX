# NovaX First-Stage Screen Flows

This screen map is implemented as an initial Expo Router / React Native scaffold in `packages/mobile/app/`. All three product areas share the Minimal Light/Dark design system.

## 1. Navigation map

- **Home**: five-chain network status, Vault status, signing readiness.
- **Vault**: recovery-profile reference, backup safety rules, creation/recovery unavailable states.
- **Nova Shield**: advisory status, scan categories, explicit advisory-only guarantee.
- **Settings**: System / Light / Dark appearance selector and privacy notes.

The current implementation is intentionally a shell. It does not claim that balances, scans, Vault creation, or recovery are connected.

## 2. Home screen

- Five separate network cards: Ethereum Sepolia, BNB Smart Chain Testnet, TRON Shasta, Bitcoin Testnet, and Solana Devnet.
- No placeholder balances or fabricated transaction history.
- Vault is clearly marked not initialized until native Slipcore integration is accepted.
- Signing is visibly disabled pending five-chain transaction, authorization, signer, and device gates.
- ETH and BNB remain separate network identities even when their EVM address derivation matches.
- The active Home route no longer exposes the legacy BIP-39 create/import controls.

## 3. Vault

1. Explain Vault recovery and threshold shares.
2. Show only six approved profiles: 2/3, 3/3, 3/5, 5/5, 5/8, 8/8. Non-Pro creation: 2/3 and 3/3. Pro required to create the other four. Subscription expiry must not disable recovery of an existing Vault.
3. Clearly explain minimum shares versus total shares.
4. Require the complete warning sequence before share generation; no skip or swipe dismissal.
5. Present exactly one share on its own page, masked by default and revealed only through explicit user action.
6. Re-mask on navigation away, app background, focus loss, and idle timeout.
7. Require independent backup confirmation for each share.
8. No copy, download, screenshot, share sheet, cloud, Bluetooth/BLE, NFC, UWB, Wi-Fi Direct, messaging, or network transfer.

Current UI state: profile rules and security guidance are displayed, but Vault creation/recovery controls are disabled. Share display is not implemented and must not be mocked.

## 4. Vault recovery

- Original SLIP-0039 shares and the selected threshold are the only new-format recovery authority.
- Local manual entry only; no wireless or network transfer of shares.
- Reject mixed-format, duplicate, inconsistent, insufficient, or invalid shares. No silent NXMS V2 decoder fallback.
- Master Secret and derived key material stay inside native Rust; UI receives only an opaque scoped result/status.
- Show the seven-day share-vault lock and approved re-authentication flow.
- Compare recovered addresses on Ethereum, BNB, TRON, Bitcoin, and Solana before any legacy backup retirement.
- Current UI does not yet implement these native operations.

## 5. Nova Shield

- Shield is advisory, never a transaction gatekeeper.
- Explain token impersonation, approvals/allowances, contract permissions, mint/control risks, signature/QR intent, and broadcast evidence.
- Distinguish not checked, checking, no finding detected, and risk detected. No scan is currently claimed.
- Never silently rewrite, intercept, cancel, or block the user's transfer intent.
- The user explicitly decides whether to proceed.
- Any change to reviewed transaction details invalidates the prior review and credential.

Current UI state: scanner integration is explicitly marked pending; no transaction has been scanned.

## 6. Credential and confirmation flow

- Exactly three-segment or five-segment credential modes.
- 5/8 share profile uses five-segment credential. Other profiles require an explicit versioned Vault security profile.
- Credential is required immediately before every external payment, external authorization, or asset-affecting protected action.
- One successful credential authorizes one operation on one chain only; no batch, multi-chain, future, or replay authorization.
- Show all operation details before credential entry.
- UI never receives credential-derived secrets, Master Secret, or private keys.
- Credential entry and native authorization are not yet implemented in this scaffold.

## 7. First-stage acceptance checklist

- [ ] Both Light and Dark themes cover every screen and state.
- [ ] Android and iOS navigation and accessibility behavior reviewed.
- [ ] All five chains remain visibly distinct in all views.
- [x] Active Home route no longer offers normal BIP-39 create/import.
- [ ] No Passphrase UI exists for the fixed empty-Passphrase profile.
- [ ] One-share-per-screen and independent backup confirmation enforced.
- [ ] Re-mask lifecycle behavior tested.
- [x] No secret-bearing clipboard, screenshot, share sheet, cloud, wireless, or network transfer controls added.
- [x] Shield screen states advisory-only behavior and pending scan status.
- [ ] Credential mode and one-operation/one-chain authorization semantics implemented and tested.
- [x] Unavailable backend capabilities are shown as unavailable, not mocked as passed.
- [ ] UI tests and accessibility checks pass on both platforms.
- [ ] Android APK and iOS Simulator builds installed and launched.

## 8. Current status

A first Expo Router / React Native UI scaffold is committed: Home, Vault, Shield, Settings, shared theme provider, and shared UI primitives. The UI is not yet built or installed on Android/iOS, and no UI test or device acceptance is claimed. Next: run mobile typecheck and CI, resolve any issues, then add UI interaction tests and visual verification.
