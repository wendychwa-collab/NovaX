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
| WDK 官方 repository URL | `https://github.com/tetherto/wdk` | 已確認 |
| 使用的 tag／release | `@tetherto/wdk@1.0.0-beta.24`；需再將 npm tarball 與 submodule source revision 做逐檔對應 | 部分確認 |
| 完整 commit SHA | `vendor/tetherto-wdk` gitlink：`d173d89020f8c0a46e096f79c89fd7487a9ce816` | submodule pin 已確認；tag／artifact 對應待核 |
| 來源子模組／package | WDK core、EVM beta.29、BTC beta.17、TRON beta.21、Solana beta.24、Worklet bundler beta.9 | package pins 已確認；完整依賴樹待核 |
| 實際模組路徑 | WDK submodule `vendor/tetherto-wdk`；EVM extraction ledger 已記錄上游檔案路徑；WDK Utils Shamir wrapper 為 `src/shamir/index.js` | 部分確認；逐鏈 source path review 待完成 |
| License／NOTICE | WDK core／wallet package manifest 與 lockfile 標示 Apache-2.0；NovaX `THIRD_PARTY_NOTICES.md` 已記錄 Tether attribution | 主套件已確認；全部 transitive license／NOTICE 待核 |
| NovaX 衍生 commit | EVM native ABI decoder與登記 commit 已在 extraction ledger 記錄；其餘鏈需逐模組補齊 | 部分確認 |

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

---

## 7. 2027-01-02 實際來源取證結果（NovaX EVM 工作分支）

取證基準：NovaX branch `fix/vault-secret-boundary-kat`，commit `657e4dd077067c59cabb544b99eec16be7427174`。以下是 repository manifest／lockfile／source 的靜態取證，不代表已完成乾淨安裝、bundle 分析或平台 runtime 驗證。

### 7.1 NovaX 實際 Vault Shamir 執行路徑

| 證據 | 精確位置／版本 | 取證結果 |
|---|---|---|
| Rust Shamir source | `native/novax-crypto-core/src/shamir.rs`；blob `fe1fb89065cae62e961a56d1f57a922b35ff6c6b` | NovaX 自有 Rust 實作；GF(256) 多項式為 0x11B；固定非零座標 1..=n；32-byte root／share；commitment；不依賴 Privy Shamir crate |
| Rust dependency manifest | `native/novax-crypto-core/Cargo.toml`；blob `63c9ceba4a1d051e2ab561af949c57fda6330e10` | 使用 `getrandom = 0.4.4`、`sha2 = 0.10.9`、`subtle = 2.6.1`、`zeroize = 1.9.2` 等；沒有宣告 `shamir-secret-sharing` 或 `vsss-rs` |
| Rust lockfile | `native/novax-crypto-core/Cargo.lock`；blob `db7637c071115c36e62df7715c30d0958fb0b147` | 無 Shamir／VSSS crate；上述 crates 有 registry checksum |
| JS Vault Shamir boundary | `packages/wallet-core/src/vault-shamir-v2.js` | 明確 fail-closed stub；建立／恢復／metadata 操作均拒絕，並註明 JS／WDK 不可作 Vault fallback |
| JS fallback regression test | `packages/wallet-core/test/vault-shamir-v2.test.js` | 測試要求 JS Shamir 路徑拒絕，並禁止引入 Privy／WDK Shamir package |
| Mobile manifest | `packages/mobile/package.json` | 未直接宣告 `@tetherto/wdk-utils` |
| Wallet core manifest | `packages/wallet-core/package.json` | 直接依賴只有 `@noble/hashes`；未宣告 WDK Utils／Privy Shamir |

**結論：**目前能證明的 Vault Shamir 實作是 NovaX 自有 Rust 程式；沒有證據顯示 Vault 建立／恢復會呼叫 WDK 的 JavaScript Shamir。這也代表 Privy／Cure53／Zellic 的審計不能直接算作 NovaX Rust Shamir 的審計。

### 7.2 WDK Utils 與 Privy Shamir 的安裝來源

NovaX 根目錄 `package-lock.json`（lockfileVersion 3）仍含以下項目：

| 套件 | 鎖定版本 | Registry artifact | SRI integrity | License |
|---|---:|---|---|---|
| `@tetherto/wdk-utils` | `1.0.0-beta.19` | `https://registry.npmjs.org/@tetherto/wdk-utils/-/wdk-utils-1.0.0-beta.19.tgz` | `sha512-Gy1BzKRTebV4UfrUOtjYF7Nq5bClMxJtZymEebU/1UF8XurJGuD0pzMyuuCgtT83hDvnVl0Gq6jzDjzZMQyxRA==` | Apache-2.0 |
| `shamir-secret-sharing` | `0.0.4` | `https://registry.npmjs.org/shamir-secret-sharing/-/shamir-secret-sharing-0.0.4.tgz` | `sha512-ui8u/cIg2j16b9on/LH3V/glL6wHdwiTo/Iajzqx0STniBvuOzl6VYUxhrow3waF0dggovJfYiBZSWfTAN4XLQ==` | Apache-2.0 |

