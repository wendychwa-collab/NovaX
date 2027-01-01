package expo.modules.novaxvaultkeyengine;
public final class NativeVaultRustBridge {
  static {
    System.loadLibrary("novax_vault_jni");
  }
  public native long createShares(int threshold, int totalShares);
  public native byte[] copySharePhrase(long session, int coordinate);
  public native long restoreOriginalShares(String descriptor, byte[][] phrases);
  public native String deriveAddress(long session, int chain, int networkId, int accountIndex);
  public native byte[] reviewEvmTransaction(long session, int chain, long networkId, int accountIndex, byte[] payload);
  public native boolean disposeSession(long session);
  public native boolean acknowledgeShareBackup(long session, int coordinate);
  public native boolean lockSession(long session);
  public native boolean lockAllSessions();
}
