/**
 * NovaX Shield policy baseline.
 * Unknown or unparsable transaction intents are denied by default.
 */
export const ShieldDecision = Object.freeze({
  ALLOW: "allow",
  WARN: "warn",
  BLOCK: "block"
});

export function evaluateTransaction(intent) {
  if (!intent || typeof intent !== "object") {
    return { decision: ShieldDecision.BLOCK, reason: "unparseable_transaction" };
  }
  const required = ["chain", "to", "operation"];
  if (required.some((key) => typeof intent[key] !== "string" || !intent[key].trim())) {
    return { decision: ShieldDecision.BLOCK, reason: "incomplete_transaction_intent" };
  }
  if (intent.chain === "unknown" || intent.operation === "unknown") {
    return { decision: ShieldDecision.BLOCK, reason: "unknown_chain_or_operation" };
  }
  return { decision: ShieldDecision.WARN, reason: "requires_user_confirmation" };
}
