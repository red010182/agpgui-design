我要設計「agpgui」：一個 AI agent 管理平台的後台 GUI。這次只做 GUI 設計 demo：純前端、mock 資料、不接後端。
 
專案根目錄是 shadcn-admin 範本（React 19 + Vite + TanStack Router + Tailwind v4 + shadcn/ui）。
.claude/skills/ 裡有 impeccable、ui-ux-pro-max、frontend-design。這是操作型介面，請用 impeccable 的 Operate mode 主導設計；配色、字體、圖表選擇先用 ui-ux-pro-max 的 search 腳本查過再決定。
 
---
 
# 一、領域模型（請嚴格遵守）
 
## 實體
- **Golden Agent Profile**：平台管理員維護的樣板，所有部門可見。版本 = major（v1, v2, v3…）。
- **Agent Profile**：部門的 seed user 從某個 golden profile fork 出來後客製化。一個 agent profile 對應一個 agent。版本 = minor，格式為 `{golden major}.{minor}`，例如從 golden v2 fork 出來是 2.0，改兩次變成 2.2，跟上 golden v3 後變成 3.0。
- **Agent**：agent profile 的執行實體，本身沒有版本。狀態有 Active / Paused（不接新聊天室，既有的繼續運作）/ Disabled（全部停止）。
  實際架構上 agent 不是一個 pod：prompt 送到 agent gateway 後會 emit event，由 stateless worker pool 處理。所以 GUI 不要把 agent 呈現成一台機器或一個 pod。
- **Chatroom**：使用者跟 agent 的聊天室。建立時鎖定當下最新的 agent profile 版本（例如 2.3），之後永遠不變。同一個 chatroom 絕不會出現多個版本。
- **Run**：chatroom 裡的一次來回（user prompt → agent response）。
- **Test Case / Test Run**（屬於 agent profile）：test case 包含輸入 prompt 和預期條件；test run 是對某個 profile 版本執行一批 test case，結果有通過率、每筆的 pass/fail，並可比較不同版本。
- **Signoff 申請**：送到公司既有簽核系統的審核單（見下方「簽核流程」）。
 
## 欄位與繼承規則（agent profile 相對於 golden）
| 欄位 | 規則 | GUI 呈現 |
|---|---|---|
| agent name | 鎖定，沿用 golden | 🔒 |
| agent type（report / action / research…） | 鎖定 | 🔒 |
| agent role（ee / pe / mfg…） | 鎖定 | 🔒 |
| agent id | 部門自有 | 系統產生 |
| MCP servers | 只能從 golden 的清單中選子集 | 勾選清單，golden 沒有的不顯示 |
| skills | 自由增刪 | 標示「繼承 / 新增 / 移除」 |
| agents.md | 可以整份覆寫，golden 的內容只當參考 | 並排顯示 golden 參考版和部門版 |
| harness pod size（S/M/L） | 自由改 | 標示是否與 golden 不同 |
| python sandbox size（S/M/L） | 自由改 | 同上 |
| LLM models + token quota | 自由改 | 同上 |
 
每個欄位都要清楚標示狀態：**沿用 golden / 已覆寫 / 鎖定**。這是設計重點之一。
 
## 版控規則
- 改版流程：草稿 → 預覽 diff（用白話呈現，非 IT 人員也看得懂）→ 送簽核 → 核准 → 發布，發布後產生新版本。
- 可以回滾：回滾的做法是以舊版內容發布一個新的 minor 版本，不刪除歷史。回滾不需要簽核。
- golden 發布新的 major 時，相關 agent profile 會收到「有新版可用」的提醒，但不強制升級。升級時以部門版內容為準，只列出 golden 在新版改了什麼，供 seed user 參考並手動採納。鎖定欄位（name / type / role）直接帶入新版。如果新版 golden 移除了部門正在使用的 MCP server，要明確警告，並說明升級後會被移除。
- 發布新的 minor 後：既有 chatroom 維持舊版本；新建的 chatroom 使用最新版本。GUI 要能看出「某個 agent 目前有多少 chatroom 還在用舊版」。
 
