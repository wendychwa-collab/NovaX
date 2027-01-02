package expo.modules.novaxvaultkeyengine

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
  @JvmStatic external fun createVault(threshold: Int, totalShares: Int, iterationExponent: Int): Long
  @JvmStatic external fun restoreVault(phraseRecords: ByteArray): Long
  @JvmStatic external fun shareCount(session: Long): Int
  @JvmStatic external fun copySharePhrase(session: Long, shareIndex: Int): ByteArray?
  @JvmStatic external fun acknowledgeShareBackup(session: Long, shareIndex: Int)
  @JvmStatic external fun lockSession(session: Long)
  @JvmStatic external fun lockAllSessions()
  @JvmStatic external fun disposeSession(session: Long)
}
