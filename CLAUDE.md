# agpgui — notes for agents

Front-end-only demo of an AI agent management admin GUI. Based on shadcn-admin: React 19, Vite, TanStack Router (file routes), Tailwind v4, zustand, mock data. No backend.

Read first: `require.md` (the original requirement), `docs/IA.md` (information architecture and every domain rule decided so far, newest sections at the bottom), `PRODUCT.md`, `DESIGN.md`.

## Working rules (from the user)

- Reply to the user in 繁體中文. Code, identifiers and commits stay English.
- No new npm packages without asking. No `npx shadcn add` (components in `src/components/ui` are hand-maintained).
- No external network requests from the app.
- Every write changes front-end state only, goes through a confirm step and ends with a toast (`sonner`).
- Demo-only controls (role switcher, 模擬簽核, demo anomaly buttons) are violet with a dashed border, so they never look like product UI.
- Users are non-IT: plain words, chips 沿用 golden / 已調整 / 固定. Product focus is operations (維運), not version control: keep version/signoff info secondary.

## Domain model (decided by the user; keep it)

- **Golden profile** → forked by a department into an **agent profile** → first approval creates the **agent** → agent has chatrooms → runs.
- **Profile ≠ agent.** Profile = configuration with approved versions (`profile.versions`, oldest → newest) plus at most one `draft`. Agent = running instance (`status` Active/Paused/Disabled, `agent.version` = the version it runs, `rollout`, `history`).
- **Approval is final for profiles.** Approving a profile request adds the version immediately (request status is `'published'` internally, shown as 「已核准」). There is no profile 發布 step and approval never blocks editing; only an in-review request locks the draft. Goldens still have 核准 → 發布.
- **Which version runs is chosen on the agent**, never by changing the profile: 「切換版本…」 (`DeployDialog`) does a direct switch or a blue-green deploy. Rollback = switching to an older approved version; it never creates or renumbers a version.
- **Blue-green:** green = 線上 (stable), blue = 新版 (candidate), colors fixed by role. Traffic 0/10/50/100%. Old chatrooms keep running until they end. Fix-forward: deploying another version during a rollout replaces the blue slot.
- New drafts always start from the latest approved version.
- Profile page tabs: 基本信息 (default; two columns — fields left, Skills + MCP right; golden comparison only behind the 「Diff」 button) / Agent / 測試 / 版本與簽核. Version dropdown next to the profile name picks a version or the draft. Changes made on 基本信息 (skill zip upload, MCP switches) always go into the draft.

## Code map

- `src/types/index.ts` — domain types. `src/lib/domain.ts` — pure rules (`currentVersion`, `runningVersion`, `versionUse`, `changeStage`, `inheritState`, diff helpers).
- `src/stores/app-store.ts` — zustand `useApp`, all write actions (`saveDraft`, `submitProfile`, `decide`, `publish`, `deploy`, `setTraffic`, `finishRollout`, …). In-memory: reload resets data.
- `src/data/` — seed data (`profiles.ts`, `chatrooms.ts`, `mcp-catalog.ts` for MCP titles/descriptions/token estimates, …).
- `src/features/profile/` — profile pages (`index.tsx`, `settings-tab.tsx`, `versions-tab.tsx`, `edit.tsx`, `upgrade.tsx`). `src/features/agents/` — agent ops (`ops.tsx`, `rollout.tsx`, `deploy-dialog.tsx`). `src/features/requests/` — 我的申請.
- `src/components/agp/` — project components (chips, page, data-block, flow). `src/routes/_authenticated/` — routes.

## Verify before saying done

```
pnpm exec tsc -b
pnpm exec eslint src      # 0 errors (a few warnings are pre-existing)
pnpm build
pnpm dev --port 5174      # then check in a browser
```

Browser checks were done with Playwright (`node_modules/playwright`) against the dev server; drive the real UI and watch for `pageerror`.

## Open questions (not decided yet)

- Rollback across golden majors (currently blocked).
- Who approves when a platform admin submits a department's request.
- Defaults Claude chose and the user has not confirmed are listed in `docs/IA.md` (「Profile / agent rules」, 「第二輪」).
