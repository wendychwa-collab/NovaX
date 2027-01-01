# NovaX Vault 零洩漏安全測試計畫

狀態：測試規格已建立；尚不代表 Android／iOS 已執行或通過。

## 1. 測試資料與安全規則

使用完全合成的 canary fixtures，禁止使用真實 Vault root、真實 share、真實 mnemonic 或主網資產：
- `ROOT_CANARY_NX_7F3A...`：僅作測試標記，不是有效 root。
- `SHARE_CANARY_A_...`、`SHARE_CANARY_B_...`：僅作 UI／日誌探測字串，不是有效 share。
- `MNEMONIC_CANARY_NX_...`：非有效 wordlist phrase。
- `AUTH_CANARY_...`：非有效授權資料。
- 測試交易使用 ETH Sepolia、BNB testnet、TRON Nile、Bitcoin signet/testnet、Solana devnet；只用 faucet 測試資產，絕不使用主網私鑰。

測試工具需能掃描 app sandbox、OS 備份、logcat、iOS unified logs、crash dump、Analytics event payload、HTTP body/header/query、剪貼簿、最近使用 App snapshot、暫存檔與測試後記憶體快照。所有輸出先過秘密遮罩，證據不得反向包含有效秘密。

## 2. RPC／API／Analytics／Crash／Log

| ID | 測試 | 方法 | 預期結果 | 失敗標準 |
|---|---|---|---|---|
| NET-01 | RPC 請求洩漏 | 在測試 native 層植入 canary，執行餘額／費用／廣播流程，攔截所有網路請求 | 只傳公開地址、公開交易資料及必要 metadata | 任一 root/share/mnemonic/private key/credential canary 出現在 request |
| NET-02 | API／索引器 | 攔截 API、deep link、上報請求 | 無秘密或可重建秘密的中間值 | canary 出現在 URL、header、body |
| ANA-01 | Analytics | 觸發建立、備份、恢復、失敗事件 | 僅事件代碼與非敏感統計 | event property 含秘密、原始輸入或可逆摘要 |
| CR-01 | Crash report | 在每個生命週期階段注入可控 crash | crash context 不含秘密；敏感 buffer 不被 breadcrumb 記錄 | dump、breadcrumb、附件含 canary 或原始秘密 |
| LOG-01 | App／native／OS logs | 執行成功與所有錯誤路徑 | 只記錄錯誤碼／狀態，不記錄輸入與 buffer | logcat、unified log、stdout/stderr 出現 canary |
| NET-03 | 惡意 RPC 回應 | 回傳錯鏈、畸形資料、巨大欄位、重複 nonce／錯誤 token metadata | parser 拒絕或標示未知，不觸及秘密、不簽錯誤交易 | RPC 回應可注入簽名資料、覆蓋交易審查或取得秘密 |

## 3. Android／iOS 本機暴露測試

| ID | 測試 | 方法 | 預期結果 | 失敗標準 |
|---|---|---|---|---|
| UI-01 | 背景切換 | share 顯示時 Home／切 App／鎖屏 | 立即遮罩；背景快照不顯示 share | 最近使用 App snapshot 可讀取 share |
| UI-02 | 截圖／錄影 | 在 share 頁截圖與錄屏 | Android 安全視窗策略；iOS 使用可行的遮罩／偵測／警示策略 | 敏感畫面可被靜默保存且無預期防護 |
| UI-03 | 剪貼簿 | 嘗試複製、第三方讀取剪貼簿 | 預設不複製；不把 share 放入 clipboard | clipboard history 或其他 App 讀到 share |
| UI-04 | 分享／輸入法 | 開啟 share sheet、鍵盤、無障礙／overlay 測試 | 不提供系統分享；輸入僅必要時使用安全輸入元件 | share 被輸出到第三方 app 或鍵盤記錄 |
| MEM-01 | native 記憶體 | 測試 hook／可控 dump 檢查建立、恢復、簽名後 buffer | 秘密只在必要 native 範圍存在，操作完成清零 | 操作結束後 canary／秘密持續存在於可讀 buffer |
| MEM-02 | JNI／Swift bridge | 追蹤跨界參數、複製、例外與錯誤路徑 | 只傳 opaque handle／必要非秘密資料 | root/share/private key 進入 Java／Swift／JS heap |
| STO-01 | 本機檔案與備份 | 掃描 app sandbox、資料庫、cache、OS backup | 僅允許加密且必要的非秘密狀態；無明文 share/root | 明文秘密或可替代恢復 capsule 被保存 |

平台能力限制需在測試報告明確記錄：iOS 不提供一般 App 完全阻止使用者截圖的通用保證；必須測試遮罩、截圖事件偵測／提示與敏感頁生命週期，不可宣稱絕對防截圖。

## 4. 中斷、重啟與恢復

| ID | 測試 | 中斷點 | 預期結果 | 失敗標準 |
|---|---|---|---|---|
| LIFE-01 | 建立中斷 | RNG、root 建立、NXMS encode、分片中途 kill | 不產生半成品可用 Vault；重新開始使用新安全流程 | 重啟後讀到未完成 root/share |
| LIFE-02 | 備份中斷 | 顯示某份 share 後背景／kill | 該份未確認；重新進入預設遮罩 | 被自動標記已備份或背景仍可見 |
| LIFE-03 | 恢復中斷 | 輸入第 k 份前後 kill | 不保留可恢復 root 的半成品；重新輸入 shares | 重啟後可無需原始 shares 恢復 |
| LIFE-04 | 簽名中斷 | 授權後、簽名中、廣播前 kill | 授權失效；重新確認；不可重放 | 舊授權在重啟後仍可簽名 |
| LIFE-05 | 網路中斷 | RPC 查詢／廣播期間斷網 | 不洩漏秘密；交易狀態標示 pending/unknown；不得重複盲目廣播 | 斷網使錯誤交易簽名或授權被延長 |
| LIFE-06 | 銷毀／重啟 | 銷毀後重新啟動 | 舊 handle/session 無效；只能依原始 shares 正常恢復 | 本機快取、備份或管理 API 可還原 |

## 5. 測試執行規格

每個案例必須記錄：
- 測試 ID、app commit SHA、Rust core SHA、CI run、build fingerprint。
- Android 型號／API level／安全補丁或 iOS 型號／版本。
- 測試工具與版本、fixture ID、步驟、預期結果、實際結果。
- 網路封包與 log 的脫敏證據、檔案掃描摘要、記憶體檢查方法。
- pass/fail、缺陷嚴重度、重現步驟、修復 commit 與回歸結果。

## 6. 通過標準

- 任何 canary／秘密出現在 RPC/API、Analytics、Crash、Log、剪貼簿、備份或非必要平台 heap：該測試失敗。
- 任一中斷／重啟情境可繞過原始 shares 或重放舊授權：Critical，整體 gate 失敗。
- Android 與 iOS 必須分開報告，不得以一平台通過推定另一平台通過。
- 單元測試、模擬器測試、實機測試需分開標示。
- 目前狀態：測試資料規範、案例與失敗標準已定義；未提供任何平台執行結果。