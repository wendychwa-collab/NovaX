import ExpoModulesCore
import Foundation

/** Native registration scaffold only; no Vault secret operation is enabled. */
public final class NovaXVaultKeyEngineModule: Module {
  private func unavailable() -> NSError {
    NSError(domain: "NovaXVaultKeyEngine", code: 1, userInfo: [
      NSLocalizedDescriptionKey: "NovaX Vault native cryptographic engine is not implemented or security-approved"
    ])
  }
  public func definition() -> ModuleDefinition {
    Name("NovaXVaultKeyEngine")
    Constants(["isAvailable": false])
    AsyncFunction("beginCreateShares") { (_ input: [String: Any]) throws -> [String: Any] in throw self.unavailable() }
    AsyncFunction("getNextShare") { (_ input: [String: Any]) throws -> [String: Any]? in throw self.unavailable() }
    AsyncFunction("finalizeCreateShares") { (_ input: [String: Any]) throws -> Void in throw self.unavailable() }
    AsyncFunction("beginRestoreFromOriginalShares") { () throws -> [String: Any] in throw self.unavailable() }
    AsyncFunction("getVaultPublicMetadata") { (_ input: [String: Any]) throws -> [String: Any] in throw self.unavailable() }
    AsyncFunction("deriveAddress") { (_ input: [String: Any]) throws -> String in throw self.unavailable() }
    AsyncFunction("authorizeAndSignTransaction") { (_ input: [String: Any]) throws -> [String: Any] in throw self.unavailable() }
    AsyncFunction("dispose") { (_ input: [String: Any]) throws -> Void in throw self.unavailable() }
  }
}
