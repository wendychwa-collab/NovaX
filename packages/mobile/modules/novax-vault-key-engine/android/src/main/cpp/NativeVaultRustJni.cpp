#include <jni.h>
#include <cstdint>
#include <string>
#include <vector>
#include <algorithm>
#include <array>
#include "novax_crypto_core.h"

namespace {
void secure_wipe(void* data, size_t length) {
  volatile uint8_t* bytes = static_cast<volatile uint8_t*>(data);
  while (length-- > 0) *bytes++ = 0;
}
struct WipeString {
  std::string value;
  ~WipeString() { secure_wipe(value.data(), value.size()); }
};
struct WipeJBytes {
  explicit WipeJBytes(size_t size) : value(size) {}
  std::vector<jbyte> value;
  ~WipeJBytes() { secure_wipe(value.data(), value.size()); }
};
struct WipeJavaByteArrays {
  JNIEnv* env;
  jobjectArray phrases;
  ~WipeJavaByteArrays() {
    if (env == nullptr || phrases == nullptr) return;
    const jsize count = env->GetArrayLength(phrases);
    std::array<jbyte, 327> zeroes{};
    for (jsize i = 0; i < count; ++i) {
      auto item = static_cast<jbyteArray>(env->GetObjectArrayElement(phrases, i));
      if (item == nullptr) continue;
      const jsize length = env->GetArrayLength(item);
      for (jsize offset = 0; offset < length; offset += static_cast<jsize>(zeroes.size())) {
        const jsize chunk = std::min(static_cast<jsize>(zeroes.size()), length - offset);
        env->SetByteArrayRegion(item, offset, chunk, zeroes.data());
        if (env->ExceptionCheck()) break;
      }
      env->DeleteLocalRef(item);
    }
  }
};
}

extern "C" JNIEXPORT jlong JNICALL
Java_expo_modules_novaxvaultkeyengine_NativeVaultRustBridge_createShares(
    JNIEnv*, jobject, jint threshold, jint totalShares) {
  if (threshold < 2 || totalShares < threshold || totalShares > 255) return 0;
  nx_session_id session = 0;
  const auto status = nx_vault_create_shamir_v2(
      static_cast<uint8_t>(threshold), static_cast<uint8_t>(totalShares), &session);
  return status == NX_STATUS_OK ? static_cast<jlong>(session) : 0;
}

extern "C" JNIEXPORT jbyteArray JNICALL
Java_expo_modules_novaxvaultkeyengine_NativeVaultRustBridge_copySharePhrase(
    JNIEnv* env, jobject, jlong session, jint coordinate) {
  if (session == 0 || coordinate < 1 || coordinate > 255) return nullptr;
  std::vector<uint8_t> phrase(327);
  size_t length = phrase.size();
  const auto status = nx_vault_copy_share_phrase(
      static_cast<nx_session_id>(session), static_cast<uint8_t>(coordinate),
      phrase.data(), &length);
  if (status != NX_STATUS_OK || length != phrase.size()) {
    secure_wipe(phrase.data(), phrase.size());
    return nullptr;
  }
  jbyteArray result = env->NewByteArray(static_cast<jsize>(phrase.size()));
  if (result != nullptr) {
    env->SetByteArrayRegion(result, 0, static_cast<jsize>(phrase.size()),
                            reinterpret_cast<const jbyte*>(phrase.data()));
  }
  secure_wipe(phrase.data(), phrase.size());
  return result;
}