## 簽核流程
- 審核在**公司既有的簽核系統**進行，不在 agpgui 裡。agpgui 只負責：
  - 送出申請
  - 顯示審核狀態
  - 提供「到簽核系統查看」的外部連結（demo 用假網址）
- 需要簽核的動作：
  - 建立 golden profile
  - 發布 golden 新的 major
  - fork 建立新的 agent profile
  - 發布 agent profile 新的 minor
  - 升級 agent profile 到 golden 新的 major
- 不需要簽核的動作：回滾、agent 狀態切換、test case 管理、執行 test run。
- 簽核人：
  - agent profile 的申請由該 seed user 的主管審核
  - golden 的申請由平台管理員的主管審核
  - GUI 要顯示簽核人姓名
- 審核狀態：草稿 → 審核中 → 已核准（待發布）/ 已駁回 → 已發布。
- 規則：
  - 同一個 profile 同一時間只能有一個版本在審核中。
  - 審核期間草稿鎖定，不能編輯，只能撤回申請。
  - 被駁回時要顯示駁回意見，然後回到草稿狀態，可以修改後重新送審。
  - ⚠️ 核准後不會自動發布，由送審的人手動按「發布」，發布前一樣要顯示影響說明。
- 版本時間軸要記錄完整的簽核歷程：送審時間、簽核人、結果、意見、發布時間。
 
## 角色與權限
- **平台管理員**：管理 golden profile；可以看所有部門的 profile 和 agent 執行狀況。
- **部門 seed user**：
  - fork golden，並編輯自己部門的 agent profile、test case
  - 看自己部門 agent 的執行狀況、聊天室和對話內容（內網系統，對話內容可以完整顯示）
  - 其他部門的 profile 只能唯讀瀏覽，看不到其他部門 agent 的執行狀況、聊天室、test run
- 主管（簽核人）和一般使用者都不會進 agpgui，所以不用設計給他們的頁面。
 
---
 
# 二、設計重點
 
1. **階層與關聯一目了然**：Golden → Agent Profile → Agent → Chatroom → Run，任何一層都能一鍵跳到上一層或下一層。請設計一個 lineage 視圖：以某個 golden 為根，展開所有 fork 出來的部門 profile，各自顯示目前版本、是否落後 golden 最新 major、是否有版本在審核中，以及 agent 狀態。
2. **非 IT 人員也能輕鬆改版**：版本時間軸、白話 diff、清楚的簽核狀態（目前卡在哪一關、誰在審、等了多久），發布前清楚說明影響（「發布後，新聊天室會使用 2.4；目前 37 個聊天室會繼續使用 2.3」）。
3. **執行觀察**：agent 狀態、聊天室列表（每個都標示鎖定的版本）、對話歷史、run 追蹤。
   Run trace 只顯示三樣東西：**訊息、時間軸、token 消耗**。不要做 span 樹、tool call 細節或 worker 資訊。
4. **權限要在畫面上看得出來**：唯讀頁面要有明確視覺區別；無權限的區塊顯示說明，不要直接消失。
 
# 三、頁面（側邊欄資訊架構，可依設計需要調整，但要說明理由）
 
- 總覽：依角色顯示不同內容。
  - seed user 看自己部門：agent 狀態、今日 runs、token 用量與配額、test 通過率、待處理事項（golden 有新版、test 失敗、簽核被駁回、已核准待發布）。
  - 平台管理員看全平台。
- 我的申請：列出自己送出的所有簽核申請及狀態，可篩選。
- Golden Profiles：列表 → 詳情（設定、版本歷史含簽核歷程、fork 出去的部門 profile 及其版本分佈）
- Agent Profiles：分成「我的部門」和「其他部門（唯讀）」→ 詳情分頁：
  - 設定（含繼承狀態標示）
  - 版本（時間軸含簽核歷程、任兩版 diff、回滾）
  - 測試（test cases 增刪改、test runs 列表、單次結果、跨版本比較）
  - 執行（agent 狀態切換、聊天室列表）
