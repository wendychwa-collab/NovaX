package expo.modules.novaxvaultkeyengine

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Native module registration scaffold.
 *
 * This module intentionally exposes isAvailable=false and every secret-bearing
 * operation fails closed. It exists to compile/link both platforms while the
 * independently reviewed cryptographic engine is implemented. Do not change
 * isAvailable to true until the native crypto, test vectors, egress review,
 * and independent security gates are complete.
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
    AsyncFunction("restoreFromShares") { _: List<Map<String, Any?>> -> throw unavailable() }
    AsyncFunction("deriveAddress") { _: Map<String, Any?> -> throw unavailable() }
    AsyncFunction("authorizeAndSignTransaction") { _: Map<String, Any?> -> throw unavailable() }
    AsyncFunction("dispose") { _: Map<String, Any?> -> throw unavailable() }
  }
}
