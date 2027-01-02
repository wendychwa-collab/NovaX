import Foundation
import Darwin
import Dispatch

@main
struct SlipcoreSwiftSmoke {
  static func countWords(_ buffer: UnsafeBufferPointer<UInt8>) -> Int {
    var count = 0
    var inside = false
    for byte in buffer {
      let whitespace = byte == 0x20 || byte == 0x09 || byte == 0x0A || byte == 0x0D
      if !whitespace && !inside { count += 1 }
      inside = !whitespace
    }
    return count
  }

  static func main() {
    precondition(!NovaXSlipcoreNativeBridge.isAvailable,
                 "production capability must remain fail-closed")

    let completed = DispatchSemaphore(value: 0)
    DispatchQueue.global(qos: .userInitiated).async {
      do {
        let session = try NovaXSlipcoreNativeBridge.createVault(
          threshold: 2, totalShares: 3, iterationExponent: 1
        )
        let shareCount = try NovaXSlipcoreNativeBridge.shareCount(session: session)
        precondition(shareCount == 3)
        let originalVaultID = try NovaXSlipcoreNativeBridge.vaultId(session: session)
        let originalThreshold = try NovaXSlipcoreNativeBridge.vaultMemberThreshold(session: session)
        precondition(originalThreshold == 2, "created Vault must retain its SLIP-0039 Member threshold")
        guard let originalIssuedTotalShares = try NovaXSlipcoreNativeBridge.issuedTotalShares(session: session) else {
          preconditionFailure("created Vault must report original N")
        }
        precondition(originalIssuedTotalShares == UInt8(3), "created Vault must report original N")
        let originalBackupIdentifier = try NovaXSlipcoreNativeBridge.backupIdentifier(session: session)
        precondition(originalBackupIdentifier < 32768, "backup identifier must be standard 15-bit metadata")
        precondition(originalVaultID.range(of: "^[0-9a-f]{32}$", options: .regularExpression) != nil)
        let independent = try NovaXSlipcoreNativeBridge.createVault(
          threshold: 2, totalShares: 3, iterationExponent: 1
        )
        let independentVaultID = try NovaXSlipcoreNativeBridge.vaultId(session: independent)
        precondition(independentVaultID != originalVaultID,
                     "independent Vault roots must have different IDs")
        try NovaXSlipcoreNativeBridge.disposeSession(session: independent)

        let first = try NovaXSlipcoreNativeBridge.copySharePhrase(session: session, shareIndex: 0)
        let second = try NovaXSlipcoreNativeBridge.copySharePhrase(session: session, shareIndex: 1)
        let records = NSMutableData()
        defer {
          if records.length > 0 {
            records.mutableBytes.assumingMemoryBound(to: UInt8.self)
              .update(repeating: 0, count: records.length)
          }
          first.wipe()
          second.wipe()
        }

        let firstWordCount = first.withBytes { Self.countWords($0) }
        let secondWordCount = second.withBytes { Self.countWords($0) }
        precondition(firstWordCount == 33 && secondWordCount == 33,
                     "native phrase buffer must hold exactly 33 words")

        first.appendTo(records)
        var newline: UInt8 = 0x0A
        withUnsafePointer(to: &newline) { records.append($0, length: 1) }
        second.appendTo(records)

        try NovaXSlipcoreNativeBridge.acknowledgeShareBackup(
          session: session, shareIndex: 0
        )
        precondition(first.withBytes { $0.allSatisfy { $0 == 0 } },
                     "acknowledged phrase buffer was not wiped")

        var input = [UInt8](repeating: 0, count: records.length)
        input.withUnsafeMutableBytes { output in
          if let base = output.baseAddress, output.count > 0 {
            records.getBytes(base, length: output.count)
          }
        }
        let restored = try NovaXSlipcoreNativeBridge.restoreVault(records: &input)
        precondition(input.allSatisfy { $0 == 0 },
                     "restore input buffer was not wiped")
        let restoredVaultID = try NovaXSlipcoreNativeBridge.vaultId(session: restored)
        let restoredThreshold = try NovaXSlipcoreNativeBridge.vaultMemberThreshold(session: restored)
        precondition(restoredThreshold == originalThreshold, "restored Vault must preserve its SLIP-0039 Member threshold")
        let restoredIssuedTotalShares = try NovaXSlipcoreNativeBridge.issuedTotalShares(session: restored)
        precondition(restoredIssuedTotalShares == nil, "recovered N must remain explicitly unknown")
        let restoredBackupIdentifier = try NovaXSlipcoreNativeBridge.backupIdentifier(session: restored)
        precondition(restoredBackupIdentifier == originalBackupIdentifier, "recovery must preserve the backup identifier")
        precondition(restoredVaultID == originalVaultID,
                     "restored shares must reproduce the original Vault ID")

        let selectors: [(UInt32, UInt32)] = [
          (1, 1), // Ethereum / Sepolia
          (2, 2), // BNB / testnet
          (3, 3), // TRON / Shasta
          (4, 4), // Bitcoin / testnet
          (5, 5)  // Solana / Devnet
        ]
        for (chain, network) in selectors {
          let address = try NovaXSlipcoreNativeBridge.deriveAddress(
            session: restored, chain: chain, network: network, accountIndex: 0
          )
          precondition(!address.isEmpty, "empty public address result")
        }

        try NovaXSlipcoreNativeBridge.disposeSession(session: restored)
        try NovaXSlipcoreNativeBridge.disposeSession(session: session)

        try NovaXSlipcoreNativeBridge.appWillResignActive()
        var inactiveRejected = false
        do {
          _ = try NovaXSlipcoreNativeBridge.createVault(
            threshold: 2, totalShares: 3, iterationExponent: 1
          )
        } catch let error as NSError {
          inactiveRejected = error.code == Int(SLIPCORE_STATUS_APP_INACTIVE.rawValue)
        }
        precondition(inactiveRejected, "Vault creation remained available while app inactive")
        try NovaXSlipcoreNativeBridge.appDidBecomeActive()
        let resumed = try NovaXSlipcoreNativeBridge.createVault(
          threshold: 2, totalShares: 3, iterationExponent: 1
        )
        try NovaXSlipcoreNativeBridge.disposeSession(session: resumed)

        print("Slipcore Swift create/export/restore/five-chain-address/lifecycle smoke: PASS")
      } catch {
        fputs("Slipcore Swift smoke failed: \(error)\n", stderr)
        exit(1)
      }
      completed.signal()
    }
    completed.wait()
  }
}
