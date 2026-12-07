import type {
  DeployEvent,
  Agent,
  AgentProfile,
  AgentStatus,
  DeptId,
  ProfileContent,
  ProfileVersion,
  SignoffEvent,
  SignoffRequest,
} from '@/types'
import { goldens } from './goldens'
import { deptOf } from './people'

type Patch = (c: ProfileContent) => ProfileContent

type Step =
  | { kind: 'fork'; at: string; goldenMajor: number; summary: string; patch?: Patch }
  | { kind: 'edit'; at: string; summary: string; patch: Patch }
  | { kind: 'upgrade'; at: string; goldenMajor: number; summary: string; patch?: Patch }
  | { kind: 'rollback'; at: string; from: string; summary: string }

type Spec = {
  id: string
  agentId: string
  goldenId: string
  dept: DeptId
  label: string
  status: AgentStatus
  steps: Step[]
}

const day = 864e5
const iso = (d: Date) => d.toISOString()
let extSeq = 2000

function goldenContent(goldenId: string, major: number) {
  const g = goldens.find((x) => x.id === goldenId)!
  return structuredClone(g.versions.find((v) => v.major === major)!.content)
}

/** Deploy history per seeded profile: every seeded publish was deployed at once; a rollback step only moves the agent. */
const seededRuns = new Map<string, { version: string; history: DeployEvent[] }>()

function build(spec: Spec, requests: SignoffRequest[]): AgentProfile {
  const seed = deptOf(spec.dept).seedUserId
  const mgr = deptOf(spec.dept).managerId
  const versions: ProfileVersion[] = []
  const history: DeployEvent[] = []
  let running = ''
  for (const step of spec.steps) {
    if (step.kind === 'rollback') {
      // rollback is agent-side: the agent runs an older approved version; no profile version is created
      history.push({ at: step.at, by: seed, kind: 'rollback', from: running, to: step.from, text: `回滾：${running} → ${step.from}：${step.summary}` })
      running = step.from
      continue
    }
    const prev = versions.at(-1)
    let content: ProfileContent
    let goldenMajor: number
    let minor: number
    if (step.kind === 'fork') {
      goldenMajor = step.goldenMajor
      minor = 0
      content = step.patch
        ? step.patch(goldenContent(spec.goldenId, goldenMajor))
        : goldenContent(spec.goldenId, goldenMajor)
    } else if (step.kind === 'upgrade') {
      goldenMajor = step.goldenMajor
      minor = 0
      content = step.patch ? step.patch(structuredClone(prev!.content)) : structuredClone(prev!.content)
    } else {
      goldenMajor = prev!.goldenMajor
      minor = prev!.minor + 1
      content = step.patch(structuredClone(prev!.content))
    }
    const version = `${goldenMajor}.${minor}`
    let requestId: string | undefined
    {
      requestId = `req-${spec.id}-${version}`
      const pub = new Date(step.at)
      // office hours: submitted two days before at 10:15, approved the day before at 16:30
      const sub = new Date(pub.getTime() - 2 * day)
      sub.setHours(10, 15, 0, 0)
      const appr = new Date(pub.getTime() - 1 * day)
      appr.setHours(16, 30, 0, 0)
      const events: SignoffEvent[] = [
        { at: iso(sub), type: 'submitted', by: seed },
        { at: iso(appr), type: 'approved', by: mgr, comment: '同意。' },
      ]
      requests.push({
        id: requestId,
        kind: step.kind === 'fork' ? 'profile-fork' : step.kind === 'upgrade' ? 'profile-upgrade' : 'profile-minor',
        targetType: 'profile',
        targetId: spec.id,
        proposedVersion: version,
        content,
        note: step.summary,
        status: 'published',
        submittedBy: seed,
        submittedAt: iso(sub),
        approverId: mgr,
        externalId: `SO-26-${String(extSeq++).padStart(5, '0')}`,
        events,
      })
    }
    versions.push({
      version,
      goldenMajor,
      minor,
      content,
      origin:
        step.kind === 'fork'
          ? { kind: 'fork', goldenMajor }
          : step.kind === 'upgrade'
            ? { kind: 'upgrade', goldenMajor }
            : { kind: 'edit' },
      summary: step.summary,
      publishedAt: step.at,
      publishedBy: mgr, // a profile version takes effect when the manager approves it
      requestId,
    })
    history.push(
      running
        ? { at: step.at, by: seed, kind: 'switch', from: running, to: version, text: `切換：${running} → ${version}` }
        : { at: step.at, by: seed, kind: 'first', to: version, text: `建立 agent，執行 ${version}` }
    )
    running = version
  }
  seededRuns.set(spec.id, { version: running, history })
  const firstAt = versions[0].publishedAt
  const forkReq = requests.find((r) => r.id === versions[0].requestId)
  return {
    id: spec.id,
    goldenId: spec.goldenId,
    dept: spec.dept,
    label: spec.label,
    versions,
    createdAt: forkReq?.submittedAt ?? firstAt,
    createdBy: seed,
  }
}

export function endpointFor(agentId: string) {
  return `https://agw.example.internal/agents/${agentId}`
}

/** The prod agent is created when the profile is first published. */
function agentFor(spec: Spec, profile: AgentProfile): Agent {
  return {
    id: `a-${spec.id}`,
    agentId: spec.agentId,
    profileId: spec.id,
    kind: 'prod',
    endpoint: endpointFor(spec.agentId),
    status: spec.status,
    createdAt: profile.versions[0].publishedAt,
    createdBy: deptOf(spec.dept).seedUserId,
    ...seededRuns.get(spec.id),
  }
}

const without = (list: string[], ...xs: string[]) => list.filter((x) => !xs.includes(x))

const specs: Spec[] = [
  {
    id: 'p01', agentId: 'rpt-qa-0142', goldenId: 'g-report', dept: 'A', label: '品保週報', status: 'active',
    steps: [
      { kind: 'fork', at: '2026-07-08T16:00:00+08:00', goldenMajor: 2, summary: '從報表助理 v2 建立品保週報。不使用 Jira。', patch: (c) => ({ ...c, mcpServers: without(c.mcpServers, 'jira') }) },
      { kind: 'edit', at: '2026-08-12T11:00:00+08:00', summary: '新增「不良柏拉圖」skill。', patch: (c) => ({ ...c, skills: [...c.skills, 'defect-pareto'] }) },
      { kind: 'edit', at: '2026-09-30T17:30:00+08:00', summary: '改寫 agents.md：週報改為依產線分段，並加上 8D 追蹤欄位。', patch: (c) => ({ ...c, agentsMd: QA_AGENTS_MD }) },
      { kind: 'edit', at: '2026-11-05T09:40:00+08:00', summary: '月底結算量大，每月 token 配額提高到 250 萬；執行資源加大到 M。', patch: (c) => ({ ...c, harnessPodSize: 'M', models: [{ ...c.models[0], monthlyQuota: 2_500_000 }] }) },
    ],
  },
  {
    id: 'p02', agentId: 'rsh-qa-0077', goldenId: 'g-research', dept: 'A', label: '異常分析', status: 'active',
    steps: [
      { kind: 'fork', at: '2026-08-20T10:00:00+08:00', goldenMajor: 2, summary: '從研究助理 v2 建立異常分析。', patch: (c) => ({ ...c, mcpServers: without(c.mcpServers, 'patent-search') }) },
      { kind: 'edit', at: '2026-10-14T15:00:00+08:00', summary: '新增「失效模式比對」skill。', patch: (c) => ({ ...c, skills: [...c.skills, 'fmea-lookup'] }) },
    ],
  },
  {
    id: 'p03', agentId: 'act-qa-0031', goldenId: 'g-action', dept: 'A', label: '品保工單', status: 'paused',
    steps: [
      { kind: 'fork', at: '2026-05-02T10:00:00+08:00', goldenMajor: 1, summary: '從工單執行 v1 建立品保工單。' },
      { kind: 'edit', at: '2026-06-10T14:00:00+08:00', summary: '加入「批次開立」skill。', patch: (c) => ({ ...c, skills: [...c.skills, 'batch-create'] }) },
      { kind: 'edit', at: '2026-07-01T09:00:00+08:00', summary: '移除審核檢查 skill（試行）。', patch: (c) => ({ ...c, skills: without(c.skills, 'approval-check') }) },
      { kind: 'rollback', at: '2026-07-03T18:10:00+08:00', from: '1.1', summary: '回到 1.1：移除審核檢查後出現未授權開單，恢復原設定。' },
    ],
  },
  {
    id: 'p04', agentId: 'rpt-mfg-0208', goldenId: 'g-report', dept: 'B', label: '產線日報', status: 'active',
    steps: [
      { kind: 'fork', at: '2026-11-20T10:00:00+08:00', goldenMajor: 3, summary: '從報表助理 v3 建立產線日報。' },
      { kind: 'edit', at: '2026-11-26T16:00:00+08:00', summary: '日報需要即時資料，Python 沙箱加大到 M。', patch: (c) => ({ ...c, sandboxSize: 'M' }) },
    ],
  },
  {
    id: 'p05', agentId: 'rsh-mfg-0119', goldenId: 'g-research', dept: 'B', label: '製程研究', status: 'disabled',
    steps: [
      { kind: 'fork', at: '2026-03-05T10:00:00+08:00', goldenMajor: 1, summary: '從研究助理 v1 建立製程研究。' },
      { kind: 'edit', at: '2026-04-11T10:00:00+08:00', summary: '加入製程參數表 skill。', patch: (c) => ({ ...c, skills: [...c.skills, 'recipe-table'] }) },
      { kind: 'edit', at: '2026-05-20T10:00:00+08:00', summary: '不使用專利檢索。', patch: (c) => ({ ...c, mcpServers: without(c.mcpServers, 'patent-search') }) },
      { kind: 'edit', at: '2026-06-18T10:00:00+08:00', summary: '每月 token 配額降到 200 萬。', patch: (c) => ({ ...c, models: [{ ...c.models[0], monthlyQuota: 2_000_000 }] }) },
    ],
  },
  {
    id: 'p06', agentId: 'act-mfg-0254', goldenId: 'g-action', dept: 'B', label: '換線工單', status: 'active',
    steps: [
      { kind: 'fork', at: '2026-10-01T10:00:00+08:00', goldenMajor: 2, summary: '從工單執行 v2 建立換線工單。' },
      { kind: 'edit', at: '2026-11-12T10:00:00+08:00', summary: '加入換線檢查表 skill。', patch: (c) => ({ ...c, skills: [...c.skills, 'changeover-checklist'] }) },
    ],
  },
  {
    id: 'p07', agentId: 'rpt-pe-0063', goldenId: 'g-report', dept: 'C', label: '測試報表', status: 'active',
    steps: [
      { kind: 'fork', at: '2026-04-01T10:00:00+08:00', goldenMajor: 1, summary: '從報表助理 v1 建立測試報表。' },
      { kind: 'edit', at: '2026-05-15T10:00:00+08:00', summary: '加入良率分析 skill。', patch: (c) => ({ ...c, skills: [...c.skills, 'yield-analysis'] }) },
      { kind: 'edit', at: '2026-08-08T10:00:00+08:00', summary: '執行資源加大到 L。', patch: (c) => ({ ...c, harnessPodSize: 'L' }) },
    ],
  },
  {
    id: 'p08', agentId: 'rsh-pe-0091', goldenId: 'g-research', dept: 'C', label: '失效分析', status: 'active',
    steps: [{ kind: 'fork', at: '2026-09-01T10:00:00+08:00', goldenMajor: 2, summary: '從研究助理 v2 建立失效分析。' }],
  },
  {
    id: 'p09', agentId: 'rpt-rd-0170', goldenId: 'g-report', dept: 'D', label: '研發週報', status: 'active',
    steps: [
      { kind: 'fork', at: '2026-07-20T10:00:00+08:00', goldenMajor: 2, summary: '從報表助理 v2 建立研發週報。', patch: (c) => ({ ...c, mcpServers: without(c.mcpServers, 'mes-query') }) },
      { kind: 'upgrade', at: '2026-11-25T10:00:00+08:00', goldenMajor: 3, summary: '升級到報表助理 v3，改用 sheet-writer。', patch: (c) => ({ ...c, mcpServers: ['sharepoint', 'jira', 'sheet-writer'], skills: without(c.skills, 'ocr') }) },
      { kind: 'edit', at: '2026-12-02T10:00:00+08:00', summary: '輕量模型配額降到 100 萬。', patch: (c) => ({ ...c, models: c.models.map((m) => (m.model.includes('haiku') ? { ...m, monthlyQuota: 1_000_000 } : m)) }) },
    ],
  },
  {
    id: 'p10', agentId: 'act-rd-0188', goldenId: 'g-action', dept: 'D', label: '料號申請', status: 'active',
    steps: [
      { kind: 'fork', at: '2026-09-30T10:00:00+08:00', goldenMajor: 2, summary: '從工單執行 v2 建立料號申請。', patch: (c) => ({ ...c, mcpServers: without(c.mcpServers, 'spc-query') }) },
      { kind: 'edit', at: '2026-10-21T10:00:00+08:00', summary: '加入料號規則 skill。', patch: (c) => ({ ...c, skills: [...c.skills, 'part-number-rules'] }) },
      { kind: 'edit', at: '2026-11-19T10:00:00+08:00', summary: 'Python 沙箱加大到 M。', patch: (c) => ({ ...c, sandboxSize: 'M' }) },
    ],
  },
]

const QA_AGENTS_MD = `# 品保週報

你負責彙整品質工程部的每週品質報告。

## 原則
- 數字一律標示資料來源與擷取時間
- 不推測沒有資料支持的原因
- 依產線分段，每段先寫結論再列數據

## 輸出
1. 本週結論（每條產線一句）
2. 不良率與 DPPM 表
3. 8D 追蹤：編號、負責人、到期日、目前狀態
4. 下週關注事項

## 隱私
- 報表中不得出現個人工號`

export function buildProfiles() {
  const requests: SignoffRequest[] = []
  const profiles = specs.map((s) => build(s, requests))
  const agents = specs.map((s, i) => agentFor(s, profiles[i]))

  const p = (id: string) => profiles.find((x) => x.id === id)!

  // p01: 2.4 in review
  const p01 = p('p01')
  const p01Draft: ProfileContent = {
    ...structuredClone(p01.versions.at(-1)!.content),
    sandboxSize: 'M',
    skills: without(p01.versions.at(-1)!.content.skills, 'chart-render').concat('spc-chart'),
  }
  requests.push({
    id: 'req-p01-2.4', kind: 'profile-minor', targetType: 'profile', targetId: 'p01', proposedVersion: '2.4',
    content: p01Draft,
    note: '圖表改用 SPC 管制圖 skill；Python 沙箱加大到 M 以處理整月資料。',
    status: 'in-review', submittedBy: 'u-a', submittedAt: '2026-12-02T10:15:00+08:00', approverId: 'u-a-mgr', externalId: 'SO-26-02411', baseVersion: '2.3',
    events: [{ at: '2026-12-02T10:15:00+08:00', type: 'submitted', by: 'u-a' }],
  })
  p01.draft = { content: p01Draft, baseVersion: '2.3', goldenMajor: 2, updatedAt: '2026-12-02T10:10:00+08:00', requestId: 'req-p01-2.4' }

  // p02: 2.2 approved (= an approved version); the agent still runs 2.1 until someone deploys it
  const p02 = p('p02')
  const p02Draft: ProfileContent = {
    ...structuredClone(p02.versions.at(-1)!.content),
    agentsMd: `${p02.versions.at(-1)!.content.agentsMd}

## 異常分析
- 先列出可能原因，再依證據強弱排序
- 每個原因標示「已證實／待驗證」`,
  }
  requests.push({
    id: 'req-p02-2.2', kind: 'profile-minor', targetType: 'profile', targetId: 'p02', proposedVersion: '2.2',
    content: p02Draft,
    note: 'agents.md 新增異常分析的回答順序：先列原因，再依證據排序。',
    status: 'published', submittedBy: 'u-a', submittedAt: '2026-11-28T09:00:00+08:00', approverId: 'u-a-mgr', externalId: 'SO-26-02388', baseVersion: '2.1',
    events: [
      { at: '2026-11-28T09:00:00+08:00', type: 'submitted', by: 'u-a' },
      { at: '2026-12-03T17:42:00+08:00', type: 'approved', by: 'u-a-mgr', comment: '可以，部署後請觀察一週。' },
    ],
  })
  p02.versions.push({
    version: '2.2', goldenMajor: 2, minor: 2, content: p02Draft, origin: { kind: 'edit' },
    summary: 'agents.md 新增異常分析的回答順序：先列原因，再依證據排序。',
    publishedAt: '2026-12-03T17:42:00+08:00', publishedBy: 'u-a-mgr', requestId: 'req-p02-2.2',
  })

  // p04: 3.2 rejected, back to draft
  const p04 = p('p04')
  const p04Draft: ProfileContent = {
    ...structuredClone(p04.versions.at(-1)!.content),
    models: p04.versions.at(-1)!.content.models.map((m) => (m.model.includes('sonnet') ? { ...m, monthlyQuota: 5_000_000 } : m)),
  }
  requests.push({
    id: 'req-p04-3.2', kind: 'profile-minor', targetType: 'profile', targetId: 'p04', proposedVersion: '3.2',
    content: p04Draft,
    note: '日報加入夜班資料，主要模型每月 token 配額提高到 500 萬。',
    status: 'rejected', submittedBy: 'u-b', submittedAt: '2026-11-28T11:30:00+08:00', approverId: 'u-b-mgr', externalId: 'SO-26-02392', baseVersion: '3.1',
    events: [
      { at: '2026-11-28T11:30:00+08:00', type: 'submitted', by: 'u-b' },
      { at: '2026-12-01T09:05:00+08:00', type: 'rejected', by: 'u-b-mgr', comment: '500 萬超出部門年度預算。請降到 300 萬以內，並附上夜班尖峰的實際用量後再送。' },
    ],
  })
  p04.draft = { content: p04Draft, baseVersion: '3.1', goldenMajor: 3, updatedAt: '2026-12-01T09:05:00+08:00', requestId: 'req-p04-3.2' }

  // p11: brand-new fork, still a draft — no agent yet, a dev agent is running for testing
  const p11Content: ProfileContent = (() => {
    const c = goldenContent('g-report', 3)
    return { ...c, skills: [...c.skills, 'complaint-classify'], mcpServers: without(c.mcpServers, 'jira') }
  })()
  profiles.push({
    id: 'p11', goldenId: 'g-report', dept: 'A', label: '客訴週報', versions: [],
    draft: { content: p11Content, baseVersion: '', goldenMajor: 3, updatedAt: '2026-12-04T11:20:00+08:00' },
    createdAt: '2026-12-03T14:00:00+08:00', createdBy: 'u-a',
  })
  agents.push({
    id: 'a-p11-dev', agentId: 'dev-rpt-qa-p11', profileId: 'p11', kind: 'dev', endpoint: endpointFor('dev-rpt-qa-p11'),
    status: 'active', createdAt: '2026-12-04T11:25:00+08:00', createdBy: 'u-a', expiresAt: '2026-12-05T11:25:00+08:00',
  })

  // p12: new fork waiting for signoff — the agent will exist only after it is published
  const p12Content = goldenContent('g-action', 2)
  profiles.push({
    id: 'p12', goldenId: 'g-action', dept: 'B', label: '設備保養工單', versions: [],
    draft: { content: p12Content, baseVersion: '', goldenMajor: 2, updatedAt: '2026-12-03T09:40:00+08:00', requestId: 'req-p12-2.0' },
    createdAt: '2026-12-02T16:00:00+08:00', createdBy: 'u-b',
  })
  requests.push({
    id: 'req-p12-2.0', kind: 'profile-fork', targetType: 'profile', targetId: 'p12', proposedVersion: '2.0',
    content: p12Content,
    note: '製造部建立「設備保養工單」，沿用工單執行 v2 的設定。',
    status: 'in-review', submittedBy: 'u-b', submittedAt: '2026-12-03T09:45:00+08:00', approverId: 'u-b-mgr', externalId: 'SO-26-02405',
    events: [{ at: '2026-12-03T09:45:00+08:00', type: 'submitted', by: 'u-b' }],
  })

  return { profiles, requests, agents }
}
