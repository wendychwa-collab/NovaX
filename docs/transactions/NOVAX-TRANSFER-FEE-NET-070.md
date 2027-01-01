# NovaX 0.7% Transfer Fee — Net-Deduction Policy

Status: product policy decision; implementation and deployment remain gated.
Policy ID: `novax-transfer-fee-net-070-v1`
Rate: 70 basis points (0.7%).

## 1. User-visible meaning

The 0.7% NovaX service fee is deducted from the gross transfer amount. It is not added on top of the amount entered by the sender.

For a gross transfer value of USD 1,000:
- NovaX service fee: USD 7 equivalent.
- Recipient net value: USD 993 equivalent.
- Network gas / miner / resource fee: separate and payable by the sender.

The confirmation screen must distinguish:
1. Gross transfer amount (the amount entered by the sender).
2. NovaX service fee and the asset-denominated fee quantity.
3. Net amount sent to the recipient.
4. Network fee estimate, clearly separate from the NovaX fee.
5. Price source, quote timestamp, quote expiry, asset contract / mint and network.

Never label the gross amount as the recipient's net amount.

## 2. Fee arithmetic

Let:
- (G) be the gross transfer quantity in the selected asset's smallest units.
- (P) be a verified USD price per whole token.
- (D) be the token decimals.
- (r = 70 / 10{,}000).

The target fee in USD is (G / 10^D \times P \times r).
The fee quantity is converted back to the selected asset's smallest units using the approved rounding rule. The recipient net quantity is (G - F).

Implementation must use integer / fixed-point arithmetic only; no binary floating point. The fee must be rounded upward to the smallest unit when a nonzero fee would otherwise round down to zero. Reject a transfer if (F >= G), if the quote is missing/stale/invalid, or if the asset fails NovaX transfer-eligibility checks. The final rounding and quote freshness limits must be pinned in code and test vectors before production.

Example for a USD-pegged asset with six decimals:
- Gross: 1,000.000000 units
- Service fee: 7.000000 units
- Recipient net: 993.000000 units
- Network fee: separate, in the chain's required fee asset.

For volatile tokens, the same-asset fee is the token quantity whose verified USD value is 0.7% of the gross transfer's verified USD value. No unverified token name, symbol, logo, or self-reported price may be used as the quote.

## 3. Transaction integrity binding

The native Rust review model and one-time authorization must bind all of:
- fee policy ID and exact rate;
- gross quantity and asset identity;
- fee quantity and fee asset identity;
- recipient net quantity and recipient;
- fee collector destination;
- verified quote value, source identifier, quote timestamp and expiry;
- chain, network, token contract / mint, token decimals;
- network fee estimate and its fee asset;
- exact chain-specific transaction payload / signing digest.

Any change to any bound field invalidates the authorization and requires a fresh native review and user confirmation. The native signer must reparse the original payload and verify that the fee and net outputs exactly match the displayed review.

## 4. Chain-specific collection constraint

A net-deduction policy requires the fee and recipient outputs to be routed atomically, or the UI must explicitly disclose and safely handle any non-atomic sequence. A simple single-recipient EOA transfer cannot, by itself, pay both the recipient and a NovaX fee collector.

Required design work by chain:
- Ethereum / BNB: evaluate an audited, narrowly scoped batch / smart-account route for native and ERC-20 transfers. Do not silently substitute an unreviewed fee-splitting contract or make an extra hidden transfer.
- TRON: evaluate an atomic multi-action / smart-account route for TRX and TRC-20; validate energy, bandwidth and failure semantics.
- Bitcoin: represent recipient and fee collector as separate outputs in the same PSBT, with exact UTXO and change accounting.
- Solana: use explicit native / SPL token transfer instructions in one message, with recipient and fee collector outputs and strict account/program validation.

No production fee collection contract, program, or collector address is defined by this document. Those must be separately reviewed, configured and tested. If an atomic route is unavailable for an asset/network, do not claim that the net-deduction fee is supported there.

## 5. Asset eligibility

The fee must be denominated in the transferred asset only when that asset has:
- a verified chain + network + contract / mint identity;
- a trusted, sufficiently fresh market quote;
- sufficient liquidity under the NovaX eligibility policy;
- no unresolved counterfeit / impersonation or prohibited-token flags;
- supported precision and deterministic fee arithmetic.

Low-liquidity, fake, unpriced, or otherwise ineligible tokens cannot be used to pay the NovaX fee and cannot bypass ordinary transfer eligibility checks. A token being technically parseable does not make it economically eligible.

## 6. Failure behavior

Fail closed before signing if:
- fee destination or policy version is missing;
- quote is stale, unavailable, manipulated, or outside configured bounds;
- gross amount is too small to calculate a valid fee;
- fee is greater than or equal to gross amount;
- fee and net outputs cannot be encoded atomically under the supported chain route;
- payload, displayed review, authorization, or final reparse disagree.

Shield remains advisory. Fee arithmetic, output routing, asset eligibility and payload integrity are native mandatory checks.

## 7. Acceptance tests

For every supported chain and token standard:
- USD 1,000 gross at a USD 1 price produces fee USD 7 and recipient net USD 993.
- Gas / miner / resource fee is shown separately and is not included in the 0.7% base.
- Decimal edge cases, minimum units, rounding, stale quotes, quote changes and overflow are tested.
- Recipient, fee collector, amount, fee, token identity, network, quote and policy mutations invalidate authorization.
- Reparse and signed-payload verification prove that the actual outputs equal the review.
- Failed or partial collection cannot silently debit the sender or misrepresent the recipient amount.

This document freezes the user's net-deduction intent. It does not assert that the current native signer supports fee collection. The signer remains disabled until the per-chain implementation and tests pass.
