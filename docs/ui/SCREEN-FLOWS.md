# NovaX First-Stage Screen Flows

This is the framework-neutral screen map for Android and iOS. All three product areas are designed in parallel and share the same Minimal Light/Dark design system.

## 1. Navigation map

- **Home**
  - Portfolio overview
  - Chain selector: Ethereum, BNB Smart Chain, TRON, Bitcoin, Solana
  - Asset list and per-chain account details
  - Recent activity (read-only until verified transaction history exists)
- **Vault**
  - Vault status / create or recover entry
  - Threshold profile selection
  - Backup preparation and warnings
  - One-share-at-a-time backup flow
  - Backup confirmation per share
  - Recovery entry and validation
  - Seven-day share-vault lock status and re-authentication
  - Five-chain address comparison after recovery
- **Nova Shield**
  - Advisory overview
  - Transaction/authorization review
  - Risk explanation and evidence
  - User decision / confirmation
  - Broadcast verification status (only when real evidence exists)
- **Settings**
  - Appearance: System / Light / Dark
  - Security and privacy explanations
  - App information

## 2. Home screen

### Overview
- Display total portfolio value only when source data and valuation timestamp are available.
- Show five chain cards/rows with explicit chain names and network identifiers.
- ETH and BNB may share an EVM address, but the UI must keep their chain identity, balances, fees, network IDs, and transaction history separate.
- Never infer that two chains are interchangeable because an address string matches.
- Empty, disconnected, stale-data, and loading states must be visually distinct.

### Chain detail
- Chain/network name and account address.
- Native asset balance and token list.
- Fee estimate with freshness indicator.
- Receive address/QR is a public address only; do not encode or expose secret material.
- Send action remains disabled until transaction review, native authorization, signer and testnet gates are implemented and accepted.

## 3. Vault creation and backup

1. Explain Vault creation and the selected recovery threshold in plain language.
2. Present only the six approved profiles: 2/3, 3/3, 3/5, 5/5, 5/8, 8/8. Non-Pro creation choices are 2/3 and 3/3; Pro is required to create the other four profiles. Existing Vault recovery must remain available regardless of subscription expiry.
3. Clearly state that the first number is the minimum number of shares needed to recover and the second is the total number of shares generated.
4. Show the complete warning sequence before generating shares. No skip, swipe-to-dismiss, or back navigation through the mandatory warning sequence.
5. Show exactly one share on its own dedicated screen. Mask by default. Reveal only after explicit user action.
6. Re-mask on navigation away, app background, focus loss, and idle timeout.
7. Require an independent backup confirmation for each share before proceeding to the next share.
8. After backup is confirmed, disable future mnemonic/key export for that backup flow. Never offer copy, download, screenshot, share sheet, or network transfer.

## 4. Vault recovery

1. Explain that recovery requires the original SLIP-0039 shares and the selected threshold.
2. Accept local manual entry of shares only; do not offer cloud, Bluetooth, NFC, messaging, clipboard, or network relay.
3. Validate share format and metadata locally through the native boundary.
4. Reject mixed-format, duplicate, inconsistent, insufficient, or invalid shares with a clear non-secret error. Do not silently fall back to NXMS V2 decoding.
5. Keep Master Secret and derived key material inside native Rust. The UI receives only an opaque scoped result/status.
6. After recovery, show the seven-day share-vault lock state and require the approved re-authentication flow when the lock expires.
7. Compare recovered addresses on Ethereum, BNB, TRON, Bitcoin, and Solana against the expected address set before any legacy backup retirement decision.

## 5. Nova Shield

- Shield is an advisory review surface, not a transaction gatekeeper.
- Show the action summary before credential entry: chain/network, account, destination/beneficiary, asset/contract, amount/value/allowance, fee limits, nonce or chain-specific replay context, and operation type.
- Display findings with severity, plain-language explanation, affected field, and evidence source/freshness.
- Distinguish "not checked", "checking", "no finding detected", and "risk detected". Never imply that no finding means guaranteed safety.
- Do not rewrite the transaction or silently block the user's intent.
- The user must explicitly confirm their choice. Only then may the native one-time authorization path be invoked when it is implemented and accepted.
- Any change to reviewed transaction details invalidates the prior review and requires a fresh review and credential.

## 6. Credential and confirmation flow

- Support exactly the approved three-segment or five-segment credential modes; no other segment counts.
- 5/8 share profile uses five-segment credential. Other profiles require an explicit versioned Vault security profile to choose three or five segments.
- Credential entry occurs immediately before each external payment, external authorization, or asset-affecting protected action.
- One successful credential authorizes one operation on one selected chain only. No batch, multi-chain, future, or replay authorization.
- Present all operation details before credential entry.
- The UI passes only the user-reviewed operation context and opaque authorization result across the native bridge. It never receives the credential's derived secret, Master Secret, or private key.

## 7. First-stage acceptance checklist

- [ ] Both Light and Dark themes cover every screen and state.
- [ ] Android and iOS navigation and accessibility behavior reviewed.
- [ ] All five chains remain visibly distinct in all views.
- [ ] No normal BIP39 recovery path exists.
- [ ] No Passphrase UI exists for the fixed empty-Passphrase profile.
- [ ] One-share-per-screen and independent backup confirmation enforced.
- [ ] Re-mask lifecycle behavior tested.
- [ ] No secret-bearing clipboard, screenshot, share sheet, cloud, wireless, or network path.
- [ ] Shield remains advisory and does not intercept or block transfer intent.
- [ ] Credential mode and one-operation/one-chain authorization semantics represented accurately.
- [ ] All unavailable/incomplete backend capabilities are shown as unavailable, not mocked as passed.
- [ ] UI tests and accessibility checks pass on both platforms.

## 8. Current status

Design and screen-flow specifications are committed as the first UI workstream deliverable. This does not yet mean a native UI application has been implemented, built, or installed. The next implementation step is repository app-shell discovery and selection of the existing supported UI framework.
