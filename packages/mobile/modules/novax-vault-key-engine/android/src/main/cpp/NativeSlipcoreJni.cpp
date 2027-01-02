#include <jni.h>
#include <array>
#include <cstdint>
#include <cstdio>
#include <vector>

#include "slipcore_ffi.h"

namespace {
void wipe_bytes(uint8_t* bytes, size_t length) {
  volatile uint8_t* cursor = bytes;
  for (size_t i = 0; i < length; ++i) {
    cursor[i] = 0;
  }
}

void throw_status(JNIEnv* env, slipcore_status status) {
  if (status == SLIPCORE_STATUS_OK) {
    return;
  }
  char message[96];
  std::snprintf(message, sizeof(message), "Slipcore native status: %d",
                static_cast<int>(status));
  jclass error_class = env->FindClass("java/lang/IllegalStateException");
  if (error_class != nullptr) {
    env->ThrowNew(error_class, message);
  }
}
}  // namespace

extern "C" JNIEXPORT jint JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_abiVersion(
    JNIEnv*, jclass) {
  return static_cast<jint>(slipcore_ffi_abi_version());
}

extern "C" JNIEXPORT jboolean JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_isAvailable(
    JNIEnv*, jclass) {
  return slipcore_ffi_core_is_available() == 1 ? JNI_TRUE : JNI_FALSE;
}

extern "C" JNIEXPORT jstring JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_vaultId(
    JNIEnv* env, jclass, jlong session) {
  if (session <= 0) {
    throw_status(env, SLIPCORE_STATUS_INVALID_ARGUMENT);
    return nullptr;
  }
  std::array<uint8_t, 16> identifier{};
  size_t length = identifier.size();
  const auto status = slipcore_ffi_vault_id(
      static_cast<slipcore_session_handle>(session), identifier.data(), &length);
  if (status != SLIPCORE_STATUS_OK || length != identifier.size()) {
    wipe_bytes(identifier.data(), identifier.size());
    throw_status(env, status == SLIPCORE_STATUS_OK ? SLIPCORE_STATUS_INTERNAL_ERROR : status);
    return nullptr;
  }
  static constexpr char HEX[] = "0123456789abcdef";
  std::array<char, 33> hex{};
  for (size_t i = 0; i < identifier.size(); ++i) {
    hex[i * 2] = HEX[identifier[i] >> 4];
    hex[i * 2 + 1] = HEX[identifier[i] & 0x0f];
  }
  wipe_bytes(identifier.data(), identifier.size());
  return env->NewStringUTF(hex.data());
}

extern "C" JNIEXPORT jint JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_vaultMemberThreshold(
    JNIEnv* env, jclass, jlong session) {
  if (session <= 0) {
    throw_status(env, SLIPCORE_STATUS_INVALID_ARGUMENT);
    return 0;
  }
  uint8_t threshold = 0;
  const auto status = slipcore_ffi_vault_member_threshold(
      static_cast<slipcore_session_handle>(session), &threshold);
  if (status != SLIPCORE_STATUS_OK) {
    throw_status(env, status);
    return 0;
  }
  return static_cast<jint>(threshold);
}

extern "C" JNIEXPORT jint JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_vaultIssuedTotalShares(
    JNIEnv* env, jclass, jlong session) {
  if (session <= 0) {
    throw_status(env, SLIPCORE_STATUS_INVALID_ARGUMENT);
    return 0;
  }
  uint8_t total_shares = 0;
  uint8_t is_known = 0;
  const auto status = slipcore_ffi_vault_issued_total_shares(
      static_cast<slipcore_session_handle>(session), &total_shares, &is_known);
  if (status != SLIPCORE_STATUS_OK) {
    throw_status(env, status);
    return 0;
  }
  if (is_known > 1 || (is_known == 1 && (total_shares < 1 || total_shares > 8)) ||
      (is_known == 0 && total_shares != 0)) {
    throw_status(env, SLIPCORE_STATUS_INTERNAL_ERROR);
    return 0;
  }
  return is_known == 1 ? static_cast<jint>(total_shares) : 0;
}

extern "C" JNIEXPORT jint JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_vaultBackupIdentifier(
    JNIEnv* env, jclass, jlong session) {
  if (session <= 0) {
    throw_status(env, SLIPCORE_STATUS_INVALID_ARGUMENT);
    return 0;
  }
  uint16_t identifier = 0;
  const auto status = slipcore_ffi_vault_backup_identifier(
      static_cast<slipcore_session_handle>(session), &identifier);
  if (status != SLIPCORE_STATUS_OK) {
    throw_status(env, status);
    return 0;
  }
  if (identifier >= 32768) {
    throw_status(env, SLIPCORE_STATUS_INTERNAL_ERROR);
    return 0;
  }
  return static_cast<jint>(identifier);
}
extern "C" JNIEXPORT jlong JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_createVaultNative(
    JNIEnv* env, jclass, jint threshold, jint total_shares,
    jint iteration_exponent) {
  if (threshold < 0 || threshold > 255 || total_shares < 0 ||
      total_shares > 255 || iteration_exponent < 0 ||
      iteration_exponent > 15) {
    throw_status(env, SLIPCORE_STATUS_INVALID_ARGUMENT);
    return 0;
  }
  slipcore_session_handle session = 0;
  const auto status = slipcore_ffi_create_vault(
      static_cast<uint8_t>(threshold), static_cast<uint8_t>(total_shares),
      static_cast<uint8_t>(iteration_exponent), &session);
  throw_status(env, status);
  return status == SLIPCORE_STATUS_OK ? static_cast<jlong>(session) : 0;
}

