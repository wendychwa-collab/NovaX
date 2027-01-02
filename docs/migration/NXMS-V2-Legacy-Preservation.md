# NXMS V2 Legacy Preservation and Quarantine

Status: **preservation policy — no deletion and no new activation**.

## Required treatment

- Preserve every existing NXMS V2 implementation, wordlist, format description, test, fixture, known-answer vector, and migration-relevant record.
- Do not delete, rewrite, rename in place, or reinterpret V2 material as SLIP-0039.
- Do not create new V2 Vaults or enable V2 as the default/new product recovery path once the SLIP-0039 migration is implemented and approved.
- Keep the V2 recovery implementation isolated and unavailable to the new SLIP-0039 product path. Any temporary build/runtime switch must default OFF and fail closed.
- Do not disable or remove existing recovery capability until the legacy inventory, source preservation, migration design, and rollback procedure have been reviewed.
- A V2 mnemonic/share set must never be accepted by the SLIP-0039 decoder, and an SLIP-0039 mnemonic/share set must never be accepted by the V2 decoder.

## Migration safety

1. Collect the original V2 threshold shares.
2. Recover the V2 secret only through the preserved V2 implementation.
3. Create a new standard SLIP-0039 backup through the new native module.
4. Independently restore the new SLIP-0039 backup on a second device.
5. Compare the resulting five-chain addresses and required account derivation context.
6. Obtain explicit user confirmation that the new backup has been safely stored.
7. Only then may a separate, reviewed process mark the old backup as retired. Never destroy the only usable backup during migration.

## Audit evidence

Maintain a manifest of preserved paths, source commits, wordlist hashes, fixtures, tests, and any V2 runtime entry points. Record exactly which entry points are disabled, by what default-off control, and which legacy recovery route remains available for migration.

## Controlling backup-retention and format-isolation policy

This section is mandatory and controls any earlier wording that could be interpreted as allowing early retirement of NXMS V2.

1. **Preserve NXMS V2 compatibility indefinitely until verified migration.** Keep the V2 format definition, wordlist, implementation, decoder/recovery path, fixtures, test vectors, and migration knowledge intact. Do not delete, overwrite, convert in place, or silently reinterpret any original V2 share. The compatibility path must remain available until a new SLIP-0039 backup has passed the complete migration acceptance sequence below. Any later decision to retire V2 compatibility requires a separate explicit product/security review; the existence of a new backup alone is not sufficient.
2. **No early abandonment of the old backup.** Never ask or instruct a user to discard, destroy, disable, or stop retaining their original V2 shares before all of the following have passed: (a) recovery from the original V2 threshold shares; (b) creation of the new standard SLIP-0039 backup; (c) successful restoration of that new backup on a second device using locally entered original SLIP-0039 shares; (d) exact comparison of the five-chain addresses and required derivation context (ETH, BNB, TRON, BTC, SOL); and (e) explicit user confirmation that the new backup is safely stored. A failed, partial, or unverified step means the V2 backup remains the required fallback.
3. **Strict format and recovery isolation.** NXMS V2 shares may be decoded/recovered only by the preserved V2 implementation. SLIP-0039 shares may be decoded/recovered only by the standard Slipcore implementation. Never mix shares, thresholds, metadata, wordlists, checksums, or recovery outputs across formats. Do not auto-detect by trying one decoder and then silently falling back to the other. Any migration is an explicit, one-way workflow: recover V2 using V2, then create a distinct SLIP-0039 backup using Slipcore.
4. **No destructive migration side effects.** Creating or verifying a SLIP-0039 backup must not mutate or invalidate existing V2 share data. Do not reuse the same storage record, overwrite a V2 backup slot, or silently change the displayed format label. Record the format/version explicitly and reject cross-format input with a safe, non-secret error.
5. **Acceptance evidence.** Maintain separate test suites proving V2 compatibility and SLIP-0039 conformance, plus negative cross-format tests showing V2 phrases are rejected by Slipcore and SLIP-0039 phrases are rejected by the V2 decoder. Record the second-device restore result and five-chain address comparison before marking migration verified.

These rules are approved product requirements. They are not a claim that the migration workflow or mobile cross-device tests have already passed.
