# NovaX Mobile (Android + iOS)

This Expo / React Native client uses the official WDK React Native Core worklet architecture.

## Scope in this milestone

- Android and iOS app targets with distinct package/bundle identifiers.
- WDK worklet configuration for Ethereum Sepolia, BNB Chain Testnet, TRON Shasta, Bitcoin Testnet and Solana Devnet.
- Native WDK encrypted wallet lifecycle, device biometric gate, recovery phrase generation/import and five-network address screen.
- App background auto-lock and a shared Shield-gated send hook. UI signing and transfers remain disabled until all five chain address/transaction decoder tests and device security tests pass.

## Build

From this directory, with Node.js 22+ and npm 11+:

```sh
npm install
npx expo prebuild
npx expo run:android
npx expo run:ios
```

Cloud build profiles are in `eas.json`:

- `development`: development client, internal APK, and iOS device build.
- `preview`: internal Android APK and iOS device build.
- `production`: Android AAB and iOS IPA submission candidates.

EAS requires a configured Expo account. Physical iOS distribution additionally requires Apple signing credentials and an eligible Apple Developer account. Do not commit signing keys, service account JSON, provisioning profiles, API secrets, or wallet material.

## Security notes

- The app delegates encrypted seed persistence to WDK React Native Core's native secure-storage path; the app adds a biometric authentication gate because WDK Core does not enforce biometrics itself.
- The app locks when moved to the background. WDK's lock operation is best-effort lifecycle cleanup; it is not proof that every transient key copy has been physically erased.
- NovaX Shield blocks unknown, unparsed and unsupported intents, and requires explicit confirmation for supported simple transfers. Approvals and arbitrary contract calls remain blocked.
- Do not use real funds. Testnet-only configuration is intentional.
- Public RPC endpoints are for development and may be rate-limited; production must use reviewed, reliable providers.
- The upstream WDK React Native starter is alpha and upstream wallet modules are beta. Audit and device testing remain required before production.
