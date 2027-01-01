# NovaX chain and token pages / issuer contract monitoring

## UI placement

- The wallet home remains a five-chain entry point.
- Receive and payment controls belong inside the selected chain or selected token page; they are not independent global destinations.
- A chain page owns that chain's aggregate asset summary and native-coin/Token list.
- A token detail page is scoped by both network ID and token ID. Its receive/payment controls and activity list must never mix another chain or token.
- Transaction history is empty/unavailable until a real indexer is connected. Do not insert sample transactions.
- The chain's total fiat value must remain unavailable until every supported asset balance and a trusted price source are connected. Do not present native balance as the total chain balance.

## USD₮ issuer registry (mainnet identifiers)

Source of truth: https://tether.to/en/supported-protocols/

| NovaX chain | Standard | Official mainnet identifier | NovaX testnet support |
| --- | --- | --- | --- |
| Ethereum | ERC-20 | 0xdAC17F958D2ee523a2206206994597C13D831ec7 | Not registered; do not use mainnet address on Sepolia |
| TRON | TRC-20 | TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t | Not registered; do not use mainnet address on Shasta |
| Solana | SPL token | Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB | Not registered; do not use mainnet address on Devnet |
| BNB Chain | — | No native USD₮ contract listed by Tether's current supported-protocol page | Do not label third-party wrapped tokens as Tether-issued USD₮ |
| Bitcoin | — | Native BTC is UTXO-based, not a smart-contract token; Omni USD₮ is a separate legacy protocol and is not included in this initial registry | No USD₮ support registered |

Native assets (ETH, BNB, TRX, BTC, SOL) do not have token contract addresses. The UI must say so instead of displaying a fabricated address.

## Monitoring and change control

The Tether contract monitor workflow checks the official issuer page every six hours and on manual dispatch. The checker compares issuer-published explorer identifiers with the pinned registry values. A difference or source fetch failure opens a single review issue.

The monitor intentionally does not rewrite contract addresses or deploy changes automatically. An issuer-page change must be reviewed against the issuer announcement and the relevant chain explorer before the registry is updated. This prevents a compromised page, parser error, or third-party token from silently replacing a trusted asset.

## Release blockers

- The displayed contract identifiers are mainnet-only reference metadata; the wallet currently targets Sepolia, BNB Testnet, TRON Shasta, Bitcoin Testnet and Solana Devnet.
- No testnet USDT contracts are assumed or fabricated.
- Live token balances, per-token on-chain history, trusted fiat valuation, and automatic production registry updates are not yet connected.
- Send remains disabled until the exact chain/token transaction is parsed, reviewed by NovaX Shield, natively signed, and test-broadcast acceptance is complete.