- 編輯流程：草稿編輯 → diff 預覽 → 送簽核確認（顯示簽核人）→ 審核中（鎖定、可撤回）→ 核准後發布確認 / 駁回後回到草稿
- 升級精靈：golden 新 major → 列出 golden 的變更 → 處理 MCP 移除警告 → 送簽核 → 核准後發布 x.0
- Fork 流程：選擇 golden → 設定部門客製項 → 送簽核 → 核准後建立初始版本
- 聊天室詳情：對話內容（訊息）＋ 每個 run 的時間軸與 token；頂端標示鎖定版本，若已不是最新版要提示
- Lineage 視圖（見設計重點 1）
 
Demo 右上角請加兩個控制項：
- **角色切換器**（平台管理員 / 部門 A seed user / 部門 B seed user），方便我驗證各角色的權限差異。
- **「模擬簽核」按鈕**（demo 專用、視覺上明顯區隔），可以把審核中的申請設為核准或駁回，方便我走完整個流程。
 
---
 
# 四、執行步驟
 
1. 讀現有範本結構。用 ui-ux-pro-max 查詢 enterprise admin / developer tool 類的配色、字體、圖表建議。
2. 用 impeccable 提出 2 個不同的設計方向（配色、字體、密度、唯一的 signature move，例如 lineage 的呈現方式），並畫出 lineage 與 profile 設定頁的 ASCII wireframe。**選定前不要寫 UI 程式碼，先停下來等我選。**
3. 選定後，產出 `DESIGN.md`（深淺色 tokens、版本／繼承狀態／簽核狀態／權限的視覺語言、元件規範），以及 `docs/IA.md`（頁面清單、導覽路徑、各角色看到什麼、簽核狀態機）。把 tokens 套進 Tailwind theme。
4. 在 `src/types/` 定義 TypeScript 型別，在 `src/data/` 放 mock 資料：
   - 3 個 golden（各 2–3 個 major 版本，其中 1 個新 major 正在審核中）
   - 4 個部門、約 10 個 agent profile。其中：
     - 幾個落後 golden 最新版
     - 1 個 Paused、1 個 Disabled
     - 1 個審核中、1 個已核准待發布、1 個被駁回（要附駁回意見）
   - 每個 agent 若干個聊天室，版本混合（部分仍在用舊版）
   - 一個聊天室要有約 8 個 runs 的完整對話
   - test case / test run 要有通過和失敗的情況
5. 依序實作：lineage 視圖 → Agent Profile 詳情（設定、版本兩個分頁）→ 編輯／簽核／發布流程 → 聊天室詳情 → 其餘頁面。前兩項完成時先停下來讓我看一次。
6. 刪掉範本中無關的範例頁和登入流程。
7. 所有資料區塊都要有 loading skeleton、空狀態、錯誤狀態、權限不足狀態。
8. 完成後執行 `pnpm build` 確認無型別錯誤。接著用 impeccable 的 audit / polish 自查，在深淺色、1280px 和 1920px 下檢查並修正。
 
# 五、限制
 
- 介面用繁體中文，技術名詞（agent、golden profile、MCP、skills、agents.md、token、run）保留英文。
- 不要新增 npm 套件，真的需要的話先問我。不要用 `npx shadcn add`，直接改 `src/components/ui` 裡現有的元件。
- 所有寫入操作（送審、撤回、發布、回滾、狀態切換、fork）只更新前端 state 即可，但要有完整的確認流程和成功／失敗回饋。
- 遇到這份需求沒涵蓋的領域規則時，停下來問我，不要自己猜。
 
最後告訴我 `pnpm dev` 之後要看哪些網址、每個角色要怎麼驗證權限差異，以及如何用「模擬簽核」走完一次完整的改版流程。
 
