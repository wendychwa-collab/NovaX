# NovaX Vault architecture — SLIP-0039, NOVA Vault Core and Shield

Status: implementation contract and current release gates. This document does not declare mobile or production readiness.

## 1. Ownership boundaries

- `nova-slip39-core` (`nova_slip39_core`) implements the unchanged SLIP-0039 protocol: 256-bit Master Secret handling, Shamir shares, 33-word share phrases, standard metadata, RS1024, EMS and reconstruction.
- `nova-vault-core` is the NovaX product boundary. It owns Vault instances, approved product profiles, one-group 1-of-1 policy, Vault identity, wallet-scoped collections and five-chain public-address derivation through the shared key-derivation crate.
- `nova-vault-ffi` is the narrow native C ABI used by platform adapters. The `slipcore_ffi_*` symbol prefix remains for ABI compatibility; it does not rename the SLIP-0039 standard.
- Android JNI and iOS Swift bridges are native-only adapters. Share phrases, the recovered Master Secret, child private keys, authorization factors and reusable signing state must not cross into JavaScript or React state.
- NovaX Shield is an independent advisory layer around a transaction orchestrator. It reports severity/reason; it cannot veto, intercept or authorize a transfer. The trusted native Vault signer remains solely responsible for digest, payload, account, chain, network and user-authorization validation.

## 2. New Vault creation and backup note

The fixed product Group threshold is 1-of-1. The Member threshold allowlist is:

| Profile | Shares issued (N) | Shares required (k) |
| --- | ---: | ---: |
| 1-of-1 | 1 | 1 |
| 2-of-2 | 2 | 2 |
| 2-of-3 | 3 | 2 |
| 3-of-3 | 3 | 3 |
| 3-of-5 | 5 | 3 |
| 5-of-5 | 5 | 5 |
| 5-of-8 | 8 | 5 |
| 8-of-8 | 8 | 8 |

Each share is a separate 33-word SLIP-0039 mnemonic. The standard encodes the Member threshold and share metadata, but it does not encode the original issuance total N.

After every individual native share has completed its own backup ceremony, creation presents a separate public backup-instruction page. It includes:
- the complete `k-of-N` label and the number of issued and required shares;
- the public Vault ID and SLIP-0039 backup identifier for association with the correct Vault;
- one public label per share (`Share i of N`);
- the statement that any k distinct shares from the same original share set are required;
- an explicit note that the instruction page is not a mnemonic, key or recovery credential.

The user must export/save the page through the system share sheet and separately confirm that it was saved. Vault creation does not finalize until this confirmation and every individual share acknowledgement have completed. This is supplementary product metadata; it does not alter SLIP-0039 encoding.

## 3. Restore behavior

- Native restore accepts exactly k different original share mnemonics from the same backup set; when more than k are held, choose any k.
- JavaScript receives only a native session handle and public metadata.
- Original N is optional on a new device because SLIP-0039 does not encode it. When the saved note is available, the user may enter N and the UI checks that the pair is on NovaX's allowlist and matches the recovered k.
- When the user supplies the note's public Vault ID, the app verifies it against the native recovered Vault ID before updating the local wallet Vault index.
- When N is not available, keep it unknown; never infer or guess it from k.
- A successful restore must be followed by the configured five-chain address identity comparison before the recovered Vault is accepted by the wallet layer.

## 4. Wallet-scoped Vault registry

The local registry holds public metadata only: a random wallet scope, public Vault ID, SLIP-0039 threshold, original N when known, display metadata and timestamps. It contains no share phrases, Master Secret, private keys or signing authorization. It is not a backup, unlock factor or recovery path, and it is not cloud-synced.

## 5. Shield transaction flow

`public WDK transaction build → exact unsigned payload → best-effort Shield parsing/risk advice → native Vault payload verification and user authorization → native signing → signed-artifact validation → separately authorized broadcast`.

Shield warnings are advisory and zero-wait. Transaction execution is entered before the risk provider is invoked; a missing, delayed, unverified or high-severity assessment, a risk-service timeout, and a warning UI callback that returns false, throws or stalls must not veto or delay an otherwise valid user-authorized request. Late risk results may update the warning presentation after execution has started, but never participate in authorization or broadcast gating. Conversely, Shield cannot relax any independent native signer check or turn an invalid/mutated payload into an acceptable transaction. The required warning presenter receives severity/reason, but its result is not used as authorization or a transfer gate.

## 6. Release gates — current non-negotiable state

- Keep `slipcore_ffi_core_is_available() == 0` and Expo native module `isAvailable=false` until the complete platform engine, native-only share/authorization UI, test vectors, end-to-end tests and independent security review are complete.
- Do not enable production signing or real-asset transfers as part of this migration.
- Rust host tests, reference vectors and bounded fuzz jobs are necessary but do not prove Android/iOS device acceptance or security audit completion.
- Draft PR only. Do not merge until the mobile JNI/Swift/Expo integration and end-to-end acceptance have actually passed.
