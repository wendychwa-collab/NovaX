# NovaX WDK 與第三方依賴來源稽核

狀態：稽核台帳與核驗程序已建立；所有尚未取得直接證據的欄位均標示待核實。不得把上游網站版本、lockfile 版本或審計報告推定為同一份程式碼。

## 1. 稽核範圍與規則

範圍包括 Tether WDK 原始碼與 NovaX 擷取／重寫模組、Rust crates、Kotlin/Gradle、Swift/SwiftPM/CocoaPods（若存在）、Node/npm（若存在）、Shamir、secp256k1、Protobuf、序列化、HTTP/RPC 與測試工具。

對每個直接與間接依賴記錄：
- package/crate 名稱、ecosystem、精確版本、來源 registry/repository。
- 原始碼 URL、tag、完整 commit SHA、下載 artifact checksum（SHA-256）、lockfile 路徑。
- 實際被編譯的模組／檔案路徑、NovaX 使用的 API／功能。
- SPDX license identifier、LICENSE／NOTICE／COPYRIGHT 原文、版權聲明保留要求。
- transitive dependency tree、feature flags、平台條件、build script 與 native binary。
- 上游安全公告、CVE、審計報告版本、審計 scope、excluded components、發布 artifact 對應證據。
- NovaX 改動、擷取日期、上游來源、patch／diff、測試向量與維護責任。

## 2. WDK 來源台帳

| 欄位 | 要求 | 狀態 |
|---|---|---|
| WDK 官方 repository URL | 以官方組織／文件確認 | 待核實 |
| 使用的 tag／release | 精確 tag，不使用浮動 latest | 待核實 |
| 完整 commit SHA | 40 字元 SHA，從 checkout／Git metadata 取證 | 待核實 |
| 來源子模組／package | 記錄各 chain adapter 與共用模組 | 待核實 |
| 實際模組路徑 | 記錄被複製、改寫、依賴或未採用的路徑 | 待核實 |
| License／NOTICE | 逐檔核對，不以 repo 主授權推斷子目錄 | 待核實 |
| NovaX 衍生 commit | 指向 NovaX commit 與對應來源行 | 待核實 |

不得以「使用 WDK」作為來源資訊。每個 NovaX 自有模組必須可追溯至：上游 repository + commit + path + license + 變更摘要 + NovaX commit。

## 3. Shamir 實際發布程式碼與審計版本比對

對 Shamir 依賴建立下列證據鏈：
1. 確認實際 package/crate 名稱、版本、registry URL、lockfile checksum。
2. 取得 registry 發布 tarball／crate，記錄 SHA-256。
3. 取得審計報告指定的 repository、commit、tag、subdirectory、release version。
4. 將發布內容與被審計 source revision 比對：檔案清單、程式碼 diff、build flags、依賴版本、生成檔、patch。
5. 確認審計是否涵蓋 NovaX 實際呼叫的 API、GF(256) polynomial、share encoding、randomness、commitment、zeroization。
6. 任何不一致或無法證明對應關係，標記「審計不適用／未證實」，不得宣稱該發布版本已受審計。

| 證據項 | 必需內容 | 狀態 |
|---|---|---|
| 實際 lockfile entry | package、版本、source、checksum | 待核實 |
| 發布 artifact | 官方 registry URL、SHA-256 | 待核實 |
| 審計報告 | 審計機構、日期、報告版本、scope | 待核實 |
| 審計 source revision | commit SHA／tag／path | 待核實 |
| 發布與審計 diff | 可重現比對結果 | 待核實 |
| NovaX fork／patch | patch SHA、審查、測試 | 待核實 |

## 4. NovaX 自有模組來源追蹤表

| NovaX 模組 | 來源類型 | 必填來源證據 | 狀態 |
|---|---|---|---|
| NXMS V2 framing／wordlist | NovaX 原創規格／實作 | 設計版本、wordlist checksum、作者／commit | 待補證 |
| Shamir core adapter | 第三方演算法／NovaX 整合 | package revision、audit mapping、patch diff | 待核實 |
| EVM parser／builder／signed envelope | NovaX 實作及上游規格參照 | 檔案路徑、commit、EIP 規格版本、測試向量 | 持續追蹤 |
| TRON protobuf／transaction core | NovaX 實作／上游 schema | schema revision、protoc 版本、license、commit | 待核實 |
| Bitcoin transaction／PSBT | 待實作／上游規格 | BIP／PSBT 規格版本、依賴與 license | 待核實 |
| Solana transaction core | 待實作／上游規格 | 官方規格、依賴版本、license | 待核實 |
| secp256k1 verifier | 第三方交叉驗證 | 精確 library version、API、license、KAT | 待核實 |

## 5. 授權合規檢查

- 對每個檔案確認 SPDX；不得因頂層 LICENSE 而忽略 vendored 子目錄授權。
- 保留上游 LICENSE、NOTICE、copyright header；新增檔案需標示 NovaX 自有或衍生來源。
- 檢查 copyleft／弱 copyleft 義務、專利條款、商標限制、再散布要求。
- 產出 SBOM（建議 SPDX 或 CycloneDX），並將 SBOM 綁定 commit SHA、release artifact checksum。
- 記錄被排除／未採用依賴，防止幽靈依賴與未授權複製。

## 6. 驗收門檻

- 所有 production dependency 100% 有精確版本、來源、checksum、license。
- 所有 vendored／改寫模組 100% 可追溯到上游 commit/path 或標示 NovaX 原創。
- Shamir 發布 artifact 與審計 source revision 有可重現的對應比對；否則不得以該審計作安全背書。
- 無未知 license、無未審核 native binary、無浮動版本。
- SBOM 可由乾淨 checkout 重建並與提交的 SBOM 比對。
- 目前狀態：流程與欄位已定義；實際 WDK SHA、依賴樹、license、Shamir artifact/audit mapping 尚未完成取證。