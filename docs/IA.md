# agpgui — Information Architecture

## Sidebar

```
── 工作
總覽                          /
Agents                        /agents             → /agents/$agentId → /chatrooms/$chatroomId
Agent Profiles                /profiles           → /profiles/$profileId?tab=settings|agent|tests|versions
我的申請            (badge)   /requests
── 管理
Golden Profiles               /goldens            → /goldens/$goldenId   （已合併 lineage）
（左下角使用者區塊）           Demo：切換身分 · 資料狀態 · 模擬簽核
```

`/lineage` and `/lineage/$goldenId` redirect to `/goldens`.

Why this order:

- Operations first. **Agents** is the ops home: status, today's runs, error rate, token, chatrooms and endpoint for each agent.
- **Profile and agent are separate objects.**
  - A profile is configuration with its own lifecycle: 草稿 → 審核中 → (已駁回) → 已核准（核准即成為版本，沒有發布步驟）.
  - An agent is the running instance, with its own lifecycle: Active / Paused / Disabled. It has an agent ID, an endpoint and chatrooms (and runs). A profile has none of these.
  - An agent exists only after the profile's first approval.
- **Golden Profiles merges the old Lineage page.**
  - Every golden is a root, with its department profiles beneath it: lifecycle, version, 是否最新, where the change is stuck, and agent status.
  - A seed user can see every golden and who inherits from it at a glance, then fork the one they like.
- Chatrooms have no top-level entry. A chatroom belongs to an agent.

Flows entered from context:

- Fork: `/goldens/$goldenId/fork` asks only for dept and name, then creates a **draft profile** and jumps to its edit page.
- Edit, diff preview and submit: `/profiles/$profileId/edit`. Upgrade: `/profiles/$profileId/upgrade`.

Hierarchy:

```
Golden ──fork──▶ Agent Profile ──first approval──▶ Agent ──▶ Chatroom ──▶ Run
                     │  (draft)
                     └──▶ dev agent (temporary, runs the draft)
```

## Profile / agent rules (third round)

| Rule | Value |
|---|---|
| When a prod agent is created | When the profile is **published for the first time** (`profile-fork` signoff approved, then 發布). It starts Active; agent ID format `rpt-qa-0312`. |
| dev agent | At most one per profile, started from the profile's 「測試」 tab. It runs the draft, expires after 24h, and is removed on first publish. |
| Running tests on a draft | Needs a dev agent. Running tests on a published version needs the prod agent. |
| Deleting a profile | Only a profile that was **never published**. A live profile cannot be deleted; to stop service, set its agent to Disabled. |
| Changing agent status | On the agent page. No signoff, takes effect immediately. A dev agent can only be stopped and removed. |
| Version of a draft profile | Shows 「未發布」. The first publish is `${golden major}.0`. |
| First submit with no changes | Allowed: you can submit while still identical to the golden. Later minor versions need at least one change. |

## Roles (demo role switcher)

| | 平台管理員 | 部門 seed user (own dept) | 部門 seed user (other dept) |
|---|---|---|---|
| Golden: view | ✓ | ✓ | ✓ |
| Golden: create / new version | ✓ | — | — |
| Profile: view settings & versions | ✓ | ✓ | ✓ read-only band |
| Profile: edit draft / submit / publish / rollback | ✓ ¹ | ✓ | — |
| Fork a golden | ✓ ¹ | ✓ (into own dept) | — |
| Agent status toggle | ✓ ¹ | ✓ | — |
| Tests: cases & runs | ✓ ¹ | ✓ | — (block shows 「無權限」) |
| Execution: chatrooms, conversations | ✓ | ✓ | — (block shows 「無權限」) |
| Overview | whole platform | own department | — |

¹ Confirmed with the user on 2026-12-04: the admin has the same edit rights as the owning seed user. When the admin submits a profile request, the **owning department's manager** is the approver. ⚠ This approver rule is an assumption; it is listed as an open question.

