#ifndef NOVAX_SLIPCORE_FFI_H
#define NOVAX_SLIPCORE_FFI_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define SLIPCORE_FFI_ABI_VERSION 1u
#define SLIPCORE_PHRASE_BUFFER_MAX 512u

typedef uint64_t slipcore_session_handle;

typedef enum slipcore_status {
  SLIPCORE_STATUS_OK = 0,
  SLIPCORE_STATUS_INVALID_ARGUMENT = 1,
  SLIPCORE_STATUS_SESSION_NOT_FOUND = 2,
  SLIPCORE_STATUS_BUFFER_TOO_SMALL = 3,
  SLIPCORE_STATUS_INTERNAL_ERROR = 4,
  SLIPCORE_STATUS_CANCELLED = 5,
  SLIPCORE_STATUS_APP_INACTIVE = 6,
  SLIPCORE_STATUS_NOT_IMPLEMENTED = 127
} slipcore_status;

uint32_t slipcore_ffi_abi_version(void);
/* Deliberately remains false until the complete Vault/platform acceptance gate passes. */
uint8_t slipcore_ffi_core_is_available(void);

slipcore_status slipcore_ffi_create_vault(
    uint8_t threshold, uint8_t total_shares, uint8_t iteration_exponent,
    slipcore_session_handle *out_session);

/* Input contains original 33-word SLIP-0039 phrases, one phrase per line. */
slipcore_status slipcore_ffi_restore_vault(
    const uint8_t *phrase_records, size_t phrase_records_len,
    slipcore_session_handle *out_session);

slipcore_status slipcore_ffi_share_count(
    slipcore_session_handle session, uint8_t *out_count);

/* Share index is zero-based. Only one phrase may be requested per call.
 * The output buffer belongs to the trusted native UI, never JavaScript. */
slipcore_status slipcore_ffi_copy_share_phrase(
    slipcore_session_handle session, uint8_t share_index,
    uint8_t *out_phrase, size_t *inout_phrase_len);

/* Returns the stable public 16-byte Vault identifier; not a recovery credential. */
slipcore_status slipcore_ffi_vault_id(
    slipcore_session_handle session, uint8_t *out_vault_id,
    size_t *inout_vault_id_len);

/* Reads the standard SLIP-0039 Member threshold embedded in the active Vault. */
slipcore_status slipcore_ffi_vault_member_threshold(
    slipcore_session_handle session, uint8_t *out_member_threshold);
/* Creation-time N is marked unknown after standard share-only recovery. */
slipcore_status slipcore_ffi_vault_issued_total_shares(
    slipcore_session_handle session, uint8_t *out_total_shares,
    uint8_t *out_is_known);

/* Standard public 15-bit SLIP-0039 backup-set identifier. */
slipcore_status slipcore_ffi_vault_backup_identifier(
    slipcore_session_handle session, uint16_t *out_identifier);

/* Chain selectors: 1=Ethereum, 2=BNB, 3=TRON, 4=Bitcoin, 5=Solana. */
/* Network selectors: 1=Sepolia, 2=BNB testnet, 3=Shasta, 4=BTC testnet, 5=Devnet. */
/* Only the public address is returned; root/private-key bytes never cross this ABI. */
slipcore_status slipcore_ffi_derive_address(
    slipcore_session_handle session, uint32_t chain, uint32_t network,
    uint32_t account_index, uint8_t *out_address, size_t *inout_address_len);

slipcore_status slipcore_ffi_acknowledge_share_backup(
    slipcore_session_handle session, uint8_t share_index);

slipcore_status slipcore_ffi_session_lock(slipcore_session_handle session);
slipcore_status slipcore_ffi_sessions_lock_all(void);
/* App lifecycle hooks invalidate in-flight create/restore as well as sessions. */
slipcore_status slipcore_ffi_app_will_resign_active(void);
slipcore_status slipcore_ffi_app_did_become_active(void);
slipcore_status slipcore_ffi_session_dispose(slipcore_session_handle session);

#ifdef __cplusplus
}
#endif
#endif
