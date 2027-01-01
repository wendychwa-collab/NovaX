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