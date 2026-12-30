import test from "node:test";
import assert from "node:assert/strict";
import { evaluateTransaction, ShieldDecision } from "../src/index.js";

test("blocks an unparseable transaction", () => {
  assert.deepEqual(evaluateTransaction(null), {
    decision: ShieldDecision.BLOCK,
    reason: "unparseable_transaction"
  });
});

test("blocks incomplete transaction intent", () => {
  assert.equal(evaluateTransaction({ chain: "ethereum" }).decision, ShieldDecision.BLOCK);
});

test("does not silently allow a parsed transaction before confirmation", () => {
  assert.equal(
    evaluateTransaction({ chain: "ethereum", to: "0xabc", operation: "transfer" }).decision,
    ShieldDecision.WARN
  );
});
