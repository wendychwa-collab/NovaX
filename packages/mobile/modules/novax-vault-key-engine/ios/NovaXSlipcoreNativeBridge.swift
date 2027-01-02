import Foundation
#if canImport(UIKit)
import UIKit
#endif

/// Mutable phrase bytes owned by trusted native Vault UI. The buffer is wiped
/// on acknowledgement, explicit lock, app backgrounding, and deinitialization.
final class NovaXSlipcoreSecretPhrase {
  private let storage: NSMutableData
  let sessionID: UInt64
  let shareIndex: UInt8

  init(sessionID: UInt64, shareIndex: UInt8, bytes: inout [UInt8]) throws {
    guard let owned = NSMutableData(length: bytes.count) else {
      bytes.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) }
      throw NSError(domain: "NovaXSlipcoreSecretPhrase", code: Int(SLIPCORE_STATUS_INTERNAL_ERROR.rawValue))
    }
    bytes.withUnsafeBytes { source in
      if let base = source.baseAddress, !bytes.isEmpty {
        owned.mutableBytes.copyMemory(from: base, byteCount: bytes.count)
      }
    }
    bytes.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) }
    self.storage = owned
    self.sessionID = sessionID
    self.shareIndex = shareIndex
  }

  var count: Int { storage.length }

  func withBytes<R>(_ operation: (UnsafeBufferPointer<UInt8>) throws -> R) rethrows -> R {
    let buffer = UnsafeBufferPointer(
      start: storage.bytes.assumingMemoryBound(to: UInt8.self),
      count: storage.length
    )
    return try operation(buffer)
  }

  func appendTo(_ destination: NSMutableData) {
    destination.append(storage.bytes, length: storage.length)
  }

  func wipe() {
    guard storage.length > 0 else { return }
    storage.mutableBytes.assumingMemoryBound(to: UInt8.self)
      .update(repeating: 0, count: storage.length)
  }

  deinit { wipe() }
}

/// Private Swift wrapper around the independent SLIP-0039 C ABI.
/// It is not registered as an Expo AsyncFunction and must not be surfaced to JS.
enum NovaXSlipcoreNativeBridge {
  private static let phraseBufferLimit = 512
  private static let lock = NSRecursiveLock()
  private static var activePhrases: [NovaXSlipcoreSecretPhrase] = []

  #if canImport(UIKit)
  private static let lifecycleObservers: [NSObjectProtocol] = [
    NotificationCenter.default.addObserver(
      forName: UIApplication.willResignActiveNotification,
      object: nil,
      queue: .main
    ) { _ in
      try? appWillResignActive()
    },
    NotificationCenter.default.addObserver(
      forName: UIApplication.didBecomeActiveNotification,
      object: nil,
      queue: .main
    ) { _ in
      try? appDidBecomeActive()
    }
  ]
  #else
  private static let lifecycleObservers: [NSObjectProtocol] = []
  #endif

