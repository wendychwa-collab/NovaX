package expo.modules.novaxvaultkeyengine

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Native registration scaffold only. isAvailable stays false and all secret
 * operations reject until native cryptography, native-only secret UI, test
 * vectors and independent security gates are complete.
 */
class NovaXVaultKeyEngineModule : Module() {
  private fun unavailable(): IllegalStateException =
    IllegalStateException("NovaX Vault native cryptographic engine is not implemented or security-approved")

  private fun unavailableMap(): Map<String, Any?> { throw unavailable() }
  private fun unavailableNullableMap(): Map<String, Any?>? { throw unavailable() }
  private fun unavailableString(): String { throw unavailable() }
  private fun unavailableUnit(): Unit { throw unavailable() }

  override fun definition() = ModuleDefinition {
    Name("NovaXVaultKeyEngine")
    Constants("isAvailable" to false)
    OnActivityEntersBackground {
      // Drop all in-memory roots and shares before the app is backgrounded.
      try {
        NovaXVaultNativeAccess.lockAllSessions()
      } finally {
        SlipcoreNativeBridge.appWillResignActive()
      }
    }
    OnActivityEntersForeground {
      SlipcoreNativeBridge.appDidBecomeActive()
    }
    AsyncFunction("beginCreateShares") { _: Map<String, Any?> -> unavailableMap() }
    AsyncFunction("getNextShare") { _: Map<String, Any?> -> unavailableNullableMap() }
    AsyncFunction("finalizeCreateShares") { _: Map<String, Any?> -> unavailableUnit() }
    AsyncFunction("beginRestoreFromOriginalShares") { unavailableMap() }
    AsyncFunction("getVaultPublicMetadata") { _: Map<String, Any?> -> unavailableMap() }
    AsyncFunction("deriveAddress") { _: Map<String, Any?> -> unavailableString() }
    AsyncFunction("authorizeAndSignTransaction") { _: Map<String, Any?> -> unavailableMap() }
    AsyncFunction("dispose") { _: Map<String, Any?> -> unavailableUnit() }
  }
}