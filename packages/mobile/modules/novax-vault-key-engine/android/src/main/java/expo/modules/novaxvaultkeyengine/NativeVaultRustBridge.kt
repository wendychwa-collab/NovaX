package expo.modules.novaxvaultkeyengine

/**
 * Private Android-native bridge to the shared Rust C ABI.
 *
 * This object is intentionally not exported through Expo AsyncFunction or the
 * React Native bridge. Only native Vault UI code may call it. The public Expo
 * module remains fail-closed until all cross-platform release gates pass.
 */
internal object NativeVaultRustBridge {
  const val DICTIONARY_DESCRIPTOR = "NXMS2/novax-nxms2-en-2048-v3"
  init {
    System.loadLibrary("novax_vault_jni")
  }

  external fun createShares(threshold: Int, totalShares: Int): Long
  external fun copySharePhrase(session: Long, coordinate: Int): ByteArray?
  external fun restoreOriginalShares(descriptor: String, phrases: Array<ByteArray>): Long
  external fun deriveAddress(session: Long, chain: Int, networkId: Int, accountIndex: Int): String?
  external fun reviewEvmTransaction(session: Long, chain: Int, networkId: Long, accountIndex: Int, payload: ByteArray): ByteArray?
  external fun disposeSession(session: Long): Boolean
  external fun acknowledgeShareBackup(session: Long, coordinate: Int): Boolean
  external fun lockSession(session: Long): Boolean
  external fun lockAllSessions(): Boolean
}
