package expo.modules.novaxvaultkeyengine

import java.util.IdentityHashMap

/**
 * Native-UI-only access layer for secret phrase buffers.
 *
 * Every phrase byte array returned to a native screen is registered by identity.
 * The app-background hook wipes all registered arrays before locking Rust sessions.
 * Never expose this object or its byte arrays through Expo AsyncFunction/JS.
 */
internal object NovaXVaultNativeAccess {
  private val activePhraseBuffers = IdentityHashMap<ByteArray, Long>()

  @Synchronized
  fun copySharePhrase(session: Long, coordinate: Int): ByteArray? {
    val phrase = NativeVaultRustBridge.copySharePhrase(session, coordinate) ?: return null
    activePhraseBuffers[phrase] = session
    return phrase
  }

  @Synchronized
  fun acknowledgeShareBackup(session: Long, coordinate: Int, phrase: ByteArray): Boolean {
    val acknowledged = NativeVaultRustBridge.acknowledgeShareBackup(session, coordinate)
    if (acknowledged) wipePhrase(phrase)
    return acknowledged
  }

  @Synchronized
  fun restoreOriginalShares(descriptor: String, phrases: Array<ByteArray>): Long {
    return try {
      NativeVaultRustBridge.restoreOriginalShares(descriptor, phrases)
    } finally {
      phrases.forEach { wipePhrase(it) }
    }
  }

  @Synchronized
  fun wipePhrase(phrase: ByteArray) {
    phrase.fill(0)
    activePhraseBuffers.remove(phrase)
  }

  @Synchronized
  fun disposeSession(session: Long): Boolean {
    wipeSessionBuffers(session)
    return NativeVaultRustBridge.disposeSession(session)
  }

  @Synchronized
  fun lockSession(session: Long): Boolean {
    wipeSessionBuffers(session)
    return NativeVaultRustBridge.lockSession(session)
  }

  @Synchronized
  fun lockAllSessions(): Boolean {
    activePhraseBuffers.keys.toList().forEach { it.fill(0) }
    activePhraseBuffers.clear()
    return NativeVaultRustBridge.lockAllSessions()
  }

  private fun wipeSessionBuffers(session: Long) {
    val buffers = activePhraseBuffers.entries
      .filter { it.value == session }
      .map { it.key }
    buffers.forEach { buffer ->
      buffer.fill(0)
      activePhraseBuffers.remove(buffer)
    }
  }
}
