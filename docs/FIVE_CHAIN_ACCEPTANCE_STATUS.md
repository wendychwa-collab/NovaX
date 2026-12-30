# Five-chain acceptance status

Last reviewed: 2026-12-30
Branch: `main`

This file records implementation evidence. A committed change is not a passing test, and a configured address screen is not a completed chain integration.

## Current gate status

| Gate | Current evidence | Status |
|---|---|---|
| Shared WDK orchestration | Five wallet managers registered; common facade now exposes address, native/token balance, fee quote, native/token transfer, transaction lookup/finality and capability-checked transfer history | Implemented baseline; compatibility/build not yet verified |
| Ethereum identity | Sepolia chain ID 11155111 check and negative mock test | Code + test added; CI not executed |
| BNB identity | BNB testnet chain ID 97 check and negative mock test | Code + test added; CI not executed |
| TRON identity | Shasta JSON-RPC `eth_chainId=0x94a9059e` check and negative mock test | Code + test added; CI not executed |
| Bitcoin identity | Testnet genesis hash check through Blockstream REST; WDK Electrum config remains testnet | Code + test added; CI not executed |
| Solana identity | Devnet genesis hash check and negative mock test | Code + test added; CI not executed |
| Five-chain address derivation | Existing local derivation/format test with network checks deliberately bypassed | Local-only test; not live network acceptance |
| Balance/history/fees | No complete five-chain end-to-end evidence recorded | Not accepted |
| Transaction decoding/signing | Signing remains disabled in mobile UI | Not accepted |
| Testnet broadcast/finality | No end-to-end evidence recorded | Not accepted |
| Android build | Latest workflow attempts have no assigned runner and zero steps | Not tested; no APK artifact |
| iOS build | Latest workflow attempts have no assigned runner and zero steps | Not tested; no installable IPA |
| Device security review | Lifecycle safeguards exist; device-level validation remains outstanding | Not accepted |

## Required evidence to close P0

1. CI runner executes clean install, workspace tests, typecheck, web/extension builds.
2. Android native prebuild and release QA APK compile successfully; APK installs and completes wallet create/restore/unlock tests on a real device.
3. iOS simulator build compiles; signed device IPA is separately produced and installed using an authorized Apple signing setup.
4. For each of the five networks, verify identity against live endpoints, derive/import the expected address, query balance and fee, decode a transaction, sign using test-only funds, broadcast, and confirm finality against an independent explorer/provider.
5. Verify wrong-network, malformed RPC, RPC outage, payload mutation, invalid recipient, insufficient funds, fee spikes and duplicate/retry behavior.
6. Keep signing and transfers disabled until the evidence above is complete and independently reviewed.

## Safety gate

No mainnet signing, real assets, production custody or release claims are permitted while any P0 gate is unverified. NovaX Shield remains the next product milestone after the five-chain kernel has passed these gates. Shared Vault follows Shield.
