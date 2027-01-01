import Foundation
@main
struct NovaXSwiftSmoke {
  static func main() throws {
    let original = try NovaXVaultRustBridge.createShares(threshold: 2, totalShares: 3)
    let eth = try NovaXVaultRustBridge.deriveAddress(session: original, chain: 1, networkId: 1, accountIndex: 0)
    let bnb = try NovaXVaultRustBridge.deriveAddress(session: original, chain: 2, networkId: 2, accountIndex: 0)
    let tron = try NovaXVaultRustBridge.deriveAddress(session: original, chain: 3, networkId: 3, accountIndex: 0)
    let bitcoin = try NovaXVaultRustBridge.deriveAddress(session: original, chain: 4, networkId: 4, accountIndex: 0)
    let solana = try NovaXVaultRustBridge.deriveAddress(session: original, chain: 5, networkId: 5, accountIndex: 0)
    // Same unsigned EIP-1559 native-transfer fixture used by the Android JNI smoke.
    var evmPayload: [UInt8] = [
      0x02, 0xea, 0x83, 0xaa, 0x36, 0xa7, 0x80,
      0x84, 0x3b, 0x9a, 0xca, 0x00,
      0x84, 0x77, 0x35, 0x94, 0x00, 0x82, 0x52, 0x08, 0x94
    ]
    evmPayload.append(contentsOf: Array(repeating: 0x11, count: 20))
    evmPayload.append(contentsOf: [0x01, 0x80, 0xc0])
    let evmReview = try NovaXVaultRustBridge.reviewEvmTransaction(
      session: original, chain: 1, networkId: 11_155_111,
      accountIndex: 0, payload: Data(evmPayload))
    guard evmReview.count == MemoryLayout<nx_transaction_review>.size else {
      fatalError("Swift FFI EVM review ABI returned an invalid record size")
    }
    do {
      _ = try NovaXVaultRustBridge.reviewEvmTransaction(
        session: original, chain: 2, networkId: 11_155_111,
        accountIndex: 0, payload: Data(evmPayload))
      fatalError("Swift FFI accepted an Ethereum payload under BNB chain selector")
    } catch let error as NSError {
      guard error.code == Int(NX_STATUS_INVALID_ARGUMENT.rawValue) else { throw error }
    }
    guard eth == bnb, eth.count == 42, tron.hasPrefix("T"),
          bitcoin.hasPrefix("tb1q"), solana.count >= 32, solana.count <= 44 else {
      fatalError("Scheme A five-chain address derivation mismatch")
    }
    var sharePhrases = [
      try NovaXVaultRustBridge.copySharePhrase(session: original, coordinate: 1),
      try NovaXVaultRustBridge.copySharePhrase(session: original, coordinate: 2)
    ]
    guard sharePhrases.allSatisfy({ $0.count == 327 }) else {
      fatalError("Rust phrase export returned an invalid size")
    }
    let firstBackup = NSMutableData()
    sharePhrases[0].appendTo(firstBackup)
    try NovaXVaultRustBridge.acknowledgeShareBackup(session: original, coordinate: 1, phrase: sharePhrases[0])
    do {
      _ = try NovaXVaultRustBridge.copySharePhrase(session: original, coordinate: 1)
      fatalError("Acknowledged share phrase was exported again")
    } catch let error as NSError {
      guard error.code == Int(NX_STATUS_INVALID_ARGUMENT.rawValue) else { throw error }
    }
    var firstBackupBytes = Array(UnsafeBufferPointer(start: firstBackup.bytes.assumingMemoryBound(to: UInt8.self), count: firstBackup.length))
    var recoveryFirstPhrase = try NovaXSecretPhrase(sessionID: original, firstBackupBytes)
    firstBackupBytes.withUnsafeMutableBufferPointer {
      $0.baseAddress?.update(repeating: 0, count: $0.count)
    }
    var recoveryPhrases = [recoveryFirstPhrase, sharePhrases[1]]
    firstBackup.mutableBytes.assumingMemoryBound(to: UInt8.self).update(repeating: 0, count: firstBackup.length)
    guard (0..<firstBackup.length).allSatisfy({ firstBackup.bytes.assumingMemoryBound(to: UInt8.self)[$0] == 0 }) else {
      fatalError("Temporary backup NSMutableData was not zeroized")
    }
    var restoreRecordsWereZeroized = false
    NovaXVaultRustBridge.restoreRecordsZeroizationProbe = { restoreRecordsWereZeroized = $0 }
    let restored = try NovaXVaultRustBridge.restoreOriginalShares(&recoveryPhrases, descriptor: NovaXVaultRustBridge.dictionaryDescriptor)
    NovaXVaultRustBridge.restoreRecordsZeroizationProbe = nil
    guard restoreRecordsWereZeroized else {
      fatalError("Restore records NSMutableData was not zeroized")
    }
    let recoveredAddresses = [
      try NovaXVaultRustBridge.deriveAddress(session: restored, chain: 1, networkId: 1, accountIndex: 0),
      try NovaXVaultRustBridge.deriveAddress(session: restored, chain: 2, networkId: 2, accountIndex: 0),
      try NovaXVaultRustBridge.deriveAddress(session: restored, chain: 3, networkId: 3, accountIndex: 0),
      try NovaXVaultRustBridge.deriveAddress(session: restored, chain: 4, networkId: 4, accountIndex: 0),
      try NovaXVaultRustBridge.deriveAddress(session: restored, chain: 5, networkId: 5, accountIndex: 0)
    ]
    guard recoveredAddresses == [eth, bnb, tron, bitcoin, solana] else {
      fatalError("Five-chain addresses changed after Vault recovery")
    }
    guard sharePhrases.allSatisfy({ $0.isZeroized }) && recoveryPhrases.allSatisfy({ $0.isZeroized }) else {
      fatalError("Swift restore phrase buffers were not zeroized")
    }
    try NovaXVaultRustBridge.dispose(session: original)
    try NovaXVaultRustBridge.dispose(session: restored)
    do {
      try NovaXVaultRustBridge.dispose(session: restored)
      fatalError("Repeated dispose unexpectedly succeeded")
    } catch let error as NSError {
      guard error.code == Int(NX_STATUS_SESSION_NOT_FOUND.rawValue) else { throw error }
    }
    let lockProbe = try NovaXVaultRustBridge.createShares(threshold: 2, totalShares: 2)
    try NovaXVaultRustBridge.lockAllSessions()
    do {
      try NovaXVaultRustBridge.dispose(session: lockProbe)
      fatalError("Background lock-all left a session active")
    } catch let error as NSError {
      guard error.code == Int(NX_STATUS_SESSION_NOT_FOUND.rawValue) else { throw error }
    }
  }
}
