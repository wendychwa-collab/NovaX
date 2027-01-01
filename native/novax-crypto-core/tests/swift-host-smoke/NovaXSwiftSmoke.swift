import Foundation
@main
struct NovaXSwiftSmoke {
  static func main() throws {
    let original = try NovaXVaultRustBridge.createShares(threshold: 2, totalShares: 3)
    let first = try NovaXVaultRustBridge.copySharePhrase(session: original, coordinate: 1)
    let second = try NovaXVaultRustBridge.copySharePhrase(session: original, coordinate: 2)
    guard first.count == 327, second.count == 327 else {
      fatalError("Rust phrase export returned an invalid size")
    }
    let restored = try NovaXVaultRustBridge.restoreOriginalShares([first, second])
    try NovaXVaultRustBridge.dispose(session: original)
    try NovaXVaultRustBridge.dispose(session: restored)
    do {
      try NovaXVaultRustBridge.dispose(session: restored)
      fatalError("Repeated dispose unexpectedly succeeded")
    } catch let error as NSError {
      guard error.code == Int(NX_STATUS_SESSION_NOT_FOUND.rawValue) else { throw error }
    }
  }
}
