#ifndef NOVAX_CRYPTO_CORE_H
#define NOVAX_CRYPTO_CORE_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define NOVAX_CRYPTO_CORE_ABI_VERSION 4u

typedef uint64_t nx_session_id;

typedef enum nx_status {
  NX_STATUS_OK = 0,
  NX_STATUS_INVALID_ARGUMENT = 1,
  NX_STATUS_SESSION_NOT_FOUND = 2,
  NX_STATUS_BUFFER_TOO_SMALL = 3,
  NX_STATUS_INTERNAL_ERROR = 4,
  NX_STATUS_NOT_IMPLEMENTED = 127
} nx_status;

/* Native ABI network selectors (not protocol chain IDs). */
#define NX_NETWORK_ETHEREUM_SEPOLIA 1u
#define NX_NETWORK_BNB_TESTNET 2u
#define NX_NETWORK_TRON_SHASTA 3u
#define NX_NETWORK_BITCOIN_TESTNET 4u
#define NX_NETWORK_SOLANA_DEVNET 5u

typedef enum nx_chain {
  NX_CHAIN_ETHEREUM = 1,
  NX_CHAIN_BNB_SMART_CHAIN = 2,
  NX_CHAIN_TRON = 3,
  NX_CHAIN_BITCOIN = 4,
  NX_CHAIN_SOLANA = 5
} nx_chain;

/* Capability remains false until all internal release gates and both native integrations pass. */
uint32_t nx_core_abi_version(void);
uint8_t nx_core_is_available(void);

/*
 * Secret input is permitted only from private Kotlin/Swift native memory.
 * These FFI calls must never be exposed to JavaScript/React Native.
 */
nx_status nx_vault_create_shamir_v2(
  uint8_t threshold, uint8_t total_shares,
  nx_session_id *out_session);

nx_status nx_vault_restore_original_nxms_v2(
  const uint8_t *share_records, size_t share_records_len,
  nx_session_id *out_session);

/* Native-only secret UI APIs. A phrase is exactly 41 words (327 UTF-8 bytes),
 * separated by single spaces. Multiple restore phrases are newline-separated.
 * Never pass phrase buffers through JavaScript/React Native.
 */
nx_status nx_vault_copy_share_frame(
  nx_session_id session, uint8_t coordinate,
  uint8_t *out_frame, size_t *inout_len);

nx_status nx_vault_copy_share_phrase(
  nx_session_id session, uint8_t coordinate,
  uint8_t *out_phrase, size_t *inout_len);

nx_status nx_vault_restore_original_nxms_v2_phrases(
  const uint8_t *dictionary_descriptor, size_t dictionary_descriptor_len,
  const uint8_t *phrase_records, size_t phrase_records_len,
  nx_session_id *out_session);

/* Backup acknowledgement disables further phrase/frame export for that share. */
nx_status nx_vault_acknowledge_share_backup(nx_session_id session, uint8_t coordinate);

/* Lock one or all sessions immediately; recovery then requires original shares. */
nx_status nx_session_lock(nx_session_id session);
nx_status nx_sessions_lock_all(void);

/* Fixed-layout native review record. Decimal fields are NUL-terminated ASCII. */
typedef struct nx_transaction_review {
  uint32_t chain;
  uint64_t network_id;
  uint32_t account_index;
  uint8_t protocol_digest[32];
  uint8_t review_digest[32];
  char sender_address[64];
  uint8_t recipient[20];
  char amount_atomic[80];
  char fee_atomic[80];
} nx_transaction_review;

/* Unsigned EIP-1559 review only: network_id is protocol chain ID
 * (Ethereum Sepolia=11155111, BNB testnet=97). Does not authorize or sign. */
nx_status nx_review_evm_eip1559(
  nx_session_id session, uint32_t chain, uint64_t network_id,
  uint32_t account_index, const uint8_t *payload, size_t payload_len,
  nx_transaction_review *out_review);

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