extern "C" JNIEXPORT jlong JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_restoreVaultNative(
    JNIEnv* env, jclass, jbyteArray phrase_records) {
  if (phrase_records == nullptr) {
    throw_status(env, SLIPCORE_STATUS_INVALID_ARGUMENT);
    return 0;
  }
  const jsize length = env->GetArrayLength(phrase_records);
  if (length <= 0 || length > 8192) {
    throw_status(env, SLIPCORE_STATUS_INVALID_ARGUMENT);
    return 0;
  }
  std::vector<uint8_t> input(static_cast<size_t>(length), 0);
  env->GetByteArrayRegion(phrase_records, 0, length,
                          reinterpret_cast<jbyte*>(input.data()));
  if (env->ExceptionCheck()) {
    wipe_bytes(input.data(), input.size());
    return 0;
  }
  slipcore_session_handle session = 0;
  const auto status = slipcore_ffi_restore_vault(
      input.data(), input.size(), &session);
  wipe_bytes(input.data(), input.size());
  throw_status(env, status);
  return status == SLIPCORE_STATUS_OK ? static_cast<jlong>(session) : 0;
}

extern "C" JNIEXPORT jint JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_shareCount(
    JNIEnv* env, jclass, jlong session) {
  uint8_t count = 0;
  const auto status = slipcore_ffi_share_count(
      static_cast<slipcore_session_handle>(session), &count);
  throw_status(env, status);
  return status == SLIPCORE_STATUS_OK ? static_cast<jint>(count) : 0;
}

extern "C" JNIEXPORT jbyteArray JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_copySharePhraseNative(
    JNIEnv* env, jclass, jlong session, jint share_index) {
  if (share_index < 0 || share_index > 255) {
    throw_status(env, SLIPCORE_STATUS_INVALID_ARGUMENT);
    return nullptr;
  }
  std::array<uint8_t, SLIPCORE_PHRASE_BUFFER_MAX> phrase{};
  size_t length = phrase.size();
  const auto status = slipcore_ffi_copy_share_phrase(
      static_cast<slipcore_session_handle>(session),
      static_cast<uint8_t>(share_index), phrase.data(), &length);
  if (status != SLIPCORE_STATUS_OK) {
    wipe_bytes(phrase.data(), phrase.size());
    throw_status(env, status);
    return nullptr;
  }
  jbyteArray result = env->NewByteArray(static_cast<jsize>(length));
  if (result != nullptr) {
    env->SetByteArrayRegion(result, 0, static_cast<jsize>(length),
                            reinterpret_cast<const jbyte*>(phrase.data()));
  }
  wipe_bytes(phrase.data(), phrase.size());
  return result;
}

extern "C" JNIEXPORT jstring JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_deriveAddress(
    JNIEnv* env, jclass, jlong session, jint chain, jint network,
    jint account_index) {
  if (session <= 0 || chain < 1 || chain > 5 || network < 1 || network > 5 ||
      account_index < 0) {
    throw_status(env, SLIPCORE_STATUS_INVALID_ARGUMENT);
    return nullptr;
  }
  std::array<uint8_t, 129> address{};
  size_t length = address.size() - 1;
  const auto status = slipcore_ffi_derive_address(
      static_cast<slipcore_session_handle>(session),
      static_cast<uint32_t>(chain), static_cast<uint32_t>(network),
      static_cast<uint32_t>(account_index), address.data(), &length);
  if (status != SLIPCORE_STATUS_OK || length >= address.size()) {
    wipe_bytes(address.data(), address.size());
    throw_status(env, status == SLIPCORE_STATUS_OK ? SLIPCORE_STATUS_INTERNAL_ERROR : status);
    return nullptr;
  }
  address[length] = 0;
  jstring result = env->NewStringUTF(reinterpret_cast<const char*>(address.data()));
  wipe_bytes(address.data(), address.size());
  return result;
}

extern "C" JNIEXPORT void JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_acknowledgeShareBackupNative(
    JNIEnv* env, jclass, jlong session, jint share_index) {
  if (share_index < 0 || share_index > 255) {
    throw_status(env, SLIPCORE_STATUS_INVALID_ARGUMENT);
    return;
  }
  throw_status(env, slipcore_ffi_acknowledge_share_backup(
      static_cast<slipcore_session_handle>(session),
      static_cast<uint8_t>(share_index)));
}

extern "C" JNIEXPORT void JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_lockSessionNative(
    JNIEnv* env, jclass, jlong session) {
  throw_status(env, slipcore_ffi_session_lock(
      static_cast<slipcore_session_handle>(session)));
}

extern "C" JNIEXPORT void JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_lockAllSessionsNative(
    JNIEnv* env, jclass) {
  throw_status(env, slipcore_ffi_sessions_lock_all());
}

extern "C" JNIEXPORT void JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_appWillResignActiveNative(
    JNIEnv* env, jclass) {
  throw_status(env, slipcore_ffi_app_will_resign_active());
}

extern "C" JNIEXPORT void JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_appDidBecomeActiveNative(
    JNIEnv* env, jclass) {
  throw_status(env, slipcore_ffi_app_did_become_active());
}

extern "C" JNIEXPORT void JNICALL
Java_expo_modules_novaxvaultkeyengine_SlipcoreNativeBridge_disposeSessionNative(
    JNIEnv* env, jclass, jlong session) {
  throw_status(env, slipcore_ffi_session_dispose(
      static_cast<slipcore_session_handle>(session)));
}
