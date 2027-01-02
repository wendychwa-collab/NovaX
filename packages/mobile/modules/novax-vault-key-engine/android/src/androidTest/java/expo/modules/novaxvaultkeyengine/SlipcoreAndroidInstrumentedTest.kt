package expo.modules.novaxvaultkeyengine

import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.atomic.AtomicReference

@RunWith(AndroidJUnit4::class)
class SlipcoreAndroidInstrumentedTest {
  @Test
  fun nativeCreateExportRestoreFiveChainAddressesAndLifecycle() {
    val failure = AtomicReference<Throwable?>(null)
    val worker = Thread {
      try {
        runSlipcoreSmoke()
      } catch (error: Throwable) {
        failure.set(error)
      }
    }
    worker.start()
    worker.join(180_000)
    assertFalse("Slipcore JNI test worker timed out", worker.isAlive)
    failure.get()?.let { throw AssertionError("Slipcore Android JNI smoke failed", it) }
  }

  private fun runSlipcoreSmoke() {
    assertEquals(1, SlipcoreNativeBridge.abiVersion())
    assertFalse("Production Vault must remain fail-closed", SlipcoreNativeBridge.isAvailable())

    val session = SlipcoreNativeBridge.createVault(2, 3, 1)
    var restored = 0L
    var first: ByteArray? = null
    var second: ByteArray? = null
    var records: ByteArray? = null
    try {
      assertTrue("JNI opaque handle must remain positive", session > 0)
      assertEquals(3, SlipcoreNativeBridge.shareCount(session))

      first = SlipcoreNativeBridge.copySharePhrase(session, 0)
        ?: throw AssertionError("First Share phrase was null")
      second = SlipcoreNativeBridge.copySharePhrase(session, 1)
        ?: throw AssertionError("Second Share phrase was null")
      assertEquals(33, first.decodeToString().trim().split(Regex("\\s+")).size)
      assertEquals(33, second.decodeToString().trim().split(Regex("\\s+")).size)

      records = first + byteArrayOf(0x0A) + second
      SlipcoreNativeBridge.acknowledgeShareBackup(session, 0)
      assertTrue("Acknowledged phrase buffer was not wiped", first.all { it == 0.toByte() })

      var reExportRejected = false
      try {
        SlipcoreNativeBridge.copySharePhrase(session, 0)
      } catch (_: IllegalStateException) {
        reExportRejected = true
      }
      assertTrue("Acknowledged Share was exportable again", reExportRejected)

      val restoreInput = records.copyOf()
      restored = SlipcoreNativeBridge.restoreVaultAndWipe(restoreInput)
      assertTrue("Restore must return a positive opaque handle", restored > 0)
      assertTrue("Restore input was not wiped", restoreInput.all { it == 0.toByte() })

      val selectors = listOf(1 to 1, 2 to 2, 3 to 3, 4 to 4, 5 to 5)
      selectors.forEach { (chain, network) ->
        val address = SlipcoreNativeBridge.deriveAddress(restored, chain, network, 0)
        assertTrue("Five-chain address was empty for chain $chain", address.isNotEmpty())
      }

      SlipcoreNativeBridge.disposeSession(restored)
      restored = 0L
      SlipcoreNativeBridge.disposeSession(session)

      SlipcoreNativeBridge.appWillResignActive()
      var inactiveRejected = false
      try {
        SlipcoreNativeBridge.createVault(2, 3, 1)
      } catch (_: IllegalStateException) {
        inactiveRejected = true
      }
      assertTrue("Vault creation remained available while app was inactive", inactiveRejected)
      SlipcoreNativeBridge.appDidBecomeActive()
      val resumed = SlipcoreNativeBridge.createVault(2, 3, 1)
      assertTrue("Vault did not resume after app became active", resumed > 0)
      SlipcoreNativeBridge.disposeSession(resumed)
    } finally {
      first?.fill(0)
      second?.fill(0)
      records?.fill(0)
      if (restored > 0) runCatching { SlipcoreNativeBridge.disposeSession(restored) }
      runCatching { SlipcoreNativeBridge.disposeSession(session) }
      runCatching { SlipcoreNativeBridge.appDidBecomeActive() }
    }
  }
}