  private static func requireBackgroundThread() throws {
    guard !Thread.isMainThread else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INVALID_ARGUMENT.rawValue))
    }
  }

  private static func check(_ status: slipcore_status) throws {
    guard status == SLIPCORE_STATUS_OK else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(status.rawValue))
    }
  }

  static var isAvailable: Bool {
    slipcore_ffi_core_is_available() == 1
  }

  static func createVault(threshold: UInt8, totalShares: UInt8, iterationExponent: UInt8) throws -> UInt64 {
    try requireBackgroundThread()
    lock.lock()
    defer { lock.unlock() }
    _ = lifecycleObservers
    var session: slipcore_session_handle = 0
    try check(slipcore_ffi_create_vault(threshold, totalShares, iterationExponent, &session))
    guard session != 0 else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INTERNAL_ERROR.rawValue))
    }
    return session
  }

  static func restoreVault(records: inout [UInt8]) throws -> UInt64 {
    try requireBackgroundThread()
    lock.lock()
    defer { lock.unlock() }
    _ = lifecycleObservers
    defer {
      records.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) }
    }
    guard !records.isEmpty, records.count <= 8192 else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INVALID_ARGUMENT.rawValue))
    }
    var session: slipcore_session_handle = 0
    let status = records.withUnsafeBufferPointer { input in
      slipcore_ffi_restore_vault(input.baseAddress, input.count, &session)
    }
    try check(status)
    return session
  }

  /// Returns the Member threshold encoded in the original SLIP-0039 shares.
  static func vaultMemberThreshold(session: UInt64) throws -> UInt8 {
    lock.lock()
    defer { lock.unlock() }
    var threshold: UInt8 = 0
    let status = slipcore_ffi_vault_member_threshold(session, &threshold)
    try check(status)
    guard threshold >= 1 && threshold <= 16 else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INTERNAL_ERROR.rawValue))
    }
    return threshold
  }

  /// Returns original N for newly created Vaults; nil means N is unknowable after recovery.
  static func issuedTotalShares(session: UInt64) throws -> UInt8? {
    lock.lock()
    defer { lock.unlock() }
    var total: UInt8 = 0
    var known: UInt8 = 0
    let status = slipcore_ffi_vault_issued_total_shares(session, &total, &known)
    try check(status)
    guard known <= 1 else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INTERNAL_ERROR.rawValue))
    }
    if known == 0 {
      guard total == 0 else {
        throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INTERNAL_ERROR.rawValue))
      }
      return nil
    }
    guard total >= 1 && total <= 8 else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INTERNAL_ERROR.rawValue))
    }
    return total
  }

  /// Returns the standard public 15-bit SLIP-0039 backup identifier.
  static func backupIdentifier(session: UInt64) throws -> UInt16 {
    lock.lock()
    defer { lock.unlock() }
    var identifier: UInt16 = 0
    try check(slipcore_ffi_vault_backup_identifier(session, &identifier))
    guard identifier < 32768 else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INTERNAL_ERROR.rawValue))
    }
    return identifier
  }
  /// Returns the stable public Vault ID without exposing any root or key material.
  static func vaultId(session: UInt64) throws -> String {
    lock.lock()
    defer { lock.unlock() }
    var bytes = [UInt8](repeating: 0, count: 16)
    defer { bytes.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) } }
    var length = bytes.count
    let status = bytes.withUnsafeMutableBufferPointer { output in
      slipcore_ffi_vault_id(session, output.baseAddress, &length)
    }
    try check(status)
    guard length == 16 else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INTERNAL_ERROR.rawValue))
    }
    return bytes.map { String(format: "%02x", $0) }.joined()
  }

  static func deriveAddress(
    session: UInt64, chain: UInt32, network: UInt32, accountIndex: UInt32
  ) throws -> String {
    lock.lock()
    defer { lock.unlock() }
    var bytes = [UInt8](repeating: 0, count: 128)
    defer { bytes.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) } }
    var length = bytes.count
    let status = bytes.withUnsafeMutableBufferPointer { output in
      slipcore_ffi_derive_address(
        session, chain, network, accountIndex, output.baseAddress, &length
      )
    }
    try check(status)
    guard length > 0, length < bytes.count else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INTERNAL_ERROR.rawValue))
    }
    return String(decoding: bytes[..<length], as: UTF8.self)
  }

  static func shareCount(session: UInt64) throws -> UInt8 {
    lock.lock()
    defer { lock.unlock() }
    var count: UInt8 = 0
    try check(slipcore_ffi_share_count(session, &count))
    return count
  }

  static func copySharePhrase(session: UInt64, shareIndex: UInt8) throws -> NovaXSlipcoreSecretPhrase {
    lock.lock()
    defer { lock.unlock() }
    var bytes = [UInt8](repeating: 0, count: phraseBufferLimit)
    defer { bytes.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) } }
    var length = bytes.count
    let status = bytes.withUnsafeMutableBufferPointer { output in
      slipcore_ffi_copy_share_phrase(session, shareIndex, output.baseAddress, &length)
    }
    try check(status)
    guard length > 0, length <= bytes.count else {
      throw NSError(domain: "NovaXSlipcoreNativeBridge", code: Int(SLIPCORE_STATUS_INTERNAL_ERROR.rawValue))
    }
    var exact = Array(bytes[..<length])
    let phrase = try NovaXSlipcoreSecretPhrase(
      sessionID: session, shareIndex: shareIndex, bytes: &exact
    )
    activePhrases.removeAll { $0.sessionID == session && $0.shareIndex == shareIndex }
    activePhrases.append(phrase)
    exact.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) }
    return phrase
  }

  static func acknowledgeShareBackup(session: UInt64, shareIndex: UInt8) throws {
    lock.lock()
    defer { lock.unlock() }
    try check(slipcore_ffi_acknowledge_share_backup(session, shareIndex))
    activePhrases.filter { $0.sessionID == session && $0.shareIndex == shareIndex }
      .forEach { $0.wipe() }
    activePhrases.removeAll { $0.sessionID == session && $0.shareIndex == shareIndex }
  }

  static func lockSession(session: UInt64) throws {
    lock.lock()
    defer { lock.unlock() }
    activePhrases.filter { $0.sessionID == session }.forEach { $0.wipe() }
    activePhrases.removeAll { $0.sessionID == session }
    try check(slipcore_ffi_session_lock(session))
  }

  static func lockAllSessions() throws {
    lock.lock()
    defer { lock.unlock() }
    activePhrases.forEach { $0.wipe() }
    activePhrases.removeAll()
    try check(slipcore_ffi_sessions_lock_all())
  }

  static func appWillResignActive() throws {
    lock.lock()
    defer { lock.unlock() }
    activePhrases.forEach { $0.wipe() }
    activePhrases.removeAll()
    try check(slipcore_ffi_app_will_resign_active())
  }

  static func appDidBecomeActive() throws {
    try check(slipcore_ffi_app_did_become_active())
  }

  static func disposeSession(session: UInt64) throws {
    try lockSession(session: session)
  }
}