## Versions

- Golden versions: `v1, v2, v3`. Only *published* majors count as "latest".
- Profile versions: `{golden major}.{minor}`. Fork from vN gives N.0. Each publish adds +1 minor. Upgrading to vM gives M.0.
- **Version is chosen by the agent (user decision 2026-12-05).** A profile only holds approved versions; `agent.version` says which one runs. **There is no profile 發布 step (user decision 2026-12-06):** approval is final, so the moment a profile request is approved the version joins the profile as the latest approved version, the draft clears and editing unlocks. Whether the agent runs it is decided on the agent page (「切換版本…」: blue-green or direct switch). The first approval of a fork creates the agent running x.0. Goldens keep their 發布 step.
- New drafts always copy the **latest approved** version, even when the agent runs an older one (the edit page says so).
- Rollback = the agent switches to an older approved version (agent page 「切換版本…」 or the profile timeline). It creates no version, renumbers nothing, needs no signoff, and is recorded in the agent's 版本切換紀錄. An agent cannot switch to a version of an older golden major.
  - Allowed while another version is in review (confirmed with the user). The open request then moves to the next number; for example, an in-review 2.4 becomes 2.5.
  - ⚠ Open question: rolling back across golden majors (e.g. from 3.1 to 2.3 content). The demo currently blocks it and explains why.
- Chatrooms lock the version that is current when they are created, and keep it forever.

## Signoff state machine

```
            submit                 approve (in approval system)
  草稿 ───────────────▶ 審核中 ─────────────────────────────▶ 已核准（待發布）
   ▲  ▲                   │  │                                    │ publish (manual, with impact confirm)
   │  └── withdraw ───────┘  │ reject (with comment)              ▼
   │                         ▼                                  已發布 ──▶ new version
   └──────── edit ─────── 已駁回 (comment stays visible; draft editable again)
```

- One open request per profile or golden. While it is 審核中, the draft is locked and can only be withdrawn.
- While a request is in review: rollback is allowed; **upgrade is not** (confirmed with the user).
- Approval never auto-publishes. Only the submitter presses 發布 or withdraws (others see 「等 王怡君 發布」).
- A fork that has been approved and published starts as **Active** (confirmed with the user).
- Signoff-required actions: create golden, publish golden major, fork, publish profile minor, upgrade.
- No signoff needed: rollback, agent status, test cases, test runs.
- The timeline records submitted / approved / rejected (with comment) / withdrawn / published, each with time and person.

## Pages and what each role sees

| Page | Admin | Seed user |
|---|---|---|
| 總覽 | platform KPIs, all departments' pending items | own department: agent status, today's runs, token vs quota, test pass rate, to-dos |
| 我的申請 | own requests (golden + any profile submitted as admin) | own requests; filter by stage |
| Golden 列表 / 詳情 | edit, version history, forks and version distribution | read-only; "fork 到我的部門" action |
| Agent Profiles | all departments, editable | 「我的部門」 editable, 「其他部門」 read-only |
| Profile → 設定 / 版本 | full | own: full · other: read-only band |
| Profile → 測試（含 dev agent） | full | own: full · other: no-permission block |
| Agents 列表 / 詳情 | all departments | own department; another department's agent page shows a no-permission block |
| Golden Profiles（含 lineage 樹） | full | full tree; other departments' agent cells show 「無權限查看」 |
| 聊天室詳情 | full | own department only |

## Data states (every data block)

loading skeleton · empty (with next action) · error (with 重試) · no permission (with explanation).
In the demo, these can be forced from the 「Demo」 menu → 資料狀態.

## 第二輪：自行決定的預設（待確認）

使用者要求一次做完、不中途詢問，以下規則需求沒有寫，先採保守預設：