WDK Utils 上游：
- Repository：`https://github.com/tetherto/wdk-utils`
- 取證 HEAD commit：`8b3f7b6656b8c7810722075b2153ea4b23537a2a`
- 該 commit 的 `package.json`：`1.0.0-beta.19`，Apache-2.0。
- Shamir wrapper：`src/shamir/index.js`，blob `13bbb5f51fdcc764c497ca8c059eb10d27fcb49e`。
- wrapper import：`split`／`combine` from `shamir-secret-sharing`；另使用 `@scure/bip39` 英文 BIP39 wordlist。

**Lock graph 注意事項：**目前 lockfile 中存在 WDK Utils 與 Privy Shamir 的 package entries，但逐項檢查 package dependency metadata，沒有找到其他 package 對 `@tetherto/wdk-utils` 的 incoming dependency edge；mobile manifest 亦沒有直接宣告它。因此先標為「lockfile 殘留／孤立 entry，待乾淨安裝與 Worklet bundle 證明」，不能僅因 lockfile 有 entry 就說 Vault 正在使用它。下一步應在乾淨 checkout 執行 `npm ls @tetherto/wdk-utils shamir-secret-sharing --all`，並掃描實際 Android／iOS Worklet bundle 的 import graph。

### 7.3 WDK Shamir helper 與 NovaX NXMS V2 不相容

WDK Utils 的 `splitMnemonic()`：
- 只接受英文 BIP39 12／15／18／21／24 words。
- 先將 BIP39 phrase 解碼為 entropy，再加 4-byte SHA-256 checksum。
- 使用 Privy Shamir 將 entropy bytes 分片。
- 輸出 package-specific hex strings，不是 41-word mnemonic shares，也不是 NXMS V2 frame。
- WDK 官方文件明確指出它不涵蓋 BIP39 passphrase、derivation path、network、account index 等 metadata；hex shares 沒有格式版本標記，亦沒有跨版本相容保證。
- 官方文件並指出 decoded share arrays 未被清除，JavaScript strings 無法可靠 zeroize。

因此，這個 helper **不得**用於 NovaX Vault 的 root、NXMS V2 share 或恢復流程；它是 BIP39 wallet helper，與 NovaX Vault-only 規格不相容。

### 7.4 Privy Shamir 審計版本與實際 npm 發布版本差異

Privy repository 的可追溯版本證據：

| 版本／commit | 日期／證據 | leading coefficient 行為 |
|---|---|---|
| Cure53 報告引用 source commit `3383ad927211615f3d70b5ceb5489f8a149be191` | Cure53 report dated 2023-04-24；scope 指向 `src/index.ts` | 公開該 commit 的 source blob `dbcb85cde2e5bd70585905799416a9afb72b4b7c` 顯示 `newCoefficients` 使用一般隨機 bytes；與報告 finding section 所述「PVY-01-002 已修復並由 Cure53 驗證」存在需要釐清的 revision 對應問題 |
| 修復 commit `d02a027333aa1d62eab294b5def2bdee21e975b7` | commit message：`Ensure coefficient at t-1 is non-zero` | 強制最高次係數非零 |
| Privy v0.0.3 release commit `ba50fa75758f753459280a98c19e690626317bd8` | package version bump；2023-08 release period | source blob `8323d4ea067a63282296cc9e64da56028e8548d8` 使用 `getNonZeroRandomByte()` 產生最高次係數 |
| Privy v0.0.4 release commit `b59534d03e66d44ae36fc074aaf0684aa39c7505` | 2025-01-10；package version 0.0.4 | source blob `e9bbbd6bc016efd76ca18195f0a90c9ab271d48e` 改回一般隨機係數 |
| v0.0.4 的 parent commit `3333451987485785aa500b07e73f4b2972ff68b2` | commit message：`Revert '8d6d39d: Merge pull request #2 from privy-io/PVY-01-002'` | 明確回退 PVY-01-002 非零最高係數修復 |

Cure53 報告記錄：
- 2023-04-24 報告，範圍是 Privy TypeScript Shamir library。
- finding：`PVY-01-002`，High，polynomial degree may be less than t-1；報告 finding 段落註明該問題已修復並由 Cure53 驗證。
- 報告亦指出實作使用 lookup tables；JavaScript JIT 無法保證 true constant-time，lookup tables 有 cache side-channel 弱點。
- 報告提醒 combine 本身不驗證重建結果，需由上層做 integrity verification。

Zellic：
- Zellic 公開報告清單列出「Privy Shamir Secret Sharing」，日期 2023-08-15。
- Privy 2024-08-07 的技術文章描述：Cure53 發現最高次係數為零會使多項式 degree 降低；Privy 曾改為強制非零，並討論重複使用同一 secret 時可能產生的理論偏差。
- 目前尚未從 Zellic PDF 中完成 audited source commit／scope 的逐項抽取；不能自行假設其審計 commit 就是 v0.0.3 release commit。

