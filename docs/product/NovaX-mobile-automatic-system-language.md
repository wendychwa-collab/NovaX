# NovaX mobile language behavior

## Automatic first-launch language

Android and iOS use the operating system's current device locale at application startup. The mobile app resolves the locale through the JavaScript internationalization runtime first, then native platform locale settings as a fallback. It does not infer language from IP address, GPS, SIM country, wallet address, or account profile.

Supported language families in this delivery:
- English
- Simplified Chinese
- Traditional Chinese (including Taiwan, Hong Kong and Macau locale variants)
- German
- French
- Spanish
- Japanese

Unknown or unsupported locales fall back to English. Chinese locale variants are resolved as follows: Traditional for Hant, TW, HK and MO; Simplified for other Chinese locales.

## Runtime behavior

- Language is resolved once at application startup and shared through the root React context.
- A fresh install therefore opens in the phone's configured default language without asking the user to select a language first.
- If the user changes the phone's system language while NovaX is already running, fully close and relaunch NovaX to re-resolve the locale.
- The language choice is not written to cloud storage and no user data is sent to a localization service.
- Navigation, mobile feature screens, wallet onboarding and primary security states use the shared translation dictionary. Product names, chain names, addresses, hashes and protocol identifiers remain unchanged where appropriate.

## Implementation boundary

The locale resolver and dictionaries live in `packages/mobile/src/i18n/index.tsx`. The provider is mounted at the Expo Router root in `packages/mobile/app/_layout.tsx`. Feature screens consume the shared `useNovaXTranslation()` hook. Add future user-facing strings to every supported dictionary and retain English as the final fallback.

## Validation still required

The GitHub CI runs triggered by the localization commits must pass. Physical Android and iOS installation checks must verify locale detection on actual devices, including Simplified Chinese, Traditional Chinese, English, German and an unsupported locale fallback. Simulator checks alone do not complete mobile release acceptance.