- **審核中回滾後再發布**：回滾只改 agent，不影響審核中的版本號；發布時以最新核准的版本比較差異，並以目前版本重新比較差異；仍以送審內容為準發布。
- **golden 新版發布**：沒有回滾功能，有問題請準備下一個版本。部門 profile 不會自動改變。
- **golden 移除 MCP server**：升級精靈會紅字警告並要求勾選確認，才能繼續。
- **升級時有未送審的草稿**：送出升級申請後，草稿被升級內容取代（畫面上先提示）。
- **fork 由誰建立**：seed user 只能為自己部門建立；平台管理員可選部門。fork 送部門主管簽核。
- **agent 狀態切換**（Active／Paused／Disabled）：不需要簽核、不產生新版本，只需確認對話框。
- **test case**：部門與平台管理員可新增／編輯／刪除；可對目前版本或草稿執行 test run。
- **非旗艦聊天室的 run 內容**：只有「W49 品保週報草稿」有完整對話，其他聊天室為簡短示意資料。

## 藍綠部署（2026-12-05）

- 藍綠部署是 agent 的操作：線上（綠）= agent 執行的版本，新版（藍）= 另一個已核准的版本。顏色依角色固定。
- 可以從發布對話框開始（發布並藍綠部署），也可以之後在 agent 頁「切換版本…」選已核准的版本。
- 流量 0 / 10 / 50 / 100%（新聊天室的比例），每一步確認，不需要簽核。新版有問題：一鍵歸零。
- 修正進版：新核准的版本選「取代新版（藍）」，流量歸零重新開始；被取代的版本仍是已核准的版本，只是 agent 沒在跑。
- 「放棄新版」：藍綠部署結束，agent 繼續執行綠的版本。
- 「下線舊版」只在新版 100% 時可按：agent 改為執行新版；既有聊天室用到結束（不搬遷）。
- 進行中不能「直接切換」；先放棄或下線。
- 版本時間軸的標記：最新核准、agent 執行中、新版（藍）· 流量、已核准未部署、已回滾。
- Demo：agent 頁紫色虛線「模擬新版出錯」。

## Profile 頁（2026-12-06 簡化）

- 分頁：**基本信息**（預設）／**Agent**／測試／版本與簽核。
- profile 名稱旁的版本是下拉選單（所有已核准版本＋草稿），決定基本信息顯示哪一版；在其他分頁切換會跳回基本信息。
- 基本信息只列「欄位・設定・狀態」，狀態欄窄。和 golden 的逐欄比較、agents.md 並排比對放在「Diff」按鈕後面。
- Agent 分頁：生效中 agent（ID、狀態、執行版本、今天 run、錯誤率、token、聊天室、endpoint、前往 agent 維運）與 dev agent（啟動／停止）。頂端不再有 agent 摘要列。
- 右上按鈕：已發布的 profile 叫「新增版本」，有草稿時叫「繼續編輯草稿」。

## 核准即生效（2026-12-06）

- profile 申請沒有「已核准・待發布」狀態，也沒有發布按鈕；撤回只適用審核中的申請。
- 核准不會改變 agent；版本時間軸標「已核准，未部署」，到 agent 頁或時間軸「部署這一版」。
- 版本的時間與人是「核准」（簽核人），不是發布者。
- golden 的申請仍是 核准 → 送審人按「發布」。

## 基本信息版面（2026-12-06）

- 兩欄：左邊是欄位表（只有「欄位／設定」兩欄，設定格內狀態 chip 在前、值在後）；右邊是 Skills 和 MCP servers（MCP 較寬）。
- Skills：可上傳 .zip（可多個，檔名＝skill 名稱；非 zip 拒收）。MCP：列出 golden 提供的 server，顯示名稱、說明、預估每次對話 token，用 switch 訂閱或取消訂閱。
- 改動一律寫進草稿：看草稿時直接存；看最新核准版本且沒有草稿時，先確認「建立草稿」；較舊版本、已有草稿時看版本、審核中或沒權限都只能檢視。
