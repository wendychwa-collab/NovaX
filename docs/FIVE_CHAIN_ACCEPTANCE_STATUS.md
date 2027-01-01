# Five-chain acceptance status

Last reviewed: 2026-12-30
Branch: `main`

This file records implementation evidence. A committed change is not a passing test, and a configured address screen is not a completed chain integration.

## Current gate status

| Gate | Current evidence | Status |
|---|---|---|
| Shared WDK orchestration | Five wallet managers registered; Node facade exposes chain-neutral operations; React Native adapter now implements a shared account contract for address, native balance reads, fee quote, message signing/verification and Shield-gated sends | Adapter code committed; TypeScript/build compatibility not yet verified |
| Ethereum identity | Sepolia chain ID 11155111 check and negative mock test | Code + test added; CI not executed |
| BNB identity | BNB testnet chain ID 97 check and negative mock test | Code + test added; CI not executed |
| TRON identity | Shasta JSON-RPC `eth_chainId=0x94a9059e` check and negative mock test | Code + test added; CI not executed |
| Bitcoin identity | Testnet genesis hash check through Blockstream REST; WDK Electrum config remains testnet | Code + test added; CI not executed |
| Solana identity | Devnet genesis hash check and negative mock test | Code + test added; CI not executed |
| Five-chain address derivation | Existing local derivation/format test with network checks deliberately bypassed | Local-only test; not live network acceptance |
| Native balances | React Native home now renders per-chain native balances after endpoint identity checks; 30-second refresh configured | UI/API code added; live RPC and typecheck not verified |
| Token balances/history/fees | Shared interface and Node facade expose token balance/fee/history capabilities; no full five-chain end-to-end evidence recorded | Not accepted |
| Transaction decoding/signing | Signing remains disabled in mobile UI | Not accepted |
| Testnet broadcast/finality | No end-to-end evidence recorded | Not accepted |
| Android build | Latest workflow attempts for current HEAD remain queued or fail before step 1 with runner_id 0 | Not tested; no APK artifact |
| iOS build | Latest workflow attempts fail before step 1 with runner_id 0; workflow currently targets unsigned simulator build only | Not tested; no installable IPA |
| Device security review | Lifecycle safeguards exist; device-level validation remains outstanding | Not accepted |

## Required evidence to close P0

1. CI runner executes a reproducible clean install (a committed root lockfile is still missing), workspace tests, typecheck, web/extension builds.
2. Android native prebuild and release QA APK compile successfully; APK installs and completes wallet create/restore/unlock tests on a real device.
3. iOS simulator build compiles; signed device IPA is separately produced and installed using an authorized Apple Developer signing setup. Apple team/certificate/provisioning authorization is not yet connected.
4. For each of the five networks, verify identity against live endpoints, derive/import the expected address, query balance and fee, decode a transaction, sign using test-only funds, broadcast, and confirm finality against an independent explorer/provider.
5. Verify wrong-network, malformed RPC, RPC outage, payload mutation, invalid recipient, insufficient funds, fee spikes and duplicate/retry behavior.
6. Keep signing and transfers disabled until the evidence above is complete and independently reviewed.

## Safety gate

No mainnet signing, real assets, production custody or release claims are permitted while any P0 gate is unverified. NovaX Shield remains the next product milestone after the five-chain kernel has passed these gates. Shared Vault follows Shield.
