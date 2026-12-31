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

  override fun definition() = ModuleDefinition {
    Name("NovaXVaultKeyEngine")
    Constants("isAvailable" to false)
    AsyncFunction("beginCreateShares") { _: Map<String, Any?> -> throw unavailable() }
    AsyncFunction("getNextShare") { _: Map<String, Any?> -> throw unavailable() }
    AsyncFunction("finalizeCreateShares") { _: Map<String, Any?> -> throw unavailable() }
    AsyncFunction("beginRestoreFromOriginalShares") { throw unavailable() }
    AsyncFunction("deriveAddress") { _: Map<String, Any?> -> throw unavailable() }
    AsyncFunction("authorizeAndSignTransaction") { _: Map<String, Any?> -> throw unavailable() }
    AsyncFunction("dispose") { _: Map<String, Any?> -> throw unavailable() }
  }
}
