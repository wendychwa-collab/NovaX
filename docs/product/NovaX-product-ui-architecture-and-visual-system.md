# NovaX product UI architecture and visual system

**Status: product-wide UI specification v1.0 — implementation baseline.** Applies to Android, iOS, responsive Web wallet, and browser extension. It is a product design contract, not a claim that every screen has already been implemented.

## 1. Product character

NovaX should feel like a premium self-custody financial product: calm, precise, secure, and contemporary. Avoid casino/gaming styling, excessive neon, noisy gradients, dense dashboards, and decorative crypto clichés. Security should be communicated through clear hierarchy and predictable actions, not fear-heavy copy.

The existing mobile app is configured for dark mode. Keep dark as the primary product theme while defining a complete light theme for system preference and accessibility.

## 2. Visual foundations

### Color tokens

| Token | Dark theme | Purpose |
|---|---|---|
| `canvas` | `#090D14` | App background |
| `surface-1` | `#111824` | Main cards and navigation |
| `surface-2` | `#182231` | Elevated panels and inputs |
| `surface-3` | `#202D3D` | Hover/pressed/selected surfaces |
| `text-primary` | `#F4F7FB` | Main text |
| `text-secondary` | `#A7B3C3` | Supporting text |
| `text-muted` | `#778598` | Metadata |
| `border-subtle` | `#293648` | Dividers and outlines |
| `brand-primary` | `#75A7FF` | Primary action / links |
| `brand-secondary` | `#70D8C2` | Positive accent, used sparingly |
| `success` | `#43C99A` | Confirmed/success |
| `warning` | `#F1B95B` | Caution / pending |
| `danger` | `#F07178` | Destructive / failed |

Rules:
- Never use color alone to communicate status; pair with text and icon.
- Keep gradients exceptional and limited to brand artwork, not data cards or transaction controls.
- Avoid red/green-only financial indicators; use labels and signs.
- Light theme must preserve contrast and semantic meaning rather than simply invert colors.

### Typography

- Primary family: platform system sans (SF on iOS, Roboto on Android, system UI on Web) for native rendering and predictable localization.
- Numeric values: tabular numerals for balances, fees, rates, and transaction amounts.
- Type scale: 12 metadata, 14 supporting, 16 body, 20 section title, 24 page title, 32 hero balance.
- Use sentence case. Avoid all-caps labels except short technical identifiers such as network tags.
- Chinese copy should be concise and use Traditional/Simplified locale strings rather than hard-coded screen-specific variants.

### Layout and shape

- Base spacing unit: 4 px; common steps 4/8/12/16/24/32.
- Mobile horizontal safe padding: 20 px; compact devices may use 16 px.
- Card radius: 16 px; input/button radius: 12 px; chips: full pill.
- Minimum interactive target: 44×44 pt on iOS and 48×48 dp on Android.
- Use subtle 1 px borders and restrained elevation. Avoid deep shadows on dark surfaces.
- Respect safe areas, keyboard insets, dynamic text size, landscape/tablet, and browser viewport changes.

## 3. Information architecture

Primary navigation:
1. **Home** — total portfolio, selected account, chain balances, recent activity, receive/send shortcuts.
2. **Assets** — all tokens and native assets, per-chain filtering, asset details and history.
3. **Swap** — quote, route, slippage, minimum received, fees, approval and execution status.
4. **Activity** — pending/confirmed/failed transactions, filters, transaction detail and explorer links.
5. **Shield** — risk overview, address/contract checks, transaction simulation and security alerts.
6. **Settings** — accounts, networks, appearance, language, privacy, security, connected apps and support.

Desktop/Web:
- Persistent left navigation rail with expandable labels.
- Main content max width 1200 px, 12-column grid, detail side panel where useful.
- Wallet extension uses a compact popup for quick balance/actions and opens a full-page experience for complex review, Shield analysis and account management.

Mobile:
- Bottom navigation for the five most frequent destinations; Settings accessible from profile/account menu.
- Keep send, receive and scan reachable from Home.
- One primary action per screen; secondary actions should not compete visually.

## 4. Core screen patterns

### Home / portfolio
- Header: account identity, network context, avatar/profile.
- Hero: total balance with visibility toggle and clear fiat currency.
- Action row: Send, Receive, Swap.
- Asset list: token icon, name/ticker, chain badge, balance, fiat value, optional 24h change.
- Activity preview: latest 3–5 items and a clear “View all”.
- Never combine testnet and mainnet balances without a persistent environment label.

