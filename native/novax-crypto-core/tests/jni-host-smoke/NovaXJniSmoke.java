package expo.modules.novaxvaultkeyengine;
public final class NovaXJniSmoke {
  public static void main(String[] args) {
    NativeVaultRustBridge bridge = new NativeVaultRustBridge();
    long original = bridge.createShares(2, 3);
    if (original == 0) throw new AssertionError("Rust createShares failed");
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
