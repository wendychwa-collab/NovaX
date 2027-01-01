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
    byte[] first = bridge.copySharePhrase(original, 1);
    byte[] second = bridge.copySharePhrase(original, 2);
    if (first == null || second == null || first.length != 327 || second.length != 327)
      throw new AssertionError("Rust phrase export failed");
    long restored = bridge.restoreOriginalShares(new byte[][] { first, second });
    if (restored == 0) throw new AssertionError("Rust phrase restore failed");
    if (!allZero(first) || !allZero(second))
      throw new AssertionError("JNI did not clear caller-owned phrase arrays");
    if (!bridge.disposeSession(original) || !bridge.disposeSession(restored))
      throw new AssertionError("Rust session dispose failed");
    if (bridge.disposeSession(restored))
      throw new AssertionError("Repeated dispose unexpectedly succeeded");
  }
  private static boolean allZero(byte[] value) {
    for (byte b : value) if (b != 0) return false;
    return true;
  }
}
