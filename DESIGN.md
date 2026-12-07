# agpgui Design System

Mode: **Operate**. Users come to get a job done. Many seed users are not IT staff, so plain language and clear status matter more than looking technical.
Direction: **「對照表」**. This is direction B, softened: the tree-table and side-by-side comparison stay, and all engineering-drawing jargon is removed.
Tokens live in `src/styles/theme.css` and are exposed to Tailwind through `@theme inline`.

## 1. Scene → theme

A department engineer or administrator works in a daylight office on two monitors, mid-task, between meetings.
- **Light is the primary theme.**
- **Dark is composed separately.** It uses its own surface steps and lifted state colours and is never an inversion of light.

## 2. Colour

Strategy: **Restrained with a coloured shell.** The shell is a graphite-green side rail. Colour does jobs (state, selection, action) and is never decoration.

| Role | Light | Dark | Use |
|---|---|---|---|
| ground `--background` | #F3F5F4 | #111816 | page |
| surface `--card` | #FFFFFF | #18211E | tables, panels |
| subtle `--subtle` | #E9EDEB | #232E2A | table header, hover, golden reference column |
| ink `--foreground` | #16201C | #E4EBE8 | text (15.2:1 / 14.9:1) |
| muted text | #55625D | #9DABA5 | secondary text (≥5.8:1) |
| primary (pine) | #24453A | #6FBF98 | primary buttons, current selection |
| focus ring (cobalt) | #2D59C8 | #8EA9F0 | `:focus-visible` everywhere |
| rail `--sidebar` | #1F2A26 | #0C1210 | navigation shell |

### Inheritance state (field level). This is the core vocabulary.

| State | Chip | Icon (lucide) | Light bg/fg | Meaning |
|---|---|---|---|---|
| 沿用 golden | neutral | `Link2` | #EEF1EF / #4A5652 | same as golden; follows golden |
| 已調整 | cobalt | `PenLine` | #E8EEFB / #2448A8 | department changed it; a muted line under it says 「於 2.2 調整」 |
| 固定 | graphite | `Lock` | #ECECEA / #4B4F4D | locked by golden (name / type / role) or system-generated (agent id) |

Every chip carries **icon + text**. Colour is never the only cue.

### Signoff stage (one vocabulary everywhere)

| Stage | Tone | Icon | Copy pattern |
|---|---|---|---|
| 草稿 | neutral | `FilePen` | 「草稿 · 尚未送審」 |
| 審核中 | warning (amber) | `Hourglass` | 「審核中 · 等 劉建志 簽核 · 已等 2 天 4 小時」 |
| 已核准（待發布） | info (cobalt) | `BadgeCheck` | 「已核准 · 等你按發布」 |
| 已駁回 | danger | `CircleX` | 「已駁回 · 看意見」, with the comment always shown |
| 已發布 | success | `CircleCheck` | 「已發布 2.3」 |

Rule (raised from wayfinding): **show only the next stop.** That means who is reviewing and how long it has waited. Never draw the whole pipeline when one sentence answers it.

### Agent status

| Status | Tone | Icon | Note |
|---|---|---|---|
| Active | success | `CirclePlay` | 接新聊天室 |
| Paused | warning | `CirclePause` | 不接新聊天室，既有的繼續 |
| Disabled | neutral-dark | `Ban` | 全部停止 |

### Semantic colours

success #1D7A44 on #E6F3EB · warning #8A5200 on #FBF1DE · danger #B3261E on #FBE9E7 · info #2448A8 on #E8EEFB. All pairs are ≥4.6:1. The dark equivalents are in theme.css and are all ≥6.9:1.

### Version ramp (charts)

Version distribution is ordered data, so it uses a **single-hue pine ramp** `--chart-1…6`: oldest is lightest, newest is darkest (reversed in dark mode). Every segment is directly labelled with its version and count.

### Permission and demo surfaces

- **Read-only:** sand ground `--readonly-bg` with a band at the top of the page: 「唯讀檢視 · 這是 製造部 的 profile，你可以瀏覽設定與版本，不能修改」 plus an `Eye` icon. Edit actions are replaced by text that says why.
- **No permission (block level):** the block keeps its frame and title. The body shows a `Lock` icon, one sentence saying who can see it, and a link back to something useful. **A block never disappears.**
- **Demo-only controls** (角色切換器, 資料狀態, 模擬簽核) live in the sidebar's bottom-left user block. Clicking the user card opens the identity switch; 模擬簽核 sits right below it. They use violet `--demo-*`, which appears nowhere else. They have a dashed outline and a 「Demo」 tag, so nobody mistakes them for product features.

## 3. Type

