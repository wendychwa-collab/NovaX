import Foundation
#if canImport(UIKit)
import UIKit
#endif

/// Mutable native-only phrase storage. Wiped on acknowledgement, recovery,
/// app resign-active, and deinitialization.
final class NovaXSecretPhrase {
  // Mutable, uniquely-owned native storage avoids Data copy-on-write aliases.
  // The only additional copy is explicitly wiped by the caller-owned source.
  private let storage: NSMutableData
  let sessionID: UInt64

  init(sessionID: UInt64, _ bytes: [UInt8]) throws {
    self.sessionID = sessionID
    guard let owned = NSMutableData(length: bytes.count) else {
      throw NSError(domain: "NovaXSecretPhrase", code: Int(NX_STATUS_INTERNAL_ERROR.rawValue))
    }
    bytes.withUnsafeBytes { source in
      if let base = source.baseAddress, !bytes.isEmpty {
        owned.mutableBytes.copyMemory(from: base, byteCount: bytes.count)
      }
    }
    self.storage = owned
  }

  var count: Int { storage.length }
  var isZeroized: Bool {
    let bytes = storage.bytes.assumingMemoryBound(to: UInt8.self)
    return (0..<storage.length).allSatisfy { bytes[$0] == 0 }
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

/// Private Swift bridge to the shared Rust C ABI. Never expose phrase bytes to
/// React Native/JavaScript. Native Vault UI owns display, masking and disposal.
enum NovaXVaultRustBridge {
  static let dictionaryDescriptor = "NXMS2/novax-nxms2-en-2048-v3"
  // Register once when the native Vault bridge is first used. Losing app
  // activity locks every in-memory Vault session; re-entry requires original shares.
  private static let phraseBufferLock = NSLock()
  private static let activePhraseBuffers = NSHashTable<NovaXSecretPhrase>.weakObjects()
  #if NOVAX_TESTING
  // Test-only observer. Excluded from production Swift builds.
  static var restoreRecordsZeroizationProbe: ((Bool) -> Void)?
  #endif

  private static let lifecycleObserver: NSObjectProtocol? = {
    #if canImport(UIKit)
    return NotificationCenter.default.addObserver(
      forName: UIApplication.willResignActiveNotification,
      object: nil,
      queue: .main
    ) { _ in
      try? lockAllSessions()
    }
    #else
    return nil
    #endif
  }()

  private static func installLifecycleObserver() {
    _ = lifecycleObserver
  }
  static func createShares(threshold: UInt8, totalShares: UInt8) throws -> UInt64 {
    phraseBufferLock.lock()
    defer { phraseBufferLock.unlock() }
    installLifecycleObserver()
    var session: UInt64 = 0
    let status = nx_vault_create_shamir_v2(threshold, totalShares, &session)
    guard status == NX_STATUS_OK, session != 0 else {
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(status.rawValue))
    }
    return session
  }

  static func copySharePhrase(session: UInt64, coordinate: UInt8) throws -> NovaXSecretPhrase {
    // Serialize the Rust export with lifecycle locking before the phrase enters Swift memory.
    phraseBufferLock.lock()
    defer { phraseBufferLock.unlock() }
    var phrase = [UInt8](repeating: 0, count: 327)
    defer { phrase.withUnsafeMutableBytes { $0.baseAddress?.update(repeating: 0, count: $0.count) } }
    var length = phrase.count
    let status = phrase.withUnsafeMutableBufferPointer { buffer in
      nx_vault_copy_share_phrase(session, coordinate, buffer.baseAddress, &length)
    }
    guard status == NX_STATUS_OK, length == 327 else {
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(status.rawValue))
    }
    let secret = try NovaXSecretPhrase(sessionID: session, phrase)
    activePhraseBuffers.add(secret)
    return secret
  }

