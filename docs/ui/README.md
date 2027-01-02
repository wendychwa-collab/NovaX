# NovaX UI Workstream

This directory defines the first UI workstream for NovaX. It is intentionally isolated from Slipcore implementation branches.

## Approved direction

- Visual style: Minimal
- Themes: Light and Dark, with System / Light / Dark selection
- First-stage scope: Vault, five-chain home, and Nova Shield in parallel
- Platforms: Android and iOS, using the repository's existing Expo Router / React Native mobile application

## Documents

- [Design system](DESIGN-SYSTEM.md): tokens, typography, spacing, components, accessibility, theme behavior.
- [Screen flows](SCREEN-FLOWS.md): first-stage screen map, navigation, Vault/Wallet/Shield states and security constraints.

## Implementation boundary

The UI is a presentation and user-intent layer. It must not receive, retain, serialize, log, or transmit SLIP-0039 shares, mnemonic words, the Master Secret, Vault root material, or private keys. Secret operations remain inside the native Rust boundary. UI may receive only non-secret display data and opaque, scoped operation handles.

The UI workstream must not change Slipcore source, its active branch, or its acceptance gates. No production signing, real-asset transfer, or release package is authorized by this design work.

## Current implementation

- Shared semantic Light/Dark theme provider and minimal UI primitives added under `packages/mobile/src/ui/`.
- Home route redesigned as a five-chain status dashboard.
- Dedicated Vault, Nova Shield, and Settings routes added.
- Legacy BIP-39 create/import controls removed from the active Home route.
- Vault creation/recovery and transaction signing remain disabled pending native Slipcore and five-chain acceptance.
- Theme choice currently applies in-memory for the running app session; persistent preference storage is a follow-up.
- No APK/IPA build, simulator installation, device test, or visual regression test has yet been recorded.

This is an initial UI scaffold, not a production-ready wallet or a passed security review.