extern "C" JNIEXPORT jlong JNICALL
Java_expo_modules_novaxvaultkeyengine_NativeVaultRustBridge_restoreOriginalShares(
    JNIEnv* env, jobject, jstring descriptor, jobjectArray phrases) {
  try {
    if (phrases == nullptr) return 0;
    WipeJavaByteArrays wipeInputs{env, phrases};
    if (descriptor == nullptr) return 0;
    const char* descriptorChars = env->GetStringUTFChars(descriptor, nullptr);
    if (descriptorChars == nullptr) return 0;
    const std::string descriptorBytes(descriptorChars);
    env->ReleaseStringUTFChars(descriptor, descriptorChars);
    const jsize count = env->GetArrayLength(phrases);
    if (count < 2 || count > 255) return 0;
    WipeString records;
    for (jsize i = 0; i < count; ++i) {
      auto item = static_cast<jbyteArray>(env->GetObjectArrayElement(phrases, i));
      if (item == nullptr) return 0;
      const jsize length = env->GetArrayLength(item);
      if (length != 327) {
        env->DeleteLocalRef(item);
        return 0;
      }
      WipeJBytes phraseBytes(static_cast<size_t>(length));
      env->GetByteArrayRegion(item, 0, length, phraseBytes.value.data());
      const bool failed = env->ExceptionCheck();
      env->DeleteLocalRef(item);
      if (failed) return 0;
      if (i != 0) records.value.push_back('\n');
      records.value.append(reinterpret_cast<const char*>(phraseBytes.value.data()), phraseBytes.value.size());
    }
    nx_session_id session = 0;
    const auto status = nx_vault_restore_original_nxms_v2_phrases(
        reinterpret_cast<const uint8_t*>(descriptorBytes.data()), descriptorBytes.size(),
        reinterpret_cast<const uint8_t*>(records.value.data()), records.value.size(), &session);
    return status == NX_STATUS_OK ? static_cast<jlong>(session) : 0;
  } catch (...) {
    return 0;
  }
}
extern "C" JNIEXPORT jstring JNICALL
Java_expo_modules_novaxvaultkeyengine_NativeVaultRustBridge_deriveAddress(
    JNIEnv* env, jobject, jlong session, jint chain, jint networkId, jint accountIndex) {
  if (session == 0 || chain < 1 || chain > 5 || networkId < 1 || networkId > 5 ||
      accountIndex < 0) return nullptr;
  std::array<uint8_t, 128> address{};
  size_t length = address.size();
  const auto status = nx_derive_address(
      static_cast<nx_session_id>(session), static_cast<uint32_t>(chain),
      static_cast<uint32_t>(networkId), static_cast<uint32_t>(accountIndex),
      address.data(), &length);
  if (status != NX_STATUS_OK || length == 0 || length >= address.size()) {
    secure_wipe(address.data(), address.size());
    return nullptr;
  }
  address[length] = 0;
  jstring result = env->NewStringUTF(reinterpret_cast<const char*>(address.data()));
  secure_wipe(address.data(), address.size());
  return result;
}

extern "C" JNIEXPORT jbyteArray JNICALL
Java_expo_modules_novaxvaultkeyengine_NativeVaultRustBridge_reviewEvmTransaction(
    JNIEnv* env, jobject, jlong session, jint chain, jlong networkId,
    jint accountIndex, jbyteArray payload) {
  if (session == 0 || (chain != NX_CHAIN_ETHEREUM && chain != NX_CHAIN_BNB_SMART_CHAIN) ||
      networkId <= 0 || accountIndex < 0 || payload == nullptr) return nullptr;
  const jsize length = env->GetArrayLength(payload);
  if (length <= 0 || length > 131072) return nullptr;
  WipeJBytes bytes(static_cast<size_t>(length));
  env->GetByteArrayRegion(payload, 0, length, bytes.value.data());
  if (env->ExceptionCheck()) return nullptr;
  nx_transaction_review review{};
  const auto status = nx_review_evm_eip1559(
      static_cast<nx_session_id>(session), static_cast<uint32_t>(chain),
      static_cast<uint64_t>(networkId), static_cast<uint32_t>(accountIndex),
      reinterpret_cast<const uint8_t*>(bytes.value.data()), bytes.value.size(), &review);
  if (status != NX_STATUS_OK) {
    secure_wipe(&review, sizeof(review));
    return nullptr;
  }
  jbyteArray result = env->NewByteArray(static_cast<jsize>(sizeof(review)));
  if (result != nullptr) {
    env->SetByteArrayRegion(result, 0, static_cast<jsize>(sizeof(review)),
                            reinterpret_cast<const jbyte*>(&review));
  }
  secure_wipe(&review, sizeof(review));
  return result;
}

extern "C" JNIEXPORT jboolean JNICALL
Java_expo_modules_novaxvaultkeyengine_NativeVaultRustBridge_disposeSession(
    JNIEnv*, jobject, jlong session) {
  if (session == 0) return JNI_FALSE;
  return nx_session_dispose(static_cast<nx_session_id>(session)) == NX_STATUS_OK
      ? JNI_TRUE : JNI_FALSE;
}

extern "C" JNIEXPORT jboolean JNICALL
Java_expo_modules_novaxvaultkeyengine_NativeVaultRustBridge_acknowledgeShareBackup(
    JNIEnv*, jobject, jlong session, jint coordinate) {
  if (session == 0 || coordinate < 1 || coordinate > 255) return JNI_FALSE;
  return nx_vault_acknowledge_share_backup(
      static_cast<nx_session_id>(session), static_cast<uint8_t>(coordinate)) == NX_STATUS_OK
      ? JNI_TRUE : JNI_FALSE;
}

extern "C" JNIEXPORT jboolean JNICALL
Java_expo_modules_novaxvaultkeyengine_NativeVaultRustBridge_lockSession(
    JNIEnv*, jobject, jlong session) {
  if (session == 0) return JNI_FALSE;
  return nx_session_lock(static_cast<nx_session_id>(session)) == NX_STATUS_OK
      ? JNI_TRUE : JNI_FALSE;
}

extern "C" JNIEXPORT jboolean JNICALL
Java_expo_modules_novaxvaultkeyengine_NativeVaultRustBridge_lockAllSessions(
    JNIEnv*, jobject) {
  return nx_sessions_lock_all() == NX_STATUS_OK ? JNI_TRUE : JNI_FALSE;
}