### Send flow
1. Select asset and source account.
2. Enter recipient; validate chain/address and show checksum/ENS-like resolution only when verified.
3. Enter amount; show available balance, network fee and estimated total.
4. Shield preflight: destination risk, contract/function, simulation result, approvals, suspicious behavior.
5. Native transaction review: network, from/to, amount, fee, data/program details and warnings.
6. Explicit authorization/signing, then broadcast state.
7. Result with transaction ID and explorer link.

A material change to recipient, amount, fee cap, calldata, chain, account or transaction digest restarts review and authorization.

### Receive flow
- Address and QR are prominent.
- Network is always visible beside the address.
- Copy confirmation is explicit; never silently change network.
- For multi-chain addresses, show each network separately and explain compatibility.

### Vault flow
- Dedicated, clearly separated Vault area with an “Advanced self-custody” explanation.
- K-of-N choices use everyday wording; never make recovery sound like ordinary wallet mnemonic restore.
- Each share gets its own isolated, forward-only page; no multi-share list or export/copy/cloud sync.
- Strong warnings on all three stages; phrase display masked by default and temporary on user action.
- Do not expose Vault entry points while native cryptography, cross-device tests and independent review remain gated.
- Three-segment password is transaction-signature authorization only, never Vault unlock or recovery.

### Shield
- Use a plain-language outcome: “No issue detected”, “Review recommended”, or “Blocked”.
- Explain exactly what was checked, what could not be checked, and why a warning exists.
- Never imply a clean scan guarantees safety.
- Show transaction changes that triggered a new review.
- Do not block ordinary network use globally; classify and prevent actual secret egress at the source.

## 5. Component library

Build reusable tokens and components before duplicating screen-specific styles:

- AppShell, SafeAreaPage, TopBar, BottomNavigation, DesktopSidebar.
- BalanceHero, AssetRow, ChainBadge, NetworkSelector, AccountPicker.
- PrimaryButton, SecondaryButton, DestructiveButton, IconButton, InputField, AmountInput.
- StatusPill, InlineNotice, RiskBanner, EmptyState, Skeleton, ErrorState.
- TransactionSummary, FeeBreakdown, AddressDisplay, QRPanel, ActivityRow.
- BottomSheet, ConfirmationDialog, Toast, LoadingOverlay.
- ShieldVerdict, RiskReasonList, SimulationDiff.
- VaultWarningStage, ShareDescriptorCard, OneSharePhrasePanel (Vault-gated).

Every component must define loading, empty, error, disabled, pressed, focus, and accessibility states where relevant. Avoid bespoke button/card styles on individual screens.

## 6. Interaction and motion

- Default transitions 160–220 ms; use native platform navigation gestures where safe.
- Respect reduced-motion settings. Avoid looping animation for balances or security states.
- Use haptics only for meaningful completion, warning, or destructive confirmation.
- Never use motion to hide a transaction detail or delay access to a cancel action.
- Confirm destructive actions with clear consequences; no confirmation loops for routine navigation.
- Keyboard, paste, autofill and screen-reader behavior must be tested per platform.

## 7. Security and accessibility UX

- Always show the active chain/network in send, receive, swap and signing flows.
- Distinguish mainnet, testnet and devnet persistently.
- Display full address on detail/review screens; allow copy only for public addresses.
- Never expose private keys, Vault root, share mnemonics or derivation material in UI logs, clipboard, analytics or crash diagnostics.
- Transaction review must be generated from the native parser, not trusted UI-provided labels.
- Target WCAG 2.2 AA contrast on Web; support VoiceOver/TalkBack, dynamic type, keyboard navigation and visible focus.
- Provide accessible text alternatives for charts and status indicators.

## 8. Platform delivery rules

- Shared design tokens, content models and business flows across platforms.
- Native controls for secure entry, biometric prompts, transaction review and platform navigation.
- Web uses responsive layouts and keyboard-first interactions; extension uses compact popup + full-page fallback.
- Do not force identical layouts where platform conventions differ; preserve consistent visual language and terminology.
- Build screenshot regression coverage for Home, Assets, Send, Receive, Activity, Shield, Settings and Vault warning stages.

## 9. Definition of done

A screen is complete only when:
- responsive layout and safe-area behavior pass;
- all loading/empty/error/success states exist;
- accessible labels, focus order and contrast pass;
- copy and network labels are consistent;
- transaction values are sourced from trusted state and revalidated at signing;
- Android, iOS, Web and extension visual regression checks pass;
- no secrets enter analytics, logs, clipboard or crash reports.

## 10. First implementation sequence

1. Establish shared tokens and semantic theme.
2. Build AppShell, navigation, typography and base components.
3. Rework Home + Assets + Activity to the new visual baseline.
4. Standardize Send/Receive and transaction review patterns.
5. Apply Shield patterns and consistent risk language.
6. Complete Web responsive and extension compact layouts.
7. Add Vault UI only after the native release gate is passed.
