# NovaX Vault Universal Recovery and Isolation Policy

Status: mandatory design policy; implementation and security validation pending. Shared Vault MUST remain disabled.

## Universal scope

This policy applies to every NovaX Vault wallet and every threshold profile, present or future: any valid k-of-n configuration.

## Sole recovery authority

1. A Vault may be recovered only from the original NovaX Vault share mnemonic phrases generated for that same Vault.
2. Recovery requires at least the original configured k distinct shares out of n. The threshold may never be reduced.
3. Shares must pass NXMS decoding, integrity checks, same-Vault/set checks, unique-index checks, and WDK Shamir reconstruction.
4. No ordinary BIP-39 phrase, HMAC-key capsule, separate recovery password, cloud key backup, device-local key, address manifest, or other credential may substitute for or bypass the original shares.
5. HMAC or other integrity metadata may be used only if it does not create an alternate recovery dependency. The design must not make a separately backed-up HMAC key mandatory for recovery.
6. Derived public-address differences are diagnostic information only. They must not independently reject a valid reconstruction of the original Vault secret. Record and display differences without silently changing the recovered secret.

## Explicitly prohibited: ordinary BIP-39 recovery of a Vault

The normal wallet BIP-39 import/recovery flow is prohibited from restoring, unlocking, recreating, attaching, enumerating, or granting signing authority to any Vault. This prohibition applies to UI, API, backend, WDK integration, persistence, and future recovery flows.

The ordinary wallet recovery path must not auto-discover or auto-mount Vault state. Vault recovery must have its own explicit entry point and accept only the original Vault k-of-n share phrases.

### Required architectural separation

The current prototype reconstructs a standard BIP-39 mnemonic from Shamir shares and passes it into the ordinary wallet restore path. That is not sufficient isolation: the same BIP-39 secret is deterministically usable by the normal wallet import flow. Before implementation can satisfy this policy, Vault must use an independently generated Vault root secret and a Vault-specific key-derivation/runtime boundary. The original Vault shares must reconstruct that Vault root secret; the normal wallet BIP-39 flow must never receive it or share the same root secret. Do not claim this isolation is implemented until the derivation and import paths are proven separate.

## Secret export lock after backup

After all original shares have been displayed and individually confirmed, and the Vault backup is marked complete:

- Permanently disable export or redisplay of the Vault root secret, wallet seed/mnemonic, private keys, master keys, derived keys, and equivalent secret material.
- Do not expose export through UI, API, debug tooling, logs, clipboard helpers, support/admin screens, or alternate wallet modules.
- Signing must remain inside the protected Vault/WDK runtime boundary.
- The original share phrases remain the sole user-held recovery material. Do not add a sixth recovery credential or alternate key export.

The initial share backup ceremony remains sequential: one share per isolated page, masked by default, short reveal, forward-only, and individually confirmed.

## Required verification matrix

For every supported k-of-n profile:
- Every valid k-share subset reconstructs the same original Vault root secret.
- k-1 shares fail; duplicate indices fail; mixed Vault sets fail; wrong order, corrupted words, unknown words, wrong metadata and invalid checksum fail.
- Ordinary BIP-39 import cannot discover, restore, unlock, recreate, attach, or sign for any Vault.
- Vault recovery cannot call the ordinary wallet BIP-39 import path.
- After backup completion, all secret-export attempts fail at UI, API, runtime and storage boundaries.
- Public address mismatches are reported but do not invalidate otherwise valid original-share reconstruction.
- No HMAC capsule, separate password, cloud backup, or local device key can replace original shares.
- Physical iOS and Android Keychain/Keystore tests and independent security review pass.

## Release gate

Shared Vault stays disabled until the separate Vault root-secret architecture, universal k-of-n recovery, BIP-39 isolation, permanent export lock, dictionary review, and all platform QA are complete. A passing typecheck or unit test alone is not commercial/security approval.
