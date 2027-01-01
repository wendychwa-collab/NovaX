#include <jni.h>
#include <cstdint>
#include <string>
#include <vector>
#include <algorithm>
#include "novax_crypto_core.h"

namespace {
void secure_wipe(void* data, size_t length) {
  volatile uint8_t* bytes = static_cast<volatile uint8_t*>(data);
  while (length-- > 0) *bytes++ = 0;
}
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
    JNIEnv* env, jobject, jobjectArray phrases) {
  if (phrases == nullptr) return 0;
  const jsize count = env->GetArrayLength(phrases);
  if (count < 2 || count > 255) return 0;
  std::string records;
  for (jsize i = 0; i < count; ++i) {
    auto item = static_cast<jstring>(env->GetObjectArrayElement(phrases, i));
    if (item == nullptr) { secure_wipe(records.data(), records.size()); return 0; }
    const char* chars = env->GetStringUTFChars(item, nullptr);
    if (chars == nullptr) { env->DeleteLocalRef(item); secure_wipe(records.data(), records.size()); return 0; }
    if (i != 0) records.push_back('\n');
    records.append(chars);
    env->ReleaseStringUTFChars(item, chars);
    env->DeleteLocalRef(item);
  }
  nx_session_id session = 0;
  const auto status = nx_vault_restore_original_nxms_v2_phrases(
      reinterpret_cast<const uint8_t*>(records.data()), records.size(), &session);
  secure_wipe(records.data(), records.size());
  return status == NX_STATUS_OK ? static_cast<jlong>(session) : 0;
}

extern "C" JNIEXPORT jboolean JNICALL
Java_expo_modules_novaxvaultkeyengine_NativeVaultRustBridge_disposeSession(
    JNIEnv*, jobject, jlong session) {
  if (session == 0) return JNI_FALSE;
  return nx_session_dispose(static_cast<nx_session_id>(session)) == NX_STATUS_OK
      ? JNI_TRUE : JNI_FALSE;
}