  static func restoreOriginalShares(_ phrases: inout [NovaXSecretPhrase], descriptor: String) throws -> UInt64 {
    phraseBufferLock.lock()
    defer { phraseBufferLock.unlock() }
    installLifecycleObserver()
    defer {
      for index in phrases.indices {
        phrases[index].wipe()
      }
    }
    guard descriptor == dictionaryDescriptor,
          phrases.count >= 2, phrases.count <= 255,
          phrases.allSatisfy({ $0.count == 327 }) else {
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(NX_STATUS_INVALID_ARGUMENT.rawValue))
    }
    let records = NSMutableData()
    for (index, phrase) in phrases.enumerated() {
      if index != 0 {
        var newline: UInt8 = 0x0A
        records.append(&newline, length: 1)
      }
      phrase.appendTo(records)
    }
    defer {
      if records.length > 0 {
        records.mutableBytes.assumingMemoryBound(to: UInt8.self)
          .update(repeating: 0, count: records.length)
        #if NOVAX_TESTING
        restoreRecordsZeroizationProbe?((0..<records.length).allSatisfy { records.bytes.assumingMemoryBound(to: UInt8.self)[$0] == 0 })
        #endif
      }
    }
    let descriptorBytes = Array(descriptor.utf8)
    var session: UInt64 = 0
    let status = descriptorBytes.withUnsafeBufferPointer { descriptorBuffer in
      nx_vault_restore_original_nxms_v2_phrases(
        descriptorBuffer.baseAddress, descriptorBuffer.count,
        records.bytes.assumingMemoryBound(to: UInt8.self), records.length, &session)
    }
    guard status == NX_STATUS_OK, session != 0 else {
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(status.rawValue))
    }
    return session
  }

  static func deriveAddress(session: UInt64, chain: UInt32, networkId: UInt32, accountIndex: UInt32) throws -> String {
    phraseBufferLock.lock()
    defer { phraseBufferLock.unlock() }
    var address = [UInt8](repeating: 0, count: 128)
    var length = address.count
    let status = address.withUnsafeMutableBufferPointer { buffer in
      nx_derive_address(session, chain, networkId, accountIndex, buffer.baseAddress, &length)
    }
    guard status == NX_STATUS_OK, length > 0, length < address.count else {
      address.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) }
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(status.rawValue))
    }
    let result = String(decoding: address[..<length], as: UTF8.self)
    address.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) }
    return result
  }

  /// Returns a fixed-layout public review record from the Rust EIP-1559 parser.
  /// The payload and record remain in native Swift memory; this is not a signing call.
  static func reviewEvmTransaction(
    session: UInt64, chain: UInt32, networkId: UInt64,
    accountIndex: UInt32, payload: Data
  ) throws -> Data {
    phraseBufferLock.lock()
    defer { phraseBufferLock.unlock() }
    guard !payload.isEmpty, payload.count <= 131072 else {
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(NX_STATUS_INVALID_ARGUMENT.rawValue))
    }
    var review = nx_transaction_review()
    let status = payload.withUnsafeBytes { bytes in
      nx_review_evm_eip1559(
        session, chain, networkId, accountIndex,
        bytes.bindMemory(to: UInt8.self).baseAddress, payload.count, &review)
    }
    guard status == NX_STATUS_OK else {
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(status.rawValue))
    }
    return withUnsafeBytes(of: &review) { Data($0) }
  }

  static func dispose(session: UInt64) throws {
    phraseBufferLock.lock()
    defer { phraseBufferLock.unlock() }
    wipePhraseBuffers(session: session)
    let status = nx_session_dispose(session)
    guard status == NX_STATUS_OK else {
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(status.rawValue))
    }
  }

  static func acknowledgeShareBackup(session: UInt64, coordinate: UInt8, phrase: NovaXSecretPhrase) throws {
    phraseBufferLock.lock()
    defer { phraseBufferLock.unlock() }
    let status = nx_vault_acknowledge_share_backup(session, coordinate)
    guard status == NX_STATUS_OK else {
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(status.rawValue))
    }
    phrase.wipe()
  }

  /// Call synchronously from the native app lifecycle when entering background.
  /// The Rust registry drops all roots and shares; next unlock requires original shares.
  static func lockAllSessions() throws {
    // Hold the same lock across phrase wiping and Rust session locking so a
    // concurrent phrase export/session creation cannot slip between the two.
    phraseBufferLock.lock()
    defer { phraseBufferLock.unlock() }
    for phrase in activePhraseBuffers.allObjects { phrase.wipe() }
    activePhraseBuffers.removeAllObjects()
    let status = nx_sessions_lock_all()
    guard status == NX_STATUS_OK else {
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(status.rawValue))
    }
  }

  /// Caller must hold phraseBufferLock while modifying the registry or Rust session.
  private static func wipePhraseBuffers(session: UInt64) {
    for phrase in activePhraseBuffers.allObjects where phrase.sessionID == session {
      phrase.wipe()
    }
  }

  static func lock(session: UInt64) throws {
    phraseBufferLock.lock()
    defer { phraseBufferLock.unlock() }
    wipePhraseBuffers(session: session)
    let status = nx_session_lock(session)
    guard status == NX_STATUS_OK else {
      throw NSError(domain: "NovaXVaultRustBridge", code: Int(status.rawValue))
    }
  }
}
