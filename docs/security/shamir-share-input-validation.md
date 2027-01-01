# Shamir share input validation

NovaX treats every recovered share as hostile input. Before a share is passed to
`shamir-secret-sharing.combine`, the caller must validate all of the following:

- The decoded payload has the exact expected byte length.
- Its Shamir x-coordinate is in the inclusive range 1..255 (GF(256)); zero is forbidden.
  The coordinate is a field element selected by the Shamir implementation and is
  not required to equal an ordinal in 1..n.
- The x-coordinate equals the share index in the authenticated descriptor.
- Every supplied share belongs to the same original Vault share set, scheme,
  version, threshold, and total-share count.
- Share coordinates are unique, and the original threshold is met.
- A failed check aborts the whole recovery operation; no partial root or fallback
  to ordinary BIP-39 recovery is permitted.

The JavaScript create/restore path currently performs these checks and includes
regression coverage for a zero x-coordinate and a zero descriptor index. The
Kotlin and Swift modules are still fail-closed registration scaffolds. They must
independently implement the same validation before invoking any native Shamir
combine routine; JavaScript validation is not a substitute for native checks.

Do not infer that the Shamir dependency itself enforces the nonzero-coordinate
invariant. Its caller is responsible for validating the coordinate before
combination. Native implementations must also wipe temporary share buffers on
all error paths where the platform permits reliable zeroization.