- One family. System CJK stack: `Noto Sans TC → PingFang TC → Microsoft JhengHei → system-ui`. **No web fonts** (internal network).
- Mono (`ui-monospace, Cascadia Mono, Consolas`) is used **only** for agent id, MCP/skill identifiers, and agents.md content. It is never used for labels.
- Fixed scale:

| Role | Size / line height | Weight |
|---|---|---|
| page title | 20 / 28 | 600 |
| section title | 16 / 24 | 600 |
| body, table | 14 / 20 | 400; emphasis 500 |
| dense data | 13 / 20 | 400 |
| meta | 12 / 16 | 400, muted colour |

- Hierarchy comes from weight and colour, not more sizes (raised from the timetable discipline).
- Numbers use tabular figures and are right-aligned in tables.
- Versions always render as `2.3` for profiles and `v3` for goldens. The two notations never mix.

## 4. Space, shape, density

- 4px base. Steps: 4 / 8 / 12 / 16 / 24 / 32.
- Table rows are 36px. Page gutter is 24px at ≥1280.
- Radius is 6px (`--radius`). Chips use 4px. Nothing is pill-rounded except status dots.
- Depth: tables and panels sit on `--card` with a 1px `--border`. Shadows appear only on overlays (popover/dialog): `0 8px 24px -8px rgb(0 0 0 / .18)`.
- No card grids as page structure, and never cards inside cards.

## 5. Signature move: 白話對照 (plain-language comparison)

Wherever a department value can differ from golden, it is shown **beside the golden value, with one sentence that says the difference in words**:

```
執行資源（harness pod）   中（M）        golden v2：小（S）     [✎ 已調整]
                          比 golden 大 1 級 · 於 2.3 調整
```

- The same sentence engine (`src/lib/domain.ts → diffContent / overrideSentence`) powers the settings tab, version-to-version comparison, signoff notes and the upgrade wizard. A non-engineer never has to read a raw diff first. The raw view is one click away for agents.md only.
- The golden reference column sits on `--subtle`, one step quieter than the department column.

Retired from the original direction B: revision triangles (△), REV columns, ECN framing. They are replaced by the three chips above.

## 6. Golden tree (merged lineage)

- The Golden Profiles page stacks every golden as a block.
  - The block header holds name, latest version, type/role, golden stage, 「N 個部門 · M 個 profile · K 個不是最新」 and the fork button.
  - Its department profile rows sit beneath (a `CornerDownRight` indent).
  - The block can be collapsed.
- Row columns: 部門 profile · profile 狀態 (ProfileLifeChip) · 版本（基於 vN）· 是否最新 · 變更卡在哪裡 (who and how long) · agent (status plus agentId, or 「生效後才會建立」).
- 「是否最新」 compares against the golden's latest **published** version.
- The viewer's own department rows get a light `adjusted-bg` tint and the text 「我的部門」.

### Two lifecycles, two vocabularies

- **Profile lifecycle** (ProfileLifeChip): 草稿（未生效） neutral · 審核中（未生效） warning · 已駁回（未生效） danger · 已核准・待發布 info · 已生效 success.
- **Agent status** (AgentStatusChip): Active / Paused / Disabled. A dev agent adds a `DevChip` (FlaskConical).
- The two never share a chip, so "the profile is in review" and "the agent is paused" cannot be confused.

## 7. Components (shadcn base, restyled)

- **Button:** primary (pine), outline, ghost, destructive (outline until hovered/focused, and never placed next to the primary action). Height 32 (sm) or 36.
- **Chip** (`components/agp/chips.tsx`): `InheritChip`, `StageChip`, `AgentStatusChip`, `VersionTag`. All are icon + text.
- **DataBlock** (`components/agp/data-block.tsx`): wraps every data region with these states: loading (skeleton shaped like the content), empty (says what to do next), error (what failed + 重試), no permission (see §2).
- **Confirm dialogs** are used only for irreversible or outward-facing actions: send for signoff, publish, rollback, status change, withdraw. Each one states its impact in a sentence, e.g. 「發布後，新聊天室會使用 2.4；目前 37 個聊天室會繼續使用 2.3」.
- **Toasts** use the same verb as the button: 發布 → 「已發布 2.4」.

## 8. Motion

- 150–200ms with `cubic-bezier(0.16, 1, 0.3, 1)`. Motion is used only for state changes: expanding a row, opening a panel, a toast.
- No page-load choreography.
- `prefers-reduced-motion` turns transitions off.

## 9. Copy

- Traditional Chinese. These stay in English: agent, golden profile, MCP, skills, agents.md, token, run, diff, fork.
- Plain verbs. Prefer 「調整」 over 「覆寫」 in UI copy, and 「golden 有新版 v3」 over "new major".
- When a technical term must appear, the Chinese comes first: 「比較差異（diff）」.
- Errors say what happened and what to do next. Empty states say what to do next.
