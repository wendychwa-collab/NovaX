import ExpoModulesCore
import Foundation

/**
 * Native module registration scaffold.
 *
 * isAvailable remains false and all secret-bearing operations fail closed
 * until the reviewed cryptographic engine, test vectors, egress audit and
 * independent security gates are complete.
 */
public final class NovaXVaultKeyEngineModule: Module {
  private func unavailable() -> NSError {
    NSError(
      domain: "NovaXVaultKeyEngine",
      code: 1,
      userInfo: [NSLocalizedDescriptionKey: "NovaX Vault native cryptographic engine is not implemented or security-approved"]
    )
  }

  public func definition() -> ModuleDefinition {
    Name("NovaXVaultKeyEngine")
    Constants(["isAvailable": false])

    AsyncFunction("beginCreateShares") { (_ input: [String: Any]) throws -> [String: Any] in
      throw self.unavailable()
    }
    AsyncFunction("getNextShare") { (_ input: [String: Any]) throws -> [String: Any]? in
      throw self.unavailable()
    }
    AsyncFunction("finalizeCreateShares") { (_ input: [String: Any]) throws -> Void in
      throw self.unavailable()
    }
    AsyncFunction("restoreFromShares") { (_ input: [[String: Any]]) throws -> [String: Any] in
      throw self.unavailable()
    }
    AsyncFunction("deriveAddress") { (_ input: [String: Any]) throws -> String in
      throw self.unavailable()
    }
    AsyncFunction("authorizeAndSignTransaction") { (_ input: [String: Any]) throws -> [String: Any] in
      throw self.unavailable()
    }
    AsyncFunction("dispose") { (_ input: [String: Any]) throws -> Void in
      throw self.unavailable()
    }
  }
}
