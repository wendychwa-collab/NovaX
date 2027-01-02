package expo.modules.novaxvaultkeyengine;

import java.util.Arrays;

public final class SlipcoreNativeBridge {
  static {
    System.loadLibrary("novax_slipcore_jni");
  }

  static native int abiVersion();
  static native boolean isAvailable();
  static native String vaultId(long session);
  static native int vaultMemberThreshold(long session);
  static native int vaultIssuedTotalShares(long session);
  static native int vaultBackupIdentifier(long session);
  static native long createVaultNative(int threshold, int totalShares, int iterationExponent);
  static native long restoreVaultNative(byte[] phraseRecords);
  static native int shareCount(long session);
  static native byte[] copySharePhraseNative(long session, int shareIndex);
  static native void acknowledgeShareBackupNative(long session, int shareIndex);
  static native String deriveAddress(long session, int chain, int network, int accountIndex);
  static native void lockSessionNative(long session);
  static native void lockAllSessionsNative();
  static native void disposeSessionNative(long session);
  static native void appWillResignActiveNative();
  static native void appDidBecomeActiveNative();

  private static void require(boolean value, String message) {
    if (!value) throw new AssertionError(message);
  }

  private static int countWords(byte[] bytes) {
    int count = 0;
    boolean inside = false;
    for (byte value : bytes) {
      boolean whitespace = value == 0x20 || value == 0x09 || value == 0x0A ||
          value == 0x0D;
      if (!whitespace && !inside) count++;
      inside = !whitespace;
    }
    return count;
  }

  public static void main(String[] args) {
    require(abiVersion() == 1, "unexpected Slipcore ABI version");
    require(!isAvailable(), "production capability must remain fail-closed");

    long session = createVaultNative(2, 3, 1);
    require(session > 0, "opaque session must fit positive Java Long");
    String originalVaultId = vaultId(session);
    require(vaultMemberThreshold(session) == 2, "created Vault must retain its standard Member threshold");
    require(vaultIssuedTotalShares(session) == 3, "native Vault Core must report original issuance N");
    int originalBackupIdentifier = vaultBackupIdentifier(session);
    require(originalBackupIdentifier >= 0 && originalBackupIdentifier < 32768, "backup identifier must be standard 15-bit metadata");
    require(originalVaultId.matches("[0-9a-f]{32}"), "Vault ID must be 16-byte lowercase hex");
    long independent = createVaultNative(2, 3, 1);
    require(!vaultId(independent).equals(originalVaultId), "independent Vault roots must have different IDs");
    disposeSessionNative(independent);
    require(shareCount(session) == 3, "share count mismatch");

    byte[] first = copySharePhraseNative(session, 0);
    byte[] second = copySharePhraseNative(session, 1);
    try {
      require(countWords(first) == 33, "first share is not 33 words");
      require(countWords(second) == 33, "second share is not 33 words");

      acknowledgeShareBackupNative(session, 0);
      boolean reExportRejected = false;
      try {
        byte[] unexpected = copySharePhraseNative(session, 0);
        Arrays.fill(unexpected, (byte) 0);
      } catch (IllegalStateException expected) {
        reExportRejected = true;
      }
      require(reExportRejected, "acknowledged share was exportable again");

      byte[] records = new byte[first.length + 1 + second.length];
      System.arraycopy(first, 0, records, 0, first.length);
      records[first.length] = (byte) 0x0A;
      System.arraycopy(second, 0, records, first.length + 1, second.length);
      long restored = 0;
      try {
        restored = restoreVaultNative(records);
      } finally {
        Arrays.fill(records, (byte) 0);
      }
      require(restored > 0, "restored opaque handle must fit positive Java Long");
      require(vaultId(restored).equals(originalVaultId), "restored shares must reproduce the original Vault ID");
      require(vaultMemberThreshold(restored) == 2, "restored shares must preserve the original Member threshold");
      require(vaultIssuedTotalShares(restored) == 0, "recovered N must remain explicitly unknown");
      require(vaultBackupIdentifier(restored) == originalBackupIdentifier, "recovery must preserve the standard backup identifier");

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

      disposeSessionNative(restored);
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
      disposeSessionNative(session);
    }

    appWillResignActiveNative();
    boolean inactiveRejected = false;
    try {
      createVaultNative(2, 3, 1);
    } catch (IllegalStateException expected) {
      inactiveRejected = true;
    }
    require(inactiveRejected, "Vault creation remained available while app inactive");
    appDidBecomeActiveNative();
    long resumed = createVaultNative(2, 3, 1);
    require(resumed != 0, "Vault creation did not resume after app became active");
    disposeSessionNative(resumed);

    System.out.println("Slipcore JNI create/export/restore/five-chain-address/lifecycle smoke: PASS");
  }
}