**重要結論：**NovaX lockfile 實際解析的是 Privy `shamir-secret-sharing@0.0.4`，不是 v0.0.3。v0.0.4 的原始碼與 v0.0.3 的最高次係數策略不同，而且其 commit history 明確包含對 PVY-01-002 修復的 revert。因此，不得以「Privy Shamir 經 Cure53／Zellic 審計」一句話，直接宣稱 NovaX lockfile 的 0.0.4 發布 artifact 就是同一份受審計程式碼。必須取得 Zellic 報告的 audited commit，並對 npm 0.0.4 tarball 做 source diff 才能結案。

**Artifact mapping 限制：**NovaX lockfile 已提供 `shamir-secret-sharing-0.0.4.tgz` 的 SRI 值，但本輪尚未取得該 tarball bytes 並以 SHA-512 重算，也尚未將 tarball 內每個發布檔案與 Privy `b59534d...` repository tree 做逐檔比對。因此目前已證明「lockfile 指向 0.0.4 + 上游 0.0.4 版本提交的 source tree 有上述行為」，但尚未完成「registry tarball bytes == 該 source tree build output」的最後供應鏈閉環。此項仍是正式稽核 blocker。

### 7.5 NovaX 自有 Rust Shamir 的初步原始碼檢查

這是 source review，不是獨立審計或 CI 通過聲明。

正向設計證據：
- GF(256) 使用 0x11B，程式採 table-free multiplication。
- OS CSPRNG 透過 `getrandom::fill` 取得 root 與多項式係數；RNG failure 會中止。
- `RootSecret` Drop 清零 root；`VaultShare` Drop 清零 share value；係數 buffer 與 commitment preimage 有明確 zeroize。
- 恢復會檢查 k/n、非零且唯一 coordinate、share-set commitment、所有輸入 shares 的 polynomial consistency，並重新產生完整 canonical share set。
- 測試源碼包含小 n 的所有 k-subsets、n=255 邊界、重複 coordinate、混合 ceremony、額外 share 被修改、threshold 錯誤與 RNG failure。

待修／待獨立驗證項目：
1. **Zeroization error path：**`restore_share_set()` 已建立 `root_bytes` 後，`canonical.try_reserve_exact(...)?` 若 allocation failure，會直接返回；該路徑沒有明確 `root_bytes.zeroize()`。應改為顯式錯誤分支並清零，再加入可注入 allocation failure 的測試。
2. **最高次係數策略：**NovaX 目前每個 byte polynomial 的係數由 CSPRNG 任意產生，最高次係數可能為零。需由密碼學審查明確決定採用標準均勻係數，還是非零最高係數／其他方案；記錄對 perfect secrecy、重複分片同一 root、門檻保證與威脅模型的取捨。不可未經分析直接複製 Privy v0.0.3 或 v0.0.4 的策略。
3. **獨立 KAT：**目前 GF256 有內部乘法測試，但仍需與至少一個獨立實作做 byte-for-byte share/recovery KAT；需確認 field polynomial、座標、係數順序、share serialization 與 NXMS commitment profile。
4. **Commitment 語義：**16-byte truncated SHA-256 commitment 與 4-byte frame checksum 是完整性／錯誤偵測機制，不是來源身份認證或 MAC；必須在文件與攻擊模型中清楚區分。
5. **記憶體／FFI：**Drop zeroization 不等於整個 process 的所有副本都清除；仍需覆蓋 JNI／Swift／caller buffers、panic／allocation failure、allocator copies、背景快照與 crash dump。
6. **獨立安全審計：**NovaX Rust 實作不是 Privy TypeScript 程式碼，不能沿用 Privy 的審計聲明；在獨立審計與平台零洩漏驗收前不得視為 production-approved。

### 7.6 本輪結論與 gate

- WDK source pin：已有 NovaX submodule commit 記錄 `d173d89020f8c0a46e096f79c89fd7487a9ce816`；但需把 submodule commit、npm package tarball 與每個 wallet module 的 source revision 分開記錄，不可互相替代。
- WDK Utils／Privy Shamir：lockfile artifact 與 SRI 已取證；目前是 lockfile 孤立 entry 的跡象，尚未證明它進入 app／Worklet runtime。
- Privy Shamir 0.0.4：**不批准作為 NovaX Vault Shamir**；一方面其 BIP39/hex-share 介面與 NXMS V2 不相容，另一方面發布版本與 v0.0.3 審計前後的最高係數實作不同。
- NovaX Rust Shamir：**保留為 NovaX 自有候選核心，但尚未通過獨立審計**；先修復 zeroization error path、決定係數策略、補獨立 KAT／fuzz/property tests，再進行 Rust/native 與 Android/iOS FFI 安全驗收。
- 不新增 WDK Utils／Privy Shamir 作為 Vault runtime dependency；不把秘密送入 WDK／JavaScript；不啟用生產 Vault 建立、恢復或簽名能力。
