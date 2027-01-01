# NovaX Vault 全生命週期安全威脅模型

狀態：設計基線／待實作驗證。本文不是安全審計通過聲明。

## 1. 安全邊界與不可妥協規則

- NovaX 是 Vault-only。Vault 使用 NXMS V2、NovaX 專屬 wordlist 與原始 Shamir k-of-n shares。
- 恢復只能使用同一 Vault、同一組原始 shares，且達到建立時設定的 k-of-n 門檻。
- **禁止**普通 BIP39 助記詞、雲端備份、管理員重置、客服介入、帳戶密碼、三段式交易密碼、裝置金鑰或其他替代路徑恢復 Vault。
- 三段式密碼只授權單筆交易，不是 Vault 解鎖、root 重建或恢復憑證。
- Root、share、mnemonic、私鑰、派生中間值、重建緩衝區與授權秘密不得進入 JS/WDK、RPC/API、Analytics、Crash Report、Log 或雲端儲存。
- Android/iOS 共用同一 Rust 核心；平台層只持有最短生命週期的 opaque handle／必要狀態，不自行重建秘密。
- 任何驗證失敗、資料不完整、程序中斷或狀態不明均 fail-closed；不得降級到替代恢復或軟體簽名路徑。

## 2. 資產、信任邊界與威脅假設

| 資產 | 機密性／完整性目標 | 不可信邊界 |
|---|---|---|
| Vault root、Shamir shares | 不可外洩、不可被替換 | UI、剪貼簿、OS 備份、檔案分享、雲端 |
| NXMS V2 mnemonic/index | 防止讀取、重排、截斷、版本混淆 | 輸入法、截圖、螢幕錄影、惡意 App |
| 派生私鑰與中間值 | 僅 native 短暫存在 | JNI/Swift bridge、記憶體 dump、crash |
| 交易授權狀態 | 單筆、綁定交易摘要、短時效、一次性 | UI 改單、重放、背景恢復、RPC 回應 |
| 鏈資料與交易內容 | 可驗證來源、鏈／網路／合約綁定 | RPC 節點、索引器、代幣 metadata |

威脅假設包括：惡意或被入侵的 RPC、惡意 DApp／deep link、覆蓋層與剪貼簿監控、root/jailbreak 或除錯環境、惡意套件／供應鏈污染、程序崩潰、裝置遺失、share 拍照／抄錄、重放與交易替換。不能宣稱能在已完全控制的 OS 上保證秘密絕不被讀取；此類環境應降低暴露並明確提示風險。

## 3. 全生命週期威脅與控制

| 階段 | 秘密暴露風險 | 必要控制 | 主要驗收 |
|---|---|---|---|
| 建立 | RNG 弱、root 出現在 log／heap、重複 seed、錯誤 wordlist | OS CSPRNG；版本／長度／checksum 驗證；native 生成；敏感 buffer zeroize | RNG 注入失敗測試；重複／格式／checksum 負測試；log 掃描 |
| 分片 | Shamir 演算法錯誤、share index 重複、k/n 混淆、share 同時顯示 | GF(256) 參數固定；share 完整性承諾；每頁僅一份；禁止 UI 批量列出 | k-1 不可恢復；k 可恢復；重複 index、跨組 share、錯誤承諾拒絕 |
| 備份 | 截圖、剪貼簿、系統分享、鍵盤快取、背景縮圖、旁觀者 | 預設遮罩；手動暫時顯示；離頁／背景／閒置自動遮罩；禁止自動複製／分享；每份獨立確認 | 截圖／剪貼簿／背景／閒置測試；未確認不得完成 |
| 恢復 | 混用不同 Vault shares、低於門檻、錯誤 wordlist 版本、替代恢復後門 | 僅原始同組 shares；驗證 share set／版本／承諾／門檻；無 fallback | k-1、跨組、錯誤版本、BIP39、密碼、管理員、雲端均拒絕 |
| 解鎖 | root 長期駐留、背景仍可用、重放 session、側通道 | 最小化明文生命週期；短時 session；背景／逾時鎖定；native 狀態機 | 背景、逾時、程序重啟後 handle 無效；不得從快取恢復 |
| 日常簽名 | 私鑰外傳、交易替換、授權重放、錯鏈、錯合約 | native 派生與簽名；授權綁定 digest／chain／network／account／fee；一次性與短時效；簽名前重新解析 | 修改任何已確認欄位均拒簽且不產生 signed envelope |
| 銷毀 | 殘留 heap／快取／備份、刪除後仍可簽名 | native 清零；刪除本機密文／session；撤銷 handle；OS 備份排除 | 銷毀後 handle／簽名／恢復快取均不可用；記憶體與檔案檢查 |

## 4. 攻擊情境與驗收案例

1. **BIP39 替代恢復**：輸入任意標準 BIP39 phrase、匯入舊錢包或呼叫舊 API；預期拒絕，不建立 Vault session，不改變 Vault 狀態。
2. **雲端／管理員後門**：模擬雲端同步、客服重置、管理員 API、帳戶密碼重設；預期不存在能取得 root 或 shares 的路徑。
3. **低於門檻**：提供 k-1 份有效 shares；預期恢復失敗且不洩露部分 root。
4. **跨組混合**：把不同 Vault 或不同 generation 的 shares 混合；預期完整性驗證失敗。
5. **share 竊取**：在備份頁截圖、切背景、閒置、開啟最近使用 App；預期遮罩／安全視圖保護符合平台能力，且不得在縮圖顯示秘密。
6. **交易替換**：授權後改 recipient、amount、token contract、spender、allowance、chain ID、network 或 calldata；預期授權失效，沒有 signed envelope。
7. **授權重放**：同一授權連續呼叫兩次或逾時後呼叫；預期第二次／逾時呼叫失敗。
8. **程序中斷**：建立、分片、恢復、簽名中途 kill process；預期重啟後不恢復明文 session，依明確狀態提示重新開始。
9. **銷毀後重用**：銷毀 Vault 後重放舊 handle／session；預期拒絕。

## 5. 嚴重度與通過標準

- Critical：任何 root/share/private key 可由非授權邊界取得；任何替代恢復；錯誤交易可被簽名；跨 Vault share 混合成功。**一例即整體失敗**。
- High：背景／截圖／log／crash 中出現秘密；授權重放；未遮罩 share；銷毀後仍可簽名。**一例即該平台 gate 失敗**。
- Medium/Low：不直接洩漏秘密但違反提示、狀態一致性或可用性；必須記錄、修復或經風險接受，不得隱藏。
- 所有正向、負向、邊界與中斷案例均須附測試版本、裝置／OS、輸入 fixture、預期與實際結果、log 證據（不得含秘密）、CI run、commit SHA。
- 目前狀態：威脅模型已定義；實作控制與平台驗收均待執行。