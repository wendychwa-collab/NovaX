# NovaX UI Workstream

This directory defines the first UI workstream for NovaX. It is intentionally isolated from Slipcore implementation branches.

## Approved direction

- Visual style: Minimal
- Themes: Light and Dark
- First-stage scope: Vault, five-chain home, and Nova Shield in parallel
- Platforms: Android and iOS first; shared design rules, platform-native interaction behavior

## Documents

- [Design system](DESIGN-SYSTEM.md): tokens, typography, spacing, components, accessibility, theme behavior.
- [Screen flows](SCREEN-FLOWS.md): first-stage screen map, navigation, Vault/Wallet/Shield states and security constraints.

## Implementation boundary

The UI is a presentation and user-intent layer. It must not receive, retain, serialize, log, or transmit SLIP-0039 shares, mnemonic words, the Master Secret, Vault root material, or private keys. Secret operations remain inside the native Rust boundary. UI may receive only non-secret display data and opaque, scoped operation handles.

The UI workstream must not change Slipcore source, its active branch, or its acceptance gates. No production signing, real-asset transfer, or release package is authorized by this design work.

## Status

Design baseline started. Native UI framework and existing app-shell integration points have not yet been verified; implementation must first inspect the repository structure rather than assume Flutter, React Native, Kotlin, or SwiftUI.
