package expo.modules.novaxvaultkeyengine

import java.util.Collections
import java.util.IdentityHashMap

/**
 * Native-UI-only access layer for secret phrase buffers.
 *
 * Every phrase byte array returned to a native screen is registered by identity.
 * The app-background hook wipes all registered arrays before locking Rust sessions.
 * Never expose this object or its byte arrays through Expo AsyncFunction/JS.
 */
internal object NovaXVaultNativeAccess {
  private val activePhraseBuffers: MutableSet<ByteArray> =
    Collections.newSetFromMap(IdentityHashMap<ByteArray, Boolean>())

  @Synchronized
  fun copySharePhrase(session: Long, coordinate: Int): ByteArray? {
    val phrase = NativeVaultRustBridge.copySharePhrase(session, coordinate) ?: return null
    activePhraseBuffers.add(phrase)
    return phrase
  }

  @Synchronized
  fun acknowledgeShareBackup(session: Long, coordinate: Int, phrase: ByteArray): Boolean {
    val acknowledged = NativeVaultRustBridge.acknowledgeShareBackup(session, coordinate)
    if (acknowledged) wipePhrase(phrase)
    return acknowledged
  }

  @Synchronized
  fun restoreOriginalShares(phrases: Array<ByteArray>): Long {
    return try {
      NativeVaultRustBridge.restoreOriginalShares(phrases)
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
  fun lockAllSessions(): Boolean {
    activePhraseBuffers.forEach { it.fill(0) }
    activePhraseBuffers.clear()
    return NativeVaultRustBridge.lockAllSessions()
  }
}
