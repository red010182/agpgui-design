import type {
  Agent,
  AgentProfile,
  AgentStatus,
  Chatroom,
  GoldenProfile,
  InheritState,
  ProfileContent,
  ProfileVersion,
  RoleId,
  Size,
  SignoffRequest,
} from '@/types'
import { NOW, deptOf, roles } from '@/data/people'

/* ---------- Golden ---------- */

/** Latest *published* major. A major still in review never counts. */
export function latestMajor(g: GoldenProfile) {
  return g.versions.reduce((m, v) => Math.max(m, v.major), 0)
}

export function goldenVersion(g: GoldenProfile, major: number) {
  return g.versions.find((v) => v.major === major)
}

export function openGoldenRequest(g: GoldenProfile, requests: SignoffRequest[]) {
  return requests.find(
    (r) => r.targetType === 'golden' && r.targetId === g.id && (r.status === 'in-review' || r.status === 'approved')
  )
}

/** Latest unfinished golden change, including a rejected one (it stays visible until resubmitted). */
export function goldenChange(g: GoldenProfile, requests: SignoffRequest[]) {
  return [...requests]
    .reverse()
    .find((r) => r.targetType === 'golden' && r.targetId === g.id && (r.status === 'in-review' || r.status === 'approved' || r.status === 'rejected'))
}

/** Impact sentence for new chatrooms, aware of agent status. */
export function newChatroomLine(status: AgentStatus | undefined, version: string) {
  if (!status) return `核准後會建立 agent（Active），聊天室使用 ${version}。`
  if (status === 'active') return `新聊天室會使用 ${version}。`
  const word = status === 'paused' ? 'Paused（不接新聊天室）' : 'Disabled（全部停止）'
  return `agent 目前是 ${word}；恢復 Active 後，新聊天室會使用 ${version}。`
}

export function keepLine(n: number, version: string) {
  return n > 0 ? `目前 ${n} 個聊天室會繼續使用 ${version}，內容不會改變。` : `目前沒有聊天室使用 ${version}。`
}

/* ---------- Profile ---------- */

/**
 * Latest approved version; undefined while the profile has never been published.
 * New drafts always start from it. What the agent runs is `runningVersion`.
 */
export function currentVersion(p: AgentProfile): ProfileVersion | undefined {
  return p.versions[p.versions.length - 1]
}

/** The version the profile's prod agent runs for new chatrooms (green during a rollout). */
export function runningVersion(p: AgentProfile, agents: Agent[]): ProfileVersion | undefined {
  const a = prodAgent(p, agents)
  return a?.version ? p.versions.find((v) => v.version === a.version) : undefined
}

export type VersionUse = 'running' | 'candidate' | 'never' | 'rolled-back' | 'older'

/** How the agent uses a version: running, in the blue slot, never deployed, rolled back from, or simply older. */
export function versionUse(p: AgentProfile, version: string, agent?: Agent): VersionUse {
  if (!agent?.version) return 'never'
  if (agent.version === version) return 'running'
  if (agent.rollout?.candidate === version) return 'candidate'
  const ever = (agent.history ?? []).some((e) => e.to === version)
  if (!ever) return 'never'
  const i = p.versions.findIndex((v) => v.version === version)
  const r = p.versions.findIndex((v) => v.version === agent.version)
  return i > r ? 'rolled-back' : 'older'
}

export function isLive(p: AgentProfile) {
  return p.versions.length > 0
}

/** Golden major the profile is (or will be) based on. */
export function baseMajor(p: AgentProfile) {
  return currentVersion(p)?.goldenMajor ?? p.draft?.goldenMajor ?? 1
}

export function nextMinor(p: AgentProfile) {
  const c = currentVersion(p)
  return c ? `${c.goldenMajor}.${c.minor + 1}` : `${baseMajor(p)}.0`
}

/** Synthetic health per slot for a blue-green rollout. */
export function slotHealth(base: { errorRate: number; p50: number; p90: number }, candidate: boolean, anomaly?: boolean) {
  if (!candidate) return base
  if (anomaly) return { errorRate: 0.084, p50: base.p50 * 1.9, p90: base.p90 * 2.4 }
  return { errorRate: Math.max(0.002, base.errorRate * 0.8), p50: base.p50 * 0.95, p90: base.p90 * 0.92 }
}

/** How many published golden majors this profile is behind. */
export function behindBy(p: AgentProfile, g: GoldenProfile) {
  return Math.max(0, latestMajor(g) - baseMajor(p))
}

