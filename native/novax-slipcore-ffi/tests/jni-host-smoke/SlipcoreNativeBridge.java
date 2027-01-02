package expo.modules.novaxvaultkeyengine;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

public final class SlipcoreNativeBridge {
  static {
    System.loadLibrary("novax_slipcore_jni");
  }

  static native int abiVersion();
  static native boolean isAvailable();
  static native long createVaultNative(int threshold, int totalShares, int iterationExponent);
  static native long restoreVaultNative(byte[] phraseRecords);
  static native int shareCount(long session);
  static native byte[] copySharePhrase(long session, int shareIndex);
  static native void acknowledgeShareBackup(long session, int shareIndex);
  static native String deriveAddress(long session, int chain, int network, int accountIndex);
  static native void lockSession(long session);
  static native void lockAllSessions();
  static native void disposeSession(long session);

  private static void require(boolean value, String message) {
    if (!value) throw new AssertionError(message);
  }

  public static void main(String[] args) {
    require(abiVersion() == 1, "unexpected Slipcore ABI version");
    require(!isAvailable(), "production capability must remain fail-closed");

    long session = createVaultNative(2, 3, 1);
    require(session != 0, "opaque session creation failed");
    require(shareCount(session) == 3, "share count mismatch");

    byte[] first = copySharePhrase(session, 0);
    byte[] second = copySharePhrase(session, 1);
    try {
      String firstPhrase = new String(first, StandardCharsets.UTF_8);
      String secondPhrase = new String(second, StandardCharsets.UTF_8);
      require(firstPhrase.trim().split("\\s+").length == 33, "first share is not 33 words");
      require(secondPhrase.trim().split("\\s+").length == 33, "second share is not 33 words");

      acknowledgeShareBackup(session, 0);
      boolean reExportRejected = false;
      try {
        byte[] unexpected = copySharePhrase(session, 0);
        Arrays.fill(unexpected, (byte) 0);
      } catch (IllegalStateException expected) {
        reExportRejected = true;
      }
      require(reExportRejected, "acknowledged share was exportable again");

      byte[] records = (firstPhrase + "\n" + secondPhrase).getBytes(StandardCharsets.UTF_8);
      long restored = 0;
      try {
        restored = restoreVaultNative(records);
      } finally {
        Arrays.fill(records, (byte) 0);
      }
      require(restored != 0, "restore did not return an opaque handle");

      int[][] selectors = {
        {1, 1}, // Ethereum / Sepolia
        {2, 2}, // BNB / testnet
        {3, 3}, // TRON / Shasta
        {4, 4}, // Bitcoin / testnet
        {5, 5}  // Solana / Devnet
      };
      for (int[] selector : selectors) {
        String address = deriveAddress(restored, selector[0], selector[1], 0);
        require(address != null && !address.isEmpty(), "empty public address");
      }

      disposeSession(restored);
      boolean staleRejected = false;
      try {
        shareCount(restored);
      } catch (IllegalStateException expected) {
        staleRejected = true;
      }
      require(staleRejected, "disposed handle remained usable");
    } finally {
      Arrays.fill(first, (byte) 0);
      Arrays.fill(second, (byte) 0);
      lockSession(session);
      disposeSession(session);
    }

    System.out.println("Slipcore JNI create/export/ack/restore/five-chain-address/lock smoke: PASS");
  }
}
