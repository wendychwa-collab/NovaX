package expo.modules.novaxvaultkeyengine

import android.os.Looper

/**
 * Private JNI boundary for the SLIP-0039 Slipcore implementation.
 *
 * These methods are intentionally not registered as Expo AsyncFunctions and
 * must never be exposed to React Native or JavaScript. Share phrases returned
 * by copySharePhrase are native-only display buffers and must be wiped by the
 * caller immediately after the trusted local Vault UI has finished with them.
 */
internal object SlipcoreNativeBridge {
  init {
    System.loadLibrary("novax_slipcore_jni")
  }

  @JvmStatic external fun abiVersion(): Int
  @JvmStatic external fun isAvailable(): Boolean
  private fun requireBackgroundThread() {
    check(Looper.myLooper() != Looper.getMainLooper()) {
      "Slipcore PBKDF2 must run off the Android main thread"
    }
  }

  @JvmStatic private external fun createVaultNative(threshold: Int, totalShares: Int, iterationExponent: Int): Long
  @JvmStatic private external fun restoreVaultNative(phraseRecords: ByteArray): Long

  @JvmStatic fun createVault(threshold: Int, totalShares: Int, iterationExponent: Int): Long {
    requireBackgroundThread()
    return createVaultNative(threshold, totalShares, iterationExponent)
  }

  @JvmStatic fun restoreVault(phraseRecords: ByteArray): Long {
    requireBackgroundThread()
    return restoreVaultNative(phraseRecords)
  }
  @JvmStatic external fun deriveAddress(session: Long, chain: Int, network: Int, accountIndex: Int): String
  @JvmStatic external fun shareCount(session: Long): Int
  @JvmStatic external fun copySharePhrase(session: Long, shareIndex: Int): ByteArray?
  @JvmStatic external fun acknowledgeShareBackup(session: Long, shareIndex: Int)
  @JvmStatic external fun lockSession(session: Long)
  @JvmStatic external fun lockAllSessions()
  @JvmStatic external fun disposeSession(session: Long)
  /** Wipes the managed native bridge buffer immediately after local consumption. */
  fun withSharePhrase(session: Long, shareIndex: Int, consume: (ByteArray) -> Unit) {
    val phrase = copySharePhrase(session, shareIndex)
      ?: throw IllegalStateException("Slipcore returned an empty phrase buffer")
    try {
      consume(phrase)
    } finally {
      phrase.fill(0)
    }
  }

  /** Restores from caller-owned native bytes and wipes that input on every exit. */
  fun restoreVaultAndWipe(phraseRecords: ByteArray): Long {
    try {
      return restoreVault(phraseRecords)
    } finally {
      phraseRecords.fill(0)
    }
  }

}
