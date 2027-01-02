package expo.modules.novaxvaultkeyengine

import android.os.Looper
import java.util.IdentityHashMap

/**
 * Private JNI boundary for the SLIP-0039 Slipcore implementation.
 *
 * These methods are intentionally not registered as Expo AsyncFunctions and
 * must never be exposed to React Native or JavaScript. Share phrases returned
 * by copySharePhrase are native-only display buffers and must be wiped by the
 * caller immediately after the trusted local Vault UI has finished with them.
 */
internal object SlipcoreNativeBridge {
  private data class PhraseOwner(val session: Long, val shareIndex: Int)
  private val activePhraseBuffers = IdentityHashMap<ByteArray, PhraseOwner>()

  init {
    System.loadLibrary("novax_slipcore_jni")
  }

  @JvmStatic external fun abiVersion(): Int
  @JvmStatic external fun isAvailable(): Boolean
  @JvmStatic external fun vaultId(session: Long): String
  @JvmStatic external fun vaultMemberThreshold(session: Long): Int
  /** Returns zero when original N is unknowable after SLIP-0039 recovery. */
  @JvmStatic external fun vaultIssuedTotalShares(session: Long): Int
  @JvmStatic external fun vaultBackupIdentifier(session: Long): Int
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
  @JvmStatic private external fun copySharePhraseNative(session: Long, shareIndex: Int): ByteArray?
  @JvmStatic private external fun acknowledgeShareBackupNative(session: Long, shareIndex: Int)
  @JvmStatic private external fun lockSessionNative(session: Long)
  @JvmStatic private external fun lockAllSessionsNative()
  @JvmStatic private external fun disposeSessionNative(session: Long)
  @JvmStatic private external fun appWillResignActiveNative()
  @JvmStatic private external fun appDidBecomeActiveNative()
  
  @Synchronized fun copySharePhrase(session: Long, shareIndex: Int): ByteArray? {
    val phrase = copySharePhraseNative(session, shareIndex) ?: return null
    activePhraseBuffers[phrase] = PhraseOwner(session, shareIndex)
    return phrase
  }

  @Synchronized fun acknowledgeShareBackup(session: Long, shareIndex: Int) {
    acknowledgeShareBackupNative(session, shareIndex)
    wipeShareBuffers(session, shareIndex)
  }

  @Synchronized fun lockSession(session: Long) {
    wipeSessionBuffers(session)
    lockSessionNative(session)
  }

  @Synchronized fun lockAllSessions() {
    activePhraseBuffers.keys.toList().forEach { it.fill(0) }
    activePhraseBuffers.clear()
    lockAllSessionsNative()
  }

  @Synchronized fun disposeSession(session: Long) {
    wipeSessionBuffers(session)
    disposeSessionNative(session)
  }

  @Synchronized fun appWillResignActive() {
    activePhraseBuffers.keys.toList().forEach { it.fill(0) }
    activePhraseBuffers.clear()
    appWillResignActiveNative()
  }

  fun appDidBecomeActive() {
    appDidBecomeActiveNative()
  }

  @Synchronized fun wipePhrase(phrase: ByteArray) {
    phrase.fill(0)
    activePhraseBuffers.remove(phrase)
  }

  private fun wipeShareBuffers(session: Long, shareIndex: Int) {
    val buffers = activePhraseBuffers.entries
      .filter { it.value.session == session && it.value.shareIndex == shareIndex }
      .map { it.key }
    buffers.forEach { it.fill(0); activePhraseBuffers.remove(it) }
  }

  private fun wipeSessionBuffers(session: Long) {
    val buffers = activePhraseBuffers.entries
      .filter { it.value.session == session }
      .map { it.key }
    buffers.forEach { it.fill(0); activePhraseBuffers.remove(it) }
  }
  /** Wipes the managed native bridge buffer immediately after local consumption. */
  fun withSharePhrase(session: Long, shareIndex: Int, consume: (ByteArray) -> Unit) {
    val phrase = copySharePhrase(session, shareIndex)
      ?: throw IllegalStateException("Slipcore returned an empty phrase buffer")
    try {
      consume(phrase)
    } finally {
      wipePhrase(phrase)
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
