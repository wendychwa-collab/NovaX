package expo.modules.novaxvaultkeyengine;
public final class NovaXJniSmoke {
  public static void main(String[] args) {
    NativeVaultRustBridge bridge = new NativeVaultRustBridge();
    long original = bridge.createShares(2, 3);
    if (original == 0) throw new AssertionError("Rust createShares failed");
    String eth = bridge.deriveAddress(original, 1, 1, 0);
    String bnb = bridge.deriveAddress(original, 2, 2, 0);
    String tron = bridge.deriveAddress(original, 3, 3, 0);
    String bitcoin = bridge.deriveAddress(original, 4, 4, 0);
    String solana = bridge.deriveAddress(original, 5, 5, 0);
    if (eth == null || !eth.equals(bnb) || eth.length() != 42)
      throw new AssertionError("ETH/BNB Scheme A derivation mismatch");
    if (tron == null || !tron.startsWith("T") || bitcoin == null || !bitcoin.startsWith("tb1q"))
      throw new AssertionError("TRON/Bitcoin testnet derivation failed");
    if (solana == null || solana.length() < 32 || solana.length() > 44)
      throw new AssertionError("Solana Devnet derivation failed");
    if (bridge.deriveAddress(original, 1, 2, 0) != null)
      throw new AssertionError("Wrong network selector was accepted");
    byte[] evmTx = new byte[] {
      0x02, (byte)0xea, (byte)0x83, (byte)0xaa, 0x36, (byte)0xa7, (byte)0x80,
      (byte)0x84, 0x3b, (byte)0x9a, (byte)0xca, 0x00,
      (byte)0x84, 0x77, 0x35, (byte)0x94, 0x00, (byte)0x82, 0x52, 0x08, (byte)0x94,
      (byte)0x11, (byte)0x11, (byte)0x11, (byte)0x11, (byte)0x11,
      (byte)0x11, (byte)0x11, (byte)0x11, (byte)0x11, (byte)0x11,
      (byte)0x11, (byte)0x11, (byte)0x11, (byte)0x11, (byte)0x11,
      (byte)0x11, (byte)0x11, (byte)0x11, (byte)0x11, (byte)0x11,
      0x01, (byte)0x80, (byte)0xc0
    };
    byte[] review = bridge.reviewEvmTransaction(original, 1, 11155111L, 0, evmTx);
    if (review == null || review.length < 300)
      throw new AssertionError("Rust EVM transaction review ABI failed");
    if (bridge.reviewEvmTransaction(original, 2, 11155111L, 0, evmTx) != null)
      throw new AssertionError("Wrong EVM network was accepted");

    byte[] first = bridge.copySharePhrase(original, 1);
    if (first == null || first.length != 327)
      throw new AssertionError("Rust first phrase export failed");
    if (!bridge.acknowledgeShareBackup(original, 1))
      throw new AssertionError("Rust share backup acknowledgement failed");
    if (bridge.copySharePhrase(original, 1) != null)
      throw new AssertionError("Acknowledged share phrase was exported again");
    byte[] second = bridge.copySharePhrase(original, 2);
    if (second == null || second.length != 327)
      throw new AssertionError("Rust second phrase export failed");
    long restored = bridge.restoreOriginalShares("NXMS2/novax-nxms2-en-2048-v3", new byte[][] { first, second });
    if (restored == 0) throw new AssertionError("Rust phrase restore failed");
    if (!eth.equals(bridge.deriveAddress(restored, 1, 1, 0)) ||
        !bnb.equals(bridge.deriveAddress(restored, 2, 2, 0)) ||
        !tron.equals(bridge.deriveAddress(restored, 3, 3, 0)) ||
        !bitcoin.equals(bridge.deriveAddress(restored, 4, 4, 0)) ||
        !solana.equals(bridge.deriveAddress(restored, 5, 5, 0)))
      throw new AssertionError("Five-chain addresses changed after Vault recovery");
    if (!allZero(first) || !allZero(second))
      throw new AssertionError("JNI did not clear caller-owned phrase arrays");
    if (!bridge.disposeSession(original) || !bridge.disposeSession(restored))
      throw new AssertionError("Rust session dispose failed");
    long lockProbe = bridge.createShares(2, 2);
    if (lockProbe == 0 || !bridge.lockAllSessions())
      throw new AssertionError("Rust background lock-all failed");
    if (bridge.disposeSession(lockProbe))
      throw new AssertionError("Locked session remained accessible");
    if (bridge.disposeSession(restored))
      throw new AssertionError("Repeated dispose unexpectedly succeeded");
  }
  private static boolean allZero(byte[] value) {
    for (byte b : value) if (b != 0) return false;
    return true;
  }
}
