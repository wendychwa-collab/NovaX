# NovaX 五鏈 Vault 整合驗收矩陣

狀態：驗收規格已建立；不是五鏈已整合、已通過測試或已完成 Testnet 轉帳的聲明。

## 1. 鏈與測試網設定

| 鏈 | 公開測試網建議 | 地址／派生驗收重點 | 狀態 |
|---|---|---|---|
| Ethereum | Sepolia | EVM secp256k1；chain ID 11155111；地址 checksum 與 account index | 待執行 |
| BNB Smart Chain | BNB Chain Testnet | EVM secp256k1；chain ID 97；與 ETH 同 derivation profile 但網路域不同 | 待執行 |
| TRON | Nile Testnet | secp256k1；TRON 地址 Base58Check／前綴與 TRON transaction protobuf | 待執行 |
| Bitcoin | Signet 或 Testnet | BIP84 native SegWit；test coin type 1；地址校驗與 UTXO／PSBT | 待執行 |
| Solana | Devnet | SLIP-0010 Ed25519；Solana address/base58；message／transaction signing | 待執行 |

網路設定、RPC endpoint 與 chain identifier 必須固定於測試配置並記錄。不得把 ETH／BNB 相同地址視為相同網路或相同授權域。

## 2. 分層測試定義

- **單元測試（UT）**：純函式／Rust 核心測試，例如 derivation、address encoding、transaction parser、fee arithmetic、signature verification、Shamir。無真實網路依賴。
- **整合測試（IT）**：Rust core + Android JNI／C ABI 或 iOS Swift FFI + mock/staging RPC；驗證跨層資料契約、錯誤處理與不洩漏秘密。
- **實際 Testnet 轉帳（TT）**：使用明確標記的測試資產與 faucet 資金，在公開測試網簽名、廣播、查詢確認；必須記錄 txid、network、時間、confirmation evidence。不能以 mock RPC、單元測試或「廣播 API 回傳成功」代替。

## 3. 五鏈驗收矩陣

| 功能 | ETH | BNB | TRON | BTC | SOL |
|---|---|---|---|---|---|
| Vault 地址派生 | UT + IT | UT + IT | UT + IT | UT + IT | UT + IT |
| 地址格式／checksum | UT | UT | UT | UT | UT |
| 餘額查詢 | IT + TT RPC | IT + TT RPC | IT + TT RPC | IT + TT RPC | IT + TT RPC |
| 手續費估算 | UT + IT | UT + IT | UT + IT | UT + IT | UT + IT |
| unsigned tx 建構 | UT + IT | UT + IT | UT + IT | UT + IT | UT + IT |
| 簽名前解析／審查 | UT + IT | UT + IT | UT + IT | UT + IT | UT + IT |
| native signing | KAT + UT | KAT + UT | KAT + UT | KAT + UT | KAT + UT |
| 獨立簽名驗證 | UT | UT | UT | UT | UT |
| 廣播 | IT + TT | IT + TT | IT + TT | IT + TT | IT + TT |
| 確認／狀態追蹤 | IT + TT | IT + TT | IT + TT | IT + TT | IT + TT |
| 跨設備恢復地址比對 | IT | IT | IT | IT | IT |

## 4. 每鏈正向／反向／邊界／異常案例

每條鏈都必須執行下列類型，不可只測 happy path：

- 正向：正確 Vault、正確 account index、正確 network、有效費用與有效接收地址；預期地址與獨立 reference vector 一致，交易可被解析／驗證。
- 反向：錯 chain/network、錯 address prefix、錯 signer、錯 account index、錯 token/contract、錯 recent blockhash／nonce／UTXO；預期拒絕或明確標示 stale。
- 邊界：零值、最小單位、最大支援整數、費用接近／超過餘額、最大輸入長度、空 calldata／memo、最大 UTXO／account keys；預期無溢位、無截斷、無錯誤簽名。
- 異常：畸形 RPC、超時、斷網、重複廣播、節點回傳錯誤 chain ID、交易被替換／未確認／reorg；預期狀態保持安全，不盲目重簽、不重放授權。
- 授權後 mutation：修改 recipient、amount、contract、spender、allowance、chain/network、fee、nonce／recent blockhash／UTXO inputs 或 calldata；預期拒簽且不產生 signed envelope。

## 5. 五鏈跨設備恢復一致性

1. 在設備 A 建立 Vault，記錄五鏈公開地址、Vault generation、derivation profile、account index 與測試 fixture ID。公開地址可安全保存；不得保存 root/share/private key。
2. 在隔離設備 B 清空 App 狀態，使用同一 Vault 原始 k 份 shares 恢復。
3. 重新派生 ETH、BNB、TRON、BTC、SOL 地址。
4. 對每條鏈逐字節／標準化格式比對地址；EVM 地址採明確 checksum normalization，但仍比對底層 20-byte address。
5. 驗證 account index、network profile 與地址路徑一致；不能只比較 ETH/BNB。
6. 任一鏈不一致即整體恢復驗收失敗；停止簽名與 Testnet 轉帳，保留不含秘密的錯誤證據。
7. 確認恢復後交易簽名仍可由獨立公鑰驗證，且授權仍需重新建立，舊設備 session／授權不得跨設備遷移。

## 6. Testnet 轉帳證據要求

每條鏈至少記錄：
- 測試網名稱、chain/network ID、RPC provider 與 endpoint 類型（不記錄 API secret）。
- 測試地址、資產、decimals、測試金額、費用估算與實際費用。
- app/core commit SHA、build fingerprint、測試設備、時間。
- unsigned payload digest、signed tx hash／txid、廣播回應、區塊高度／slot／block hash、確認狀態。
- 獨立查詢來源與確認數／finality 判定。
- 僅保存公開交易資料；不保存秘密或可恢復資料。

## 7. 通過門檻與狀態標籤

狀態只能使用：Not Started、Implemented、Unit Passed、Integration Passed、Testnet Transfer Passed、Blocked、Failed。不可把 UT 通過描述為整合通過，也不可把 mock broadcast 描述為 Testnet 轉帳。
- 五鏈地址 KAT 全部通過。
- 五鏈跨設備恢復地址完全一致。
- 每鏈正向、反向、邊界、異常案例全部有結果。
- 每鏈至少一筆可獨立查詢的 Testnet 轉帳與確認證據，另需失敗／拒絕案例。
- 任一錯鏈、錯地址、授權後變更或 signer mismatch 可產生簽名 envelope：Critical，整體 gate 失敗。
- 目前狀態：矩陣與證據要求已定義；各鏈實際整合與 Testnet 轉帳均未由本文證明。