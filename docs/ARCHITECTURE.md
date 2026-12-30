# NovaX architecture — initial integration baseline

## Product scope

NovaX is an independent non-custodial wallet project. It targets Ethereum, BNB Chain, TRON, Bitcoin and Solana across Web, browser extension, Android and iOS. This repository is separate from other products and environments.

## WDK integration

The official Tether WDK core source is pinned as a Git submodule:

- Repository: https://github.com/tetherto/wdk
- Commit: `d173d89020f8c0a46e096f79c89fd7487a9ce816`
- Published core package observed: `@tetherto/wdk@1.0.0-beta.24`

Initial module pins observed from the corresponding official upstream package manifests:

| Chain | Package | Version |
|---|---|---|
| EVM (Ethereum + BNB Chain) | `@tetherto/wdk-wallet-evm` | `1.0.0-beta.29` |
| TRON | `@tetherto/wdk-wallet-tron` | `1.0.0-beta.21` |
| Bitcoin | `@tetherto/wdk-wallet-btc` | `1.0.0-beta.17` |
| Solana | `@tetherto/wdk-wallet-solana` | `1.0.0-beta.24` |

These are initial pinned candidate versions, not a compatibility certification. A clean install, typecheck, unit tests and testnet smoke tests must pass before any module is marked accepted. The upstream core itself explicitly warns that it is beta and must be thoroughly tested before production use.

## Security boundaries

- Recovery phrases and private keys must never be sent to NovaX servers, logs, analytics or crash reports.
- Do not use real recovery phrases or real funds in development or CI.
- Client-specific secure storage must be implemented and reviewed separately for browser, Android and iOS.
- NovaX Shield is an independent pre-signing policy layer. It must fail closed when transaction intent cannot be parsed or risk checks are unavailable.
- A UI warning is not a security boundary: policy enforcement must happen at the signing boundary.
- Network providers and RPC responses are untrusted inputs.
- No mainnet signing or production custody is enabled in this baseline.

## Initial milestones

1. Pin and install upstream WDK core and chain modules.
2. Build wallet orchestration interfaces and testnet-only chain registration.
3. Implement Shield decision types and pre-signing gate.
4. Add known-vector derivation and encrypted-vault tests.
5. Add client adapters and platform-specific key storage.
6. Complete independent security review before production use.
