# NovaX UI Design System

**Decision:** Minimal visual language; Light and Dark themes; Vault, five-chain home, and Nova Shield designed in parallel.

## 1. Design principles

1. **Clarity over decoration.** Use calm surfaces, restrained borders, clear hierarchy, and purposeful whitespace. No neon gradients, glassmorphism, ornamental crypto imagery, or slot-machine styling.
2. **Security without intimidation.** Explain consequential actions in plain language. Use severity color only when it communicates a real risk.
3. **Consistent behavior.** Light and Dark themes share the same layout, labels, information hierarchy, and interaction rules.
4. **Progressive disclosure.** Show essential balances and status first; place network, fee, and technical details behind an explicit detail view.
5. **Accessible by default.** Respect system text scaling, screen readers, contrast, reduced motion, and platform navigation conventions.

## 2. Theme tokens

The following are semantic design tokens. Concrete platform colors must be checked for WCAG 2.2 AA contrast before implementation.

| Token | Light | Dark | Purpose |
|---|---|---|---|
| background | #F7F8FA | #101216 | App canvas |
| surface | #FFFFFF | #191D23 | Cards and sheets |
| surface-muted | #EEF1F4 | #232832 | Secondary surfaces |
| text-primary | #171A1F | #F4F6F8 | Main text |
| text-secondary | #626B76 | #A8B1BC | Supporting text |
| border | #DDE2E8 | #303844 | Dividers and outlines |
| accent | #2457D6 | #8EABFF | Primary actions and selected state |
| success | #18794E | #55C58A | Verified/success state |
| warning | #986000 | #F0BD58 | Caution |
| danger | #B42318 | #FF7770 | High-risk/destructive state |
| disabled | #AAB2BC | #59616D | Disabled controls |

Do not communicate risk by color alone; always include an icon or explicit text label. Avoid using success/warning/danger colors for ordinary decoration.

## 3. Typography and layout

- Use the platform system sans-serif font; no custom display font in the first stage.
- Establish a compact type scale: 12, 14, 16, 20, 24, 28 pt/sp. Use 16 as default body size.
- Use an 8-unit spacing rhythm with 4-unit half steps.
- Prefer 16-unit horizontal page margins on standard phones; allow platform safe areas and larger accessibility margins.
- Cards use a subtle 1-unit border and 12-unit corner radius; avoid heavy shadows.
- Primary buttons have a minimum 48-unit touch target; icon-only controls must have accessible labels and at least 44×44 pt touch targets.
- Use sentence case. Avoid all-caps labels and dense technical jargon.

## 4. Shared components

- AppHeader: screen title, optional back affordance, optional contextual action.
- PrimaryButton / SecondaryButton: clear verb-first labels and disabled/loading states.
- StatusRow: label, value, optional neutral status.
- ChainSelector: explicit chain name and network label; never infer network from address prefix alone.
- AssetRow: token name, symbol, balance, fiat estimate when available, and chain identity.
- RiskBanner: severity, plain-language reason, affected action, and evidence status.
- SecureEntryField: masked by default, reveal only on explicit user action; no copy/share affordance.
- ConfirmationSheet: complete action details before credential entry.
- EmptyState / ErrorState / LoadingState: actionable and accessible.

## 5. Motion and feedback

- Keep transitions short and functional (approximately 150–220 ms); respect reduced-motion settings.
- No animated backgrounds, pulsing balances, celebratory coin effects, or forced onboarding carousels.
- Every asynchronous action must show progress, success, or a recoverable error. Never display success before native/backend confirmation.

## 6. Light/Dark behavior

- Default to the operating-system appearance, with an in-app System / Light / Dark preference.
- Persist only the appearance preference, not secrets.
- Theme changes must not reset a form, alter a selected chain, or change transaction details.
- Check every state (empty, loading, warning, error, disabled, modal) in both themes.

## 7. Security and privacy UI contract

- No normal BIP39 wallet/recovery screens. NovaX is Vault-only.
- No Passphrase prompt or Passphrase-management UI for the fixed empty-Passphrase SLIP-0039 product profile.
- Never display Master Secret, Vault root, private keys, or derived signing material.
- Mnemonic/share reveal is an exceptional, explicit, temporary action. Mask by default; re-mask on leaving the screen, app background, focus loss, and configured idle timeout.
- Never show multiple shares on one screen. One share per dedicated backup page; require independent backup confirmation for each share.
- Share-vault one-week lock and re-authentication states must be represented explicitly. Do not provide hidden bypasses or fallback recovery paths.
- Do not use clipboard, screenshots, OS share sheet, cloud backup, Bluetooth/BLE, NFC, UWB, Wi-Fi Direct, messaging, or network QR relay for share transfer. The UI must not imply these paths are supported.
- All share generation, validation, recovery, and secret handling are native-local operations. UI receives no mnemonic words except the narrowly scoped, explicitly authorized reveal presentation surface; it must not persist, log, or export them.
- Shield is advisory only. It can warn and explain risk, but it must never silently block, intercept, rewrite, or cancel the user's transfer intent. A separate explicit user confirmation governs whether to proceed.

## 8. Scope exclusions

- No production signer integration in this UI phase.
- No live asset movement or real-asset testing.
- No claims that Shield has scanned a contract unless a real scan result is supplied.
- No placeholder/mock security status presented as a verified result.
- No framework selection until the existing repository app structure is inspected.
