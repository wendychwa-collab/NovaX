# NovaX Vault Android／iOS 操作流程設計

狀態：平台共用 UX 規格；尚未代表 UI 已實作。

## 1. 全域 UX 原則

- NovaX 為 Vault-only；不出現普通錢包、BIP39 匯入／建立／恢復入口。
- 建立與恢復流程清楚說明：Vault 無雲端、管理員、帳戶密碼或三段式密碼替代恢復。
- share 是高敏感資料；任何畫面最多呈現一份 share。禁止列表、拼圖、總覽頁同時顯示多份。
- 預設遮罩；使用者主動按住或點擊「暫時顯示」才揭露。離頁、切背景、鎖屏、閒置計時到期、截圖事件或 app interruption 時立即遮罩。
- 不自動複製、不自動存檔、不開系統分享、不允許雲端同步。
- 每份 share 有獨立備份確認；不能一次勾選全部，也不能在未確認時完成 Vault 建立。
- 完成備份後，該 share 的 mnemonic/key export 功能鎖定；日常簽名不需要顯示或匯出 share。

## 2. 建立 Vault 流程

1. **安全說明**：說明 k-of-n、每份 share 的保管責任、失去足夠原始 shares 將永久無法恢復。
2. **設定門檻**：選擇允許的 k/n 組合（例如 2-of-3 或 3-of-5）；驗證 2 ≤ k ≤ n ≤ 255，且產品規格限制範圍。
3. **建立**：native Rust 使用 OS CSPRNG 建立 Vault root、NXMS V2 與 Shamir shares。UI 不接觸 root。
4. **逐份備份**：依 share index 順序逐頁顯示；每頁顯示「第 i 份／共 n 份」，但絕不顯示其他 share 內容。
5. **逐份確認**：使用者完成安全抄錄／保管後，獨立確認該份。確認後重新遮罩並進入下一份。
6. **完成驗證**：顯示已確認份數與門檻狀態，不重新展示任何 share。可選擇進行不暴露秘密的恢復能力驗證。
7. **完成**：清除 UI buffer／native 暫存，建立受保護 Vault metadata；不產生雲端備份。

## 3. 單份 share 頁面狀態

| 狀態 | 顯示 | 轉換 |
|---|---|---|
| Masked（預設） | share 內容以遮罩顯示 | 使用者主動要求暫時顯示 |
| Revealed（短暫） | 只顯示目前一份 share | 計時到期／離頁／背景／鎖屏／截圖事件 → Masked |
| Backup pending | 顯示確認說明，不可跳過 | 使用者明確確認本份已備份 |
| Confirmed | 只顯示「本份已確認」，不再顯示內容 | 下一份／完成 |
| Interrupted | 遮罩並顯示中斷說明 | 重新驗證狀態後回到 Masked |

建議暫時顯示採短時窗口（例如 10–20 秒，可由安全評估調整），並提供立即隱藏控制。不可將時間設定視為唯一防護。

## 4. 恢復流程（跨設備）

1. 使用者在新設備選擇「使用原始 Vault 分片恢復」，閱讀無替代恢復提示。
2. 輸入同一 Vault 的 share；每次只處理一份，UI 不回顯完整已輸入內容。
3. native 驗證 NXMS V2 version、share set／generation、index 唯一性、完整性承諾與 k-of-n 門檻。
4. 未達 k 份：顯示「目前只有 x/k 份，尚不能恢復」，不建立部分 Vault。
5. share 不同組、重複、損毀、版本錯誤：顯示明確但不洩漏內部秘密的錯誤；允許使用者重新輸入。
6. 達到門檻後 native 重建 root，立即導入受保護生命週期，完成後清除輸入與暫存。
7. 重新推導五鏈地址並與使用者保存的公開地址核對：ETH、BNB、TRON、BTC、SOL。地址不一致時停止啟用簽名，提示檢查 share 組合、Vault generation、account index 與 derivation profile；不得自動切換到其他恢復方案。

## 5. 失敗提示文案

- 份數不足：「目前收到 x/k 份有效分片。請提供同一 Vault 的原始分片；不足門檻無法恢復。」
- 重複分片：「這份分片與已輸入的分片重複，請檢查分片編號。」
- 不同 Vault／組別：「分片不屬於同一 Vault 或同一組，請勿混合不同備份。」
- 格式／版本錯誤：「分片格式或版本無法驗證。請確認使用原始 NovaX Vault 分片。」
- 地址不一致：「恢復後的公開地址與原紀錄不一致。為保護資產，簽名功能暫停；請勿轉入資產。」
- 程序中斷：「安全流程已中斷，敏感內容已隱藏。請重新開始該步驟。」
- 不提供替代方案提示：「NovaX 不支援 BIP39、雲端、管理員或密碼替代恢復。」

## 6. Android／iOS 平台差異

- Android：敏感頁使用 FLAG_SECURE；切換背景時遮罩；排除 OS backup；測試 recent-task thumbnail、clipboard、accessibility／overlay。
- iOS：敏感頁進入背景前遮罩；處理 scenePhase inactive/background；排除備份；測試 app switcher snapshot、clipboard、截圖事件偵測與提示。不得聲稱可絕對阻止 iOS 截圖。
- 兩平台都必須透過同一 Rust 核心執行 share 驗證、恢復、派生與簽名；UI 僅顯示經明確授權的單份 share。
- 所有流程必須支援螢幕閱讀器但不得讓輔助技術意外朗讀被遮罩的 share。

## 7. UX 驗收

- 任一頁最多一份 share；逐份確認不可批次確認。
- 背景／離頁／逾時後立即遮罩；返回頁面不自動揭露。
- 不存在複製、分享、雲端同步、匯出私鑰或替代恢復入口。
- 恢復錯誤不建立部分 Vault；五鏈地址一致性未通過前不可啟用簽名。
- Android 與 iOS 逐項完成可用性、安全與輔助技術測試。