export type ProfileLife = 'draft' | 'in-review' | 'approved' | 'rejected' | 'live'

/**
 * The profile's own lifecycle: a never-published profile is draft → in review → approved / rejected;
 * once published it is live (further changes are tracked by changeStage).
 */
export function profileLife(p: AgentProfile, requests: SignoffRequest[]): ProfileLife {
  if (isLive(p)) return 'live'
  const { stage } = changeStage(p, requests)
  return stage === 'none' ? 'draft' : stage
}

export function prodAgent(p: AgentProfile, agents: Agent[]) {
  return agents.find((a) => a.profileId === p.id && a.kind === 'prod')
}

export function devAgent(p: AgentProfile, agents: Agent[]) {
  return agents.find((a) => a.profileId === p.id && a.kind === 'dev')
}

/** Content the agent is running: the published version for prod, the draft for dev. */
export function agentContent(a: Agent, p: AgentProfile) {
  return a.kind === 'dev' ? (p.draft?.content ?? currentVersion(p)?.content) : p.versions.find((v) => v.version === a.version)?.content
}

export type ChangeStage = 'none' | 'draft' | 'in-review' | 'approved' | 'rejected'

/** Where this profile's pending change stands. */
export function changeStage(p: AgentProfile, requests: SignoffRequest[]): { stage: ChangeStage; request?: SignoffRequest } {
  if (!p.draft) return { stage: 'none' }
  const req = p.draft.requestId ? requests.find((r) => r.id === p.draft!.requestId) : undefined
  if (!req || req.status === 'withdrawn') return { stage: 'draft', request: req }
  if (req.status === 'published') return { stage: 'none' }
  return { stage: req.status, request: req }
}

/* ---------- Inheritance ---------- */

export type FieldKey =
  | 'name'
  | 'type'
  | 'role'
  | 'agentId'
  | 'mcpServers'
  | 'skills'
  | 'agentsMd'
  | 'harnessPodSize'
  | 'sandboxSize'
  | 'models'

export const fieldLabel: Record<FieldKey, string> = {
  name: 'Agent 名稱',
  type: 'Agent 類型',
  role: 'Agent 角色',
  agentId: 'Agent ID',
  mcpServers: 'MCP servers',
  skills: 'Skills',
  agentsMd: 'agents.md',
  harnessPodSize: '執行資源（harness pod）',
  sandboxSize: 'Python 沙箱',
  models: '模型與 token 配額',
}

export const fieldHelp: Partial<Record<FieldKey, string>> = {
  name: '由 golden 決定，部門不能修改。',
  type: '由 golden 決定，部門不能修改。',
  role: '由 golden 決定，部門不能修改。',
  agentId: '建立時由系統產生。',
  mcpServers: '只能從 golden 提供的清單中挑選。',
  skills: '可以自由新增或移除。',
  agentsMd: '可以整份改寫；golden 的內容僅供參考。',
  harnessPodSize: '可以自由調整。',
  sandboxSize: '可以自由調整。',
  models: '可以自由調整模型與每月配額。',
}

export const editableFields: FieldKey[] = ['mcpServers', 'skills', 'agentsMd', 'harnessPodSize', 'sandboxSize', 'models']

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
const sameModels = (a: ProfileContent['models'], b: ProfileContent['models']) =>
  a.length === b.length && a.every((m) => b.some((n) => n.model === m.model && n.monthlyQuota === m.monthlyQuota))

export function sameField(key: FieldKey, a: ProfileContent, b: ProfileContent) {
  switch (key) {
    case 'mcpServers':
    case 'skills':
      return sameSet(a[key], b[key])
    case 'models':
      return sameModels(a.models, b.models)
    case 'agentsMd':
    case 'harnessPodSize':
    case 'sandboxSize':
      return a[key] === b[key]
    default:
      return true
  }
}

export function inheritState(key: FieldKey, dept: ProfileContent, golden: ProfileContent): InheritState {
  if (key === 'name' || key === 'type' || key === 'role' || key === 'agentId') return 'fixed'
  return sameField(key, dept, golden) ? 'inherit' : 'adjusted'
}

/** The most recent version in which this field changed (relative to golden at fork/upgrade). */
export function adjustedSince(key: FieldKey, p: AgentProfile, g: GoldenProfile, upTo = p.versions.length - 1) {
  let since: string | undefined
  for (let i = 0; i <= upTo; i++) {
    const v = p.versions[i]
    const prev = i === 0 || v.origin.kind === 'upgrade' ? goldenVersion(g, v.goldenMajor)?.content : p.versions[i - 1].content
    if (prev && !sameField(key, v.content, prev)) since = v.version
  }
  return since
}

/* ---------- Plain-language diff ---------- */

const sizeWord: Record<Size, string> = { S: '小（S）', M: '中（M）', L: '大（L）' }

export function sizeLabel(s: Size) {
  return sizeWord[s]
}

export function fmtTokens(n: number) {
  if (n >= 10_000) {
    const w = n / 10_000
    return `${Number.isInteger(w) ? w : w.toFixed(1)} 萬`
  }
  return n.toLocaleString('zh-TW')
}

export type DiffItem = { field: FieldKey; kind: 'add' | 'remove' | 'change'; text: string }

function lineDelta(a: string, b: string) {
  const al = a.split('\n')
  const bl = b.split('\n')
  const added = bl.filter((l) => !al.includes(l)).length
  const removed = al.filter((l) => !bl.includes(l)).length
  return { added, removed }
}

/** Describe how `b` differs from `a`, in sentences a non-engineer can read. */
export function diffContent(a: ProfileContent, b: ProfileContent): DiffItem[] {
  const out: DiffItem[] = []
  for (const s of b.mcpServers.filter((x) => !a.mcpServers.includes(x)))
    out.push({ field: 'mcpServers', kind: 'add', text: `開始使用 MCP server「${s}」` })
  for (const s of a.mcpServers.filter((x) => !b.mcpServers.includes(x)))
    out.push({ field: 'mcpServers', kind: 'remove', text: `停止使用 MCP server「${s}」` })
  for (const s of b.skills.filter((x) => !a.skills.includes(x)))
    out.push({ field: 'skills', kind: 'add', text: `新增 skill「${s}」` })
  for (const s of a.skills.filter((x) => !b.skills.includes(x)))
    out.push({ field: 'skills', kind: 'remove', text: `移除 skill「${s}」` })
  if (a.agentsMd !== b.agentsMd) {
    const d = lineDelta(a.agentsMd, b.agentsMd)
    out.push({
      field: 'agentsMd',
      kind: 'change',
      text: `改寫 agents.md（新增 ${d.added} 行、刪除 ${d.removed} 行）`,
    })
  }
  if (a.harnessPodSize !== b.harnessPodSize)
    out.push({ field: 'harnessPodSize', kind: 'change', text: `執行資源從 ${sizeWord[a.harnessPodSize]} 調為 ${sizeWord[b.harnessPodSize]}` })
  if (a.sandboxSize !== b.sandboxSize)
    out.push({ field: 'sandboxSize', kind: 'change', text: `Python 沙箱從 ${sizeWord[a.sandboxSize]} 調為 ${sizeWord[b.sandboxSize]}` })
  for (const m of b.models) {
    const old = a.models.find((x) => x.model === m.model)
    if (!old) out.push({ field: 'models', kind: 'add', text: `新增模型 ${m.model}，每月 ${fmtTokens(m.monthlyQuota)} token` })
    else if (old.monthlyQuota !== m.monthlyQuota)
      out.push({
        field: 'models',
        kind: 'change',
        text: `${m.model} 每月 token 配額從 ${fmtTokens(old.monthlyQuota)} 調為 ${fmtTokens(m.monthlyQuota)}`,
      })
  }
  for (const m of a.models.filter((x) => !b.models.some((y) => y.model === x.model)))
    out.push({ field: 'models', kind: 'remove', text: `不再使用模型 ${m.model}` })
  return out
}

/** One-line plain description of how the department value differs from golden (the signature move). */
export function overrideSentence(key: FieldKey, dept: ProfileContent, golden: ProfileContent): string {
  const items = diffContent(golden, dept).filter((d) => d.field === key)
  if (items.length === 0) return '和 golden 相同'
  if (key === 'harnessPodSize' || key === 'sandboxSize') {
    const order: Size[] = ['S', 'M', 'L']
    const delta = order.indexOf(dept[key]) - order.indexOf(golden[key])
    return delta > 0 ? `比 golden 大 ${delta} 級` : `比 golden 小 ${-delta} 級`
  }
  if (key === 'mcpServers') {
    const off = golden.mcpServers.filter((x) => !dept.mcpServers.includes(x))
    return `golden 提供 ${golden.mcpServers.length} 個，這裡不使用 ${off.join('、')}`
  }
  if (key === 'skills') {
    const add = dept.skills.filter((x) => !golden.skills.includes(x)).length
    const rm = golden.skills.filter((x) => !dept.skills.includes(x)).length
    return [add ? `多了 ${add} 個` : '', rm ? `少了 ${rm} 個` : ''].filter(Boolean).join('，') + '（相對 golden）'
  }
  if (key === 'agentsMd') {
    const d = lineDelta(golden.agentsMd, dept.agentsMd)
    return `已改寫：比 golden 多 ${d.added} 行、少 ${d.removed} 行`
  }
  return items.map((i) => i.text).join('；')
}

/* ---------- Chatrooms ---------- */

export function versionCounts(p: AgentProfile, chatrooms: Chatroom[]) {
  const mine = chatrooms.filter((c) => c.profileId === p.id)
  return p.versions.map((v) => ({ version: v.version, count: mine.filter((c) => c.version === v.version).length }))
}

/** Chatrooms relative to the version the agent runs (defaults to the latest approved one). */
export function oldVersionCount(p: AgentProfile, chatrooms: Chatroom[], running?: string) {
  const cur = running ?? currentVersion(p)?.version
  const mine = chatrooms.filter((c) => c.profileId === p.id)
  return { old: mine.filter((c) => c.version !== cur).length, total: mine.length, onCurrent: mine.filter((c) => c.version === cur).length }
}

/* ---------- Permissions ---------- */

export function roleInfo(role: RoleId) {
  return roles.find((r) => r.id === role)!
}

export function isAdmin(role: RoleId) {
  return role === 'admin'
}

/** Admin and the owning department's seed user can edit (confirmed with the user 2026-12-04). */
export function canEditProfile(role: RoleId, p: AgentProfile) {
  return isAdmin(role) || roleInfo(role).dept === p.dept
}

export function canSeeExecution(role: RoleId, p: AgentProfile) {
  return isAdmin(role) || roleInfo(role).dept === p.dept
}

export function canEditGolden(role: RoleId) {
  return isAdmin(role)
}

/** Approver for a profile request is always the owning department's manager. */
export function profileApprover(p: AgentProfile) {
  return deptOf(p.dept).managerId
}

/* ---------- Time ---------- */

export function fmtDate(isoStr: string, withTime = false) {
  const d = new Date(isoStr)
  const date = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
  if (!withTime) return date
  return `${date} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** "2 天 4 小時" style duration from `isoStr` to demo NOW. */
export function waited(isoStr: string, now: Date = NOW) {
  const ms = Math.max(0, now.getTime() - new Date(isoStr).getTime())
  const h = Math.floor(ms / 3600e3)
  const d = Math.floor(h / 24)
  if (d > 0) return `${d} 天 ${h % 24} 小時`
  if (h > 0) return `${h} 小時`
  return `${Math.max(1, Math.floor(ms / 60e3))} 分鐘`
}

export function ago(isoStr: string, now: Date = NOW) {
  return `${waited(isoStr, now)}前`
}

/** Where a golden's next version stands (mirrors changeStage for profiles). */
export function goldenStage(g: GoldenProfile, requests: SignoffRequest[]): { stage: ChangeStage; request?: SignoffRequest } {
  if (!g.draft) return { stage: 'none' }
  const req = g.draft.requestId ? requests.find((r) => r.id === g.draft!.requestId) : undefined
  if (!req || req.status === 'withdrawn') return { stage: 'draft', request: req }
  if (req.status === 'published') return { stage: 'none' }
  return { stage: req.status, request: req }
}

export function requestStage(r: SignoffRequest): ChangeStage | 'published' | 'withdrawn' {
  return r.status === 'withdrawn' ? 'withdrawn' : r.status === 'published' ? 'published' : r.status
}

export const MODEL_OPTIONS = ['claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-opus-5-5']

/**
 * Does this request still need its submitter? Approved → publish. Rejected → fix and resubmit,
 * unless a later request for the same target has already replaced it.
 */
export function needsAction(r: SignoffRequest, all: SignoffRequest[]) {
  if (r.status === 'approved') return true
  if (r.status !== 'rejected') return false
  return !all.some((x) => x.id !== r.id && x.targetId === r.targetId && x.kind === r.kind && x.submittedAt > r.submittedAt)
}
