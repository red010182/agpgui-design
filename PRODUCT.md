# Product

<!-- impeccable:product-schema 1 -->

> Source: `require.md` (user-authored brief, 2026-12-04). Facts below are taken from it; nothing is invented.

## Platform

web

## Users

- **Platform admin（平台管理員）**: maintains Golden Agent Profiles; sees every department's profiles and agent execution.
- **Department seed user（部門 seed user）**: forks a golden into a department Agent Profile, edits it and its test cases, watches own department's agents, chatrooms and full conversation content. Other departments' profiles are read-only; their execution, chatrooms and test runs are not visible.
- Many seed users are **not IT staff**: versioning, diffs and signoff status must read in plain language.
- Managers (signoff approvers) and end users never enter agpgui.

## Product Purpose

agpgui is the admin GUI of an internal AI agent management platform. It governs the chain Golden Agent Profile → Agent Profile → Agent → Chatroom → Run: who forked what, which version is live, what is waiting on signoff, and how agents behave in conversations. This round is a **GUI design demo**: front-end only, mock data, no backend.

## Positioning

Versioned inheritance under corporate signoff: every department profile is a governed fork of a golden template (major `vN` → minor `N.m`), every field states whether it follows golden, is overridden, or is locked, and every chatroom is pinned forever to the version it was born on.

## Operating Context

- Signoff happens in the company's **existing approval system**, not in agpgui. agpgui submits, shows status and approver name, and links out (fake URL in demo).
- Signoff-required: create golden, publish golden major, fork new agent profile, publish agent profile minor, upgrade profile to new golden major. Not required: rollback, agent status toggle, test case management, test runs.
- Approval states: 草稿 → 審核中 → 已核准（待發布）/ 已駁回 → 已發布. One in-review version per profile; draft locked while in review (withdraw only); rejection shows the comment and returns to draft; approval never auto-publishes.
- Agents are not machines/pods (gateway emits events to a stateless worker pool); never present an agent as a server.
- Internal network: no external fonts, CDNs or images.

## Capabilities and Constraints

- Stack: shadcn-admin template (React 19, Vite, TanStack Router, Tailwind v4, shadcn/ui). No new npm packages without asking; no `npx shadcn add`.
- UI language: Traditional Chinese; technical terms (agent, golden profile, MCP, skills, agents.md, token, run) stay English.
- Field inheritance rules (agent profile vs golden): name / type / role locked; agent id system-generated; MCP servers = subset of golden's list; skills free add/remove (inherited / added / removed); agents.md may be fully overridden (golden shown side by side as reference); harness pod size, python sandbox size, LLM models + token quota free (flag diff from golden).
- Rollback = publish old content as a new minor, no signoff, history kept.
- New golden major → "new version available" notice, not forced. Upgrade keeps department content, lists golden changes for manual adoption, carries locked fields, warns explicitly when an in-use MCP server is removed.
- Run trace shows only: messages, timeline, token usage. No span tree, tool-call detail or worker info.
- Demo-only controls: role switcher (platform admin / dept A seed user / dept B seed user) and a visually distinct "模擬簽核" control.
- Any domain rule not covered by require.md: stop and ask the user.

## Evidence on Hand

All data is mock. No real departments, people, or metrics exist; mock names must read as synthetic.

## Product Principles

1. Lineage is always one click away: any level jumps to its parent or children.
2. Every field and every version declares its state; nothing is implicit.
3. Plain-language change: diffs and impact statements a non-engineer can act on.
4. Permission is visible: read-only looks read-only; denied areas explain themselves instead of vanishing.
5. Governance is honest about time: who is reviewing, for how long, what happens on publish.

## Accessibility & Inclusion

WCAG AA contrast in light and dark; state never conveyed by color alone; keyboard operable.
