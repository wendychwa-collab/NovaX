# NovaX UI implementation and validation notes

## Approved visual direction
- Visual language: Minimal.
- Appearance: Light and Dark, with System following the device preference.
- Delivery scope: Vault, five-chain Home, Nova Shield, and Settings in the first UI stage.
- Product surface: Vault-only. Do not expose ordinary BIP-39 wallet creation or import.

## Vault Share review interaction
The current mobile screen includes a UI-only state-machine exercise:
- Only one Share page is represented at a time.
- Content starts masked and requires an explicit reveal action.
- A share cannot be confirmed before reveal.
- Confirming advances to exactly one next page and masks it.
- Manual mask, route focus loss, app background, 30-second idle timeout, and screen unmount return the current page to masked state.
- The current implementation intentionally contains no real Share payload or mnemonic words. The reveal state displays a clear test-only notice, not fabricated secret content.
- The confirmation action is explicitly labelled as a simulation. It is not proof of backup and must not be used to initialize a Vault.

Native Slipcore integration remains a release gate. Real share display, positional word challenge, secure-window/screenshot protection, native memory handling, and offline boundary validation are not implemented by this UI preview.

## Five-chain Home
The dashboard lists Ethereum/Sepolia, BNB Smart Chain/BSC Testnet, TRON/Shasta, Bitcoin Testnet, and Solana/Devnet. Selecting a network updates the selected-network detail. It does not claim that balances or RPC checks have completed.

## Nova Shield
The screen offers a local sample policy review across all five chain identifiers. It is explicitly not a live contract scan. All sample outcomes remain advisory (blocking: false); Shield must not cancel, intercept, rewrite, or suppress the user's transfer intent.

## CI / release gates
- Run npm test (including mobile share-flow and dashboard/Shield model tests).
- Run mobile TypeScript typecheck and all-workspace typecheck.
- Build WDK worklet bundle, web wallet, and browser extension.
- Android/iOS builds, installation, accessibility, focus-loss, screenshot prevention, and device-level secure-memory tests remain separate gates.
- No production signing, real-asset transfers, or mobile release packages are enabled by this UI work.
- This branch must remain isolated from all Slipcore source and acceptance branches.
