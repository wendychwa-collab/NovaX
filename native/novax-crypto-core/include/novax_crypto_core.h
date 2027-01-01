#ifndef NOVAX_CRYPTO_CORE_H
#define NOVAX_CRYPTO_CORE_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define NOVAX_CRYPTO_CORE_ABI_VERSION 1u

typedef uint64_t nx_session_id;

typedef enum nx_status {
  NX_STATUS_OK = 0,
  NX_STATUS_INVALID_ARGUMENT = 1,
  NX_STATUS_SESSION_NOT_FOUND = 2,
  NX_STATUS_NOT_IMPLEMENTED = 127
} nx_status;

typedef enum nx_chain {
  NX_CHAIN_ETHEREUM = 1,
  NX_CHAIN_BNB_SMART_CHAIN = 2,
  NX_CHAIN_TRON = 3,
  NX_CHAIN_BITCOIN = 4,
  NX_CHAIN_SOLANA = 5
} nx_chain;

typedef enum nx_root_domain {
  NX_ROOT_DOMAIN_WALLET_BIP39 = 1,
  NX_ROOT_DOMAIN_VAULT_NXMS_V2 = 2
} nx_root_domain;

/* Capability remains false until the full audited implementation is linked. */
uint32_t nx_core_abi_version(void);
uint8_t nx_core_is_available(void);

/*
 * Secret input is permitted only from private Kotlin/Swift native memory.
 * These FFI calls must never be exposed to JavaScript/React Native.
 */
nx_status nx_wallet_import_bip39(
  const uint8_t *mnemonic_utf8, size_t mnemonic_len,
  const uint8_t *passphrase_utf8, size_t passphrase_len,
  nx_session_id *out_session);

nx_status nx_vault_create_shamir_v2(
  uint8_t threshold, uint8_t total_shares,
  nx_session_id *out_session);

nx_status nx_vault_restore_original_nxms_v2(
  const uint8_t *share_records, size_t share_records_len,
  nx_session_id *out_session);

/* Public outputs only. Private keys and roots are never returned by this ABI.
 * Chain identifiers are raw uint32_t values and must be validated by Rust.
 */
nx_status nx_derive_address(
  nx_session_id session, uint32_t chain, uint32_t network_id,
  uint32_t account_index, uint8_t *out_address, size_t *inout_address_len);

nx_status nx_sign_authorized_transaction(
  nx_session_id session, uint32_t chain, uint32_t network_id,
  const uint8_t *unsigned_payload, size_t unsigned_payload_len,
  const uint8_t *shield_receipt, size_t shield_receipt_len,
  uint8_t *out_signed_payload, size_t *inout_signed_payload_len);

nx_status nx_session_dispose(nx_session_id session);

#ifdef __cplusplus
}
#endif
#endif
