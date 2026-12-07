import { create } from 'zustand'
import type {
  Agent,
  AgentProfile,
  AgentRole,
  AgentStatus,
  AgentType,
  Chatroom,
  DataState,
  DeptId,
  GoldenProfile,
  PendingCreate,
  ProfileContent,
  ProfileVersion,
  RoleId,
  SignoffKind,
  SignoffRequest,
  TestCase,
  TestRun,
} from '@/types'
import { buildChatrooms } from '@/data/chatrooms'
import { goldenRequests, goldens as seedGoldens, researchV3Proposed } from '@/data/goldens'
import { NOW, PLATFORM_ADMIN_MANAGER_ID, deptOf, roles } from '@/data/people'
import { buildProfiles, endpointFor } from '@/data/profiles'
import { testCases as seedCases, testRuns as seedRuns } from '@/data/tests'
import { baseMajor, changeStage, currentVersion, isLive, latestMajor, nextMinor } from '@/lib/domain'

const loadedAt = Date.now()
/** Demo clock: starts at the fixed NOW and moves with real time. */
export function demoNow() {
  return new Date(NOW.getTime() + (Date.now() - loadedAt))
}

export type DeployMode = 'switch' | 'bluegreen'

export type Result = { ok: true; message: string; id?: string } | { ok: false; message: string }

type AppState = {
  role: RoleId
  dataState: DataState
  goldens: GoldenProfile[]
  profiles: AgentProfile[]
  pendingCreates: PendingCreate[]
  agents: Agent[]
  requests: SignoffRequest[]
  chatrooms: Chatroom[]
  testCases: TestCase[]
  testRuns: TestRun[]
  /** profileId → version label currently running a test run */
  runningTests: Record<string, string | undefined>

  setRole: (role: RoleId) => void
  setDataState: (s: DataState) => void
  /** Demo-only: stands in for the company approval system. */
  decide: (requestId: string, decision: 'approve' | 'reject', comment: string) => Result
  withdraw: (requestId: string) => Result
  /** rejected fork / golden-create: close it and drop the pending item */
  abandonCreate: (requestId: string) => Result
  /**
   * Publish = the version becomes an approved, usable version of the profile.
   * deploy says what the agent does with it: blue-green, switch, or nothing yet ('none').
   * A first publish always creates the agent running x.0.
   */
  publish: (requestId: string, deploy?: DeployMode | 'none') => Result
  /** Agent-side: run another approved version (rollback = an older one). No signoff, no new version. */
  deploy: (agentId: string, version: string, mode: DeployMode, reason?: string) => Result
  setTraffic: (agentId: string, pct: number) => Result
  setAnomaly: (agentId: string, on: boolean) => Result
  /** blue-green: put every new chatroom back on the stable version and drop the candidate */
  abortRollout: (agentId: string) => Result
  /** blue-green: the old slot stops taking chatrooms; the candidate becomes 生效 */
  finishRollout: (agentId: string) => Result
  setAgentStatus: (agentId: string, status: AgentStatus) => Result

  saveDraft: (profileId: string, content: ProfileContent, goldenMajor?: number) => Result
  discardDraft: (profileId: string) => Result
  submitProfile: (profileId: string, note: string) => Result
  /** fork = create a profile in draft; it gets an agent only after its first publish */
  createFork: (input: { goldenId: string; dept: DeptId; label: string }) => Result
  /** delete a profile that was never published */
  deleteProfile: (profileId: string) => Result
  startDevAgent: (profileId: string) => Result
  stopDevAgent: (profileId: string) => Result
  saveGoldenDraft: (goldenId: string, content: ProfileContent) => Result
  discardGoldenDraft: (goldenId: string) => Result
  submitGolden: (goldenId: string, note: string) => Result
  submitGoldenCreate: (input: { name: string; type: AgentType; role: AgentRole; description: string; content: ProfileContent; note: string; resubmitOf?: string }) => Result

  saveTestCase: (tc: Omit<TestCase, 'updatedAt' | 'id'> & { id?: string }) => Result
  deleteTestCase: (id: string) => Result
  runTests: (profileId: string, version: string, draft: boolean) => Result
}

function seed() {
  const { profiles, requests, agents } = buildProfiles()
  const goldens = structuredClone(seedGoldens).map((g) =>
    g.id === 'g-research'
      ? { ...g, draft: { content: structuredClone(researchV3Proposed), updatedAt: '2026-12-01T14:00:00+08:00', requestId: 'req-g-research-3' } }
      : g
  )
  const chatrooms = buildChatrooms(profiles, agents, (p) => goldens.find((g) => g.id === p.goldenId)!.type)
  return {
    goldens,
    profiles,
    agents,
    pendingCreates: [] as PendingCreate[],
    requests: [...goldenRequests(), ...requests],
    chatrooms,
    testCases: structuredClone(seedCases),
    testRuns: structuredClone(seedRuns),
  }
}

/**
 * Agent-side version change. switch: the agent runs `version` for new chatrooms now (older = rollback).
 * bluegreen: `version` goes to the new-version slot (blue) at 0% traffic, replacing what was there.
 */
function deployTo(
  agents: Agent[],
  agentId: string,
  p: AgentProfile,
  version: string,
  mode: DeployMode,
  by: string,
  at: string,
  reason?: string
): { ok: true; agents: Agent[]; message: string } | { ok: false; message: string } {
  const a = agents.find((x) => x.id === agentId)
  const target = p.versions.find((v) => v.version === version)
  if (!a || a.kind !== 'prod' || !target) return { ok: false, message: '找不到這個版本或 agent。' }
  const running = p.versions.find((v) => v.version === a.version)
  if (running && target.goldenMajor < running.goldenMajor)
    return { ok: false, message: `${version} 屬於 golden v${target.goldenMajor}，agent 目前執行 v${running.goldenMajor} 的版本，不能切回較舊的 golden 版本。` }
  const older = running ? p.versions.indexOf(target) < p.versions.indexOf(running) : false
  const ro = a.rollout
  const why = reason ? `：${reason}` : ''
  const put = (patch: Partial<Agent>) => agents.map((x) => (x.id === agentId ? { ...x, ...patch } : x))

  if (mode === 'switch') {
    if (ro) return { ok: false, message: '藍綠部署進行中，請先放棄新版或下線舊版，再直接切換。' }
    if (version === a.version) return { ok: false, message: `agent 已經在執行 ${version}。` }
    return {
      ok: true,
      agents: put({
        version,
        history: [...(a.history ?? []), { at, by, kind: older ? 'rollback' : 'switch', from: a.version, to: version, text: `${older ? '回滾' : '切換'}：${a.version} → ${version}${why}` }],
      }),
      message: `agent 改為執行 ${version}（${older ? '回滾' : '直接切換'}），新聊天室使用 ${version}`,
    }
  }
  if (ro) {
    if (version === ro.candidate) return { ok: false, message: `${version} 已經在新版（藍）。` }
    if (version === ro.stable) return { ok: false, message: `${version} 是線上（綠）的版本。` }
    return {
      ok: true,
      agents: put({
        rollout: {
          ...ro,
          candidate: version,
          traffic: 0,
          anomaly: false,
          events: [...ro.events, { at, by, text: `${version} 取代 ${ro.candidate} 部署到新版（藍），流量歸零重新開始${why}` }],
        },
        history: [...(a.history ?? []), { at, by, kind: 'replace', from: ro.candidate, to: version, text: `新版（藍）${ro.candidate} 由 ${version} 取代${why}` }],
      }),
      message: `${version} 部署到新版（藍），取代 ${ro.candidate}；流量 0%`,
    }
  }
  if (version === a.version) return { ok: false, message: `agent 已經在執行 ${version}。` }
  return {
    ok: true,
    agents: put({
      rollout: {
        stable: a.version!,
        candidate: version,
        traffic: 0,
        startedAt: at,
        startedBy: by,
        events: [{ at, by, text: `${version} 部署到新版（藍），線上（綠）維持 ${a.version}，流量 0%${why}` }],
      },
      history: [...(a.history ?? []), { at, by, kind: 'bluegreen', from: a.version, to: version, text: `開始藍綠部署：${a.version} → ${version}${why}` }],
    }),
    message: `${version} 部署到新版（藍），還沒接流量；線上仍是 ${a.version}`,
  }
}

function actorId(role: RoleId) {
  return roles.find((r) => r.id === role)!.userId
}

let seq = 1
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${seq++}`
let ext = 2500
const extId = () => `SO-26-${String(ext++).padStart(5, '0')}`

/** Deterministic pseudo result so the same case/version gives the same verdict. */
function verdict(caseId: string, version: string) {
  let h = 2166136261
  for (const ch of caseId + '|' + version) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return ((h >>> 0) % 100) >= 18
}

const isOpen = (r?: SignoffRequest) => !!r && (r.status === 'in-review' || r.status === 'approved')

export const useApp = create<AppState>()((set, get) => {
  const newRequest = (
    input: Pick<SignoffRequest, 'kind' | 'targetType' | 'targetId' | 'proposedVersion' | 'content' | 'note' | 'approverId'> & { baseVersion?: string }
  ): SignoffRequest => {
    const at = demoNow().toISOString()
    const by = actorId(get().role)
    return {
      id: uid('req'),
      ...input,
      status: 'in-review',
      submittedBy: by,
      submittedAt: at,
      externalId: extId(),
      events: [{ at, type: 'submitted', by }],
    }
  }

  return {
    role: 'seed-A',
    dataState: 'normal',
    runningTests: {},
    ...seed(),

    setRole: (role) => set({ role }),
    setDataState: (dataState) => set({ dataState }),

    decide: (requestId, decision, comment) => {
      const req = get().requests.find((r) => r.id === requestId)
      if (!req || req.status !== 'in-review') return { ok: false, message: '這筆申請已不在審核中。' }
      const at = demoNow().toISOString()
      set({
        requests: get().requests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: decision === 'approve' ? 'approved' : 'rejected',
                events: [...r.events, { at, type: decision === 'approve' ? 'approved' : 'rejected', by: r.approverId, comment: comment || undefined }],
              }
            : r
        ),
      })
      // profile: approval is final — the version joins the profile at once (the agent switches separately)
      if (decision === 'approve' && req.targetType === 'profile') {
        const r = get().publish(requestId, 'none')
        return r.ok ? { ok: true, message: `已模擬核准。${r.message}`, id: r.id } : r
      }
      return { ok: true, message: decision === 'approve' ? `已模擬核准 ${req.proposedVersion}` : `已模擬駁回 ${req.proposedVersion}` }
    },

    withdraw: (requestId) => {
      const req = get().requests.find((r) => r.id === requestId)
      if (!req || (req.status !== 'in-review' && req.status !== 'approved')) return { ok: false, message: '只有審核中或已核准未發布的申請可以撤回。' }
      const at = demoNow().toISOString()
      set({
        requests: get().requests.map((r) =>
          r.id === requestId ? { ...r, status: 'withdrawn', events: [...r.events, { at, type: 'withdrawn', by: actorId(get().role) }] } : r
        ),
        // a withdrawn golden-create has nothing to edit afterwards: drop the pending item
        pendingCreates: get().pendingCreates.filter((p) => p.requestId !== requestId),
      })
      return { ok: true, message: req.kind === 'golden-create' ? '已撤回建立申請。' : '已撤回申請，草稿可以再編輯。' }
    },

    abandonCreate: (requestId) => {
      const req = get().requests.find((r) => r.id === requestId)
      if (!req || req.status !== 'rejected') return { ok: false, message: '只有被駁回的申請可以放棄。' }
      const at = demoNow().toISOString()
      set({
        requests: get().requests.map((r) =>
          r.id === requestId ? { ...r, status: 'withdrawn', events: [...r.events, { at, type: 'withdrawn', by: actorId(get().role) }] } : r
        ),
        pendingCreates: get().pendingCreates.filter((p) => p.requestId !== requestId),
      })
      return { ok: true, message: '已放棄這個申請。' }
    },

    publish: (requestId, deploy = 'bluegreen') => {
      const s = get()
      const req = s.requests.find((r) => r.id === requestId)
      if (!req || req.status !== 'approved') return { ok: false, message: '只有已核准的申請可以發布。' }
      const at = demoNow().toISOString()
      const by = actorId(s.role)
      const requests = s.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'published' as const,
              // profile versions take effect on approval; only goldens have a separate 發布 step
              events: req.targetType === 'profile' ? r.events : [...r.events, { at, type: 'published' as const, by }],
            }
          : r
      )

      if (req.kind === 'golden-create') {
        const pc = s.pendingCreates.find((p) => p.id === req.targetId && p.kind === 'golden')
        if (!pc || pc.kind !== 'golden') return { ok: false, message: '找不到這個 golden 的建立資料。' }
        const g: GoldenProfile = {
          id: `g-${pc.id}`,
          name: pc.name,
          type: pc.type,
          role: pc.role,
          description: pc.description,
          versions: [{ major: 1, content: pc.content, summary: req.note, publishedAt: at, publishedBy: by, requestId }],
        }
        set({ requests, goldens: [...s.goldens, g], pendingCreates: s.pendingCreates.filter((p) => p.id !== pc.id) })
        return { ok: true, message: `已發布 golden ${g.name} v1`, id: g.id }
      }

      if (req.kind === 'golden-major') {
        const major = Number(req.proposedVersion.replace('v', ''))
        set({
          requests,
          goldens: s.goldens.map((g) =>
            g.id === req.targetId
              ? { ...g, draft: undefined, versions: [...g.versions, { major, content: req.content, summary: req.note, publishedAt: at, publishedBy: by, requestId }] }
              : g
          ),
        })
        return { ok: true, message: `已發布 golden ${req.proposedVersion}` }
      }

      if (req.kind === 'profile-fork') {
        const p = s.profiles.find((x) => x.id === req.targetId)
        if (!p) return { ok: false, message: '找不到這個 profile。' }
        const golden = s.goldens.find((g) => g.id === p.goldenId)!
        const major = Number(req.proposedVersion.split('.')[0])
        const prefix = { report: 'rpt', action: 'act', research: 'rsh' }[golden.type]
        const deptCode = { A: 'qa', B: 'mfg', C: 'pe', D: 'rd' }[p.dept]
        const agentId = `${prefix}-${deptCode}-${String(300 + s.agents.length).padStart(4, '0')}`
        const v: ProfileVersion = {
          version: `${major}.0`,
          goldenMajor: major,
          minor: 0,
          content: req.content,
          origin: { kind: 'fork', goldenMajor: major },
          summary: req.note,
          publishedAt: at,
          publishedBy: req.approverId, // profile versions take effect on approval
          requestId,
        }
        const agent: Agent = {
          id: `a-${p.id}`,
          agentId,
          profileId: p.id,
          kind: 'prod',
          endpoint: endpointFor(agentId),
          status: 'active', // confirmed with the user: a published fork starts Active
          createdAt: at,
          createdBy: by,
          version: v.version,
          history: [{ at, by, kind: 'first', to: v.version, text: `建立 agent，執行 ${v.version}` }],
        }
        set({
          requests,
          profiles: s.profiles.map((x) => (x.id === p.id ? { ...x, versions: [v], draft: undefined } : x)),
          // the dev agent has served its purpose once the real agent exists
          agents: [...s.agents.filter((a) => !(a.profileId === p.id && a.kind === 'dev')), agent],
        })
        return { ok: true, message: `${p.label} ${v.version} 已核准，已建立 agent ${agentId}（Active）執行 ${v.version}`, id: agent.id }
      }

      const p = s.profiles.find((x) => x.id === req.targetId)!
      const upgrade = req.kind === 'profile-upgrade'
      const latest = currentVersion(p)!
      const goldenMajor = upgrade ? Number(req.proposedVersion.split('.')[0]) : latest.goldenMajor
      const minor = upgrade ? 0 : latest.minor + 1
      const v: ProfileVersion = {
        version: `${goldenMajor}.${minor}`,
        goldenMajor,
        minor,
        content: req.content,
        origin: upgrade ? { kind: 'upgrade', goldenMajor } : { kind: 'edit' },
        summary: req.note,
        publishedAt: at,
        publishedBy: req.approverId,
        requestId,
      }
      const profiles = s.profiles.map((x) => (x.id === p.id ? { ...x, versions: [...x.versions, v], draft: undefined } : x))
      const requests2 = requests.map((r) => (r.id === requestId ? { ...r, proposedVersion: v.version } : r))
      const agent = s.agents.find((a) => a.profileId === p.id && a.kind === 'prod')
      if (deploy === 'none' || !agent) {
        set({ requests: requests2, profiles })
        return {
          ok: true,
          message: agent?.version
            ? `${v.version} 已核准，成為最新版本；agent 仍執行 ${agent.version}，要切換請到 agent 頁`
            : `${v.version} 已核准，成為最新版本`,
        }
      }
      const d = deployTo(s.agents, agent.id, profiles.find((x) => x.id === p.id)!, v.version, deploy, by, at)
      if (!d.ok) {
        // the version is still approved; only the deployment did not happen
        set({ requests: requests2, profiles })
        return { ok: true, message: `已發布 ${v.version}，但沒有部署：${d.message}` }
      }
      set({ requests: requests2, profiles, agents: d.agents })
      return { ok: true, message: `已發布 ${v.version}；${d.message}` }
    },

    deploy: (agentId, version, mode, reason) => {
      const s = get()
      const a = s.agents.find((x) => x.id === agentId)
      const p = a && s.profiles.find((x) => x.id === a.profileId)
      if (!a || !p) return { ok: false, message: '找不到這個 agent。' }
      const d = deployTo(s.agents, agentId, p, version, mode, actorId(s.role), demoNow().toISOString(), reason)
      if (!d.ok) return d
      set({ agents: d.agents })
      return { ok: true, message: d.message }
    },

    setTraffic: (agentId, pct) => {
      const s = get()
      const a = s.agents.find((x) => x.id === agentId)
      const ro = a?.rollout
      if (!a || !ro) return { ok: false, message: '這個 agent 沒有進行中的藍綠部署。' }
      const p = s.profiles.find((x) => x.id === a.profileId)!
      const at = demoNow().toISOString()
      const by = actorId(s.role)
      // demo: new chatrooms arrive on the new version once it takes traffic
      const add = pct > ro.traffic && a.status === 'active' ? Math.max(1, Math.round((pct - ro.traffic) / 15)) : 0
      const names = ['林佳蓉', '黃志明', '吳雅婷', '李承恩', '郭品妤', '曾柏宇']
      const fresh: Chatroom[] = Array.from({ length: add }, (_, i) => ({
        id: uid(`cr-${p.id}`),
        agentId: a.id,
        profileId: p.id,
        title: `${p.label}：新版測試對話 ${i + 1}`,
        ownerName: names[(seq + i) % names.length],
        version: ro.candidate,
        createdAt: at,
        lastActiveAt: at,
        runCount: 1 + ((seq + i) % 3),
        tokens: 4200 + ((seq * 977 + i * 313) % 9000),
      }))
      const text = pct === 0 ? `流量歸零：新聊天室全部回到線上 ${ro.stable}` : `新聊天室 ${pct}% 導到新版 ${ro.candidate}`
      set({
        chatrooms: [...s.chatrooms, ...fresh],
        agents: s.agents.map((x) => (x.id === agentId ? { ...x, rollout: { ...ro, traffic: pct, events: [...ro.events, { at, by, text }] } } : x)),
      })
      return { ok: true, message: pct === 0 ? `已把流量切回 ${ro.stable}，${ro.candidate} 保留在新版（藍）` : `${pct}% 的新聊天室會使用 ${ro.candidate}` }
    },

    setAnomaly: (agentId, on) => {
      set({ agents: get().agents.map((x) => (x.id === agentId && x.rollout ? { ...x, rollout: { ...x.rollout, anomaly: on } } : x)) })
      return { ok: true, message: on ? 'Demo：新版開始出錯' : 'Demo：新版恢復正常' }
    },

    abortRollout: (agentId) => {
      const s = get()
      const a = s.agents.find((x) => x.id === agentId)
      const ro = a?.rollout
      if (!a || !ro) return { ok: false, message: '這個 agent 沒有進行中的藍綠部署。' }
      const at = demoNow().toISOString()
      const by = actorId(s.role)
      set({
        agents: s.agents.map((x) =>
          x.id === agentId
            ? { ...x, rollout: undefined, history: [...(x.history ?? []), { at, by, kind: 'abort', from: ro.candidate, to: ro.stable, text: `放棄新版 ${ro.candidate}，繼續執行 ${ro.stable}` }] }
            : x
        ),
      })
      return { ok: true, message: `已放棄 ${ro.candidate}，新聊天室全部使用 ${ro.stable}；${ro.candidate} 仍是已核准的版本，之後可以再部署` }
    },

    finishRollout: (agentId) => {
      const s = get()
      const a = s.agents.find((x) => x.id === agentId)
      const ro = a?.rollout
      if (!a || !ro) return { ok: false, message: '這個 agent 沒有進行中的藍綠部署。' }
      if (ro.traffic < 100) return { ok: false, message: '新版要先接到 100% 流量，才能下線舊版。' }
      const at = demoNow().toISOString()
      const by = actorId(s.role)
      set({
        agents: s.agents.map((x) =>
          x.id === agentId
            ? {
                ...x,
                version: ro.candidate,
                rollout: undefined,
                history: [...(x.history ?? []), { at, by, kind: 'finish', from: ro.stable, to: ro.candidate, text: `下線舊版 ${ro.stable}，改為執行 ${ro.candidate}` }],
              }
            : x
        ),
      })
      const left = s.chatrooms.filter((c) => c.agentId === agentId && c.version === ro.stable).length
      return {
        ok: true,
        message: `agent 改為執行 ${ro.candidate}，${ro.stable} 不再接新聊天室${left ? `；既有 ${left} 個聊天室繼續用到結束` : ''}`,
      }
    },

    setAgentStatus: (agentId, status) => {
      set({ agents: get().agents.map((x) => (x.id === agentId ? { ...x, status } : x)) })
      const word = { active: 'Active', paused: 'Paused', disabled: 'Disabled' }[status]
      return { ok: true, message: `agent 狀態已改為 ${word}` }
    },

    saveDraft: (profileId, content, goldenMajor) => {
      const s = get()
      const p = s.profiles.find((x) => x.id === profileId)
      if (!p) return { ok: false, message: '找不到這個 profile。' }
      const { stage } = changeStage(p, s.requests)
      if (stage === 'in-review' || stage === 'approved') return { ok: false, message: '有版本正在審核或待發布，草稿已鎖定。' }
      const at = demoNow().toISOString()
      set({
        profiles: s.profiles.map((x) =>
          x.id === profileId
            ? {
                ...x,
                draft: {
                  content: structuredClone(content),
                  baseVersion: currentVersion(x)?.version ?? '',
                  goldenMajor: goldenMajor ?? x.draft?.goldenMajor ?? baseMajor(x),
                  updatedAt: at,
                  requestId: x.draft?.requestId,
                },
              }
            : x
        ),
      })
      return { ok: true, message: '草稿已儲存' }
    },

    discardDraft: (profileId) => {
      const s = get()
      const p = s.profiles.find((x) => x.id === profileId)
      if (!p?.draft) return { ok: false, message: '沒有草稿可以捨棄。' }
      const { stage } = changeStage(p, s.requests)
      if (stage === 'in-review' || stage === 'approved') return { ok: false, message: '審核中的草稿不能捨棄，請先撤回。' }
      if (!isLive(p)) return { ok: false, message: '這個 profile 還沒發布過，草稿就是它的全部內容；要放棄請刪除 profile。' }
      set({ profiles: s.profiles.map((x) => (x.id === profileId ? { ...x, draft: undefined } : x)) })
      return { ok: true, message: '已捨棄草稿' }
    },

    submitProfile: (profileId, note) => {
      const s = get()
      const p = s.profiles.find((x) => x.id === profileId)
      if (!p?.draft) return { ok: false, message: '沒有草稿可以送審。' }
      const old = p.draft.requestId ? s.requests.find((r) => r.id === p.draft!.requestId) : undefined
      if (isOpen(old)) return { ok: false, message: '同一時間只能有一個版本在審核中。' }
      const cur = currentVersion(p)
      const first = !cur
      const upgrade = !!cur && p.draft.goldenMajor !== cur.goldenMajor
      if (upgrade) {
        // upgrade is only allowed when nothing else is open (confirmed with the user)
        const golden = s.goldens.find((g) => g.id === p.goldenId)!
        if (p.draft.goldenMajor > latestMajor(golden)) return { ok: false, message: 'golden 的這個版本尚未發布。' }
      }
      const kind: SignoffKind = first ? 'profile-fork' : upgrade ? 'profile-upgrade' : 'profile-minor'
      const req = newRequest({
        kind,
        targetType: 'profile',
        targetId: p.id,
        proposedVersion: upgrade ? `${p.draft.goldenMajor}.0` : nextMinor(p),
        content: structuredClone(p.draft.content),
        note,
        approverId: deptOf(p.dept).managerId,
        baseVersion: cur?.version,
      })
      set({
        requests: [...s.requests, req],
        profiles: s.profiles.map((x) => (x.id === p.id ? { ...x, draft: { ...x.draft!, requestId: req.id } } : x)),
      })
      return { ok: true, message: `已送出 ${first ? `${p.label} ${req.proposedVersion}（首次發布）` : req.proposedVersion} 的簽核申請`, id: req.id }
    },

    createFork: ({ goldenId, dept, label }) => {
      const s = get()
      const golden = s.goldens.find((g) => g.id === goldenId)
      if (!golden) return { ok: false, message: '找不到這個 golden。' }
      const major = latestMajor(golden)
      const at = demoNow().toISOString()
      const id = uid('p')
      const p: AgentProfile = {
        id,
        goldenId,
        dept,
        label,
        versions: [],
        draft: { content: structuredClone(golden.versions.find((v) => v.major === major)!.content), baseVersion: '', goldenMajor: major, updatedAt: at },
        createdAt: at,
        createdBy: actorId(s.role),
      }
      set({ profiles: [...s.profiles, p] })
      return { ok: true, message: `已建立「${label}」草稿（基於 golden ${golden.name} v${major}）`, id }
    },

    deleteProfile: (profileId) => {
      const s = get()
      const p = s.profiles.find((x) => x.id === profileId)
      if (!p) return { ok: false, message: '找不到這個 profile。' }
      if (isLive(p)) return { ok: false, message: '已生效的 profile 不能刪除；要停止服務請把 agent 設為 Disabled。' }
      const { stage } = changeStage(p, s.requests)
      if (stage === 'in-review' || stage === 'approved') return { ok: false, message: '審核中的 profile 不能刪除，請先撤回。' }
      set({
        profiles: s.profiles.filter((x) => x.id !== profileId),
        agents: s.agents.filter((a) => a.profileId !== profileId),
        testCases: s.testCases.filter((c) => c.profileId !== profileId),
        testRuns: s.testRuns.filter((r) => r.profileId !== profileId),
      })
      return { ok: true, message: `已刪除草稿 profile「${p.label}」` }
    },

    startDevAgent: (profileId) => {
      const s = get()
      const p = s.profiles.find((x) => x.id === profileId)
      if (!p) return { ok: false, message: '找不到這個 profile。' }
      if (!p.draft) return { ok: false, message: '沒有草稿。dev agent 用來測試草稿，請先按「新增版本」產生草稿。' }
      if (s.agents.some((a) => a.profileId === profileId && a.kind === 'dev')) return { ok: false, message: '已經有一個 dev agent 在執行。' }
      const now = demoNow()
      const gType = s.goldens.find((g) => g.id === p.goldenId)!.type
      const prefix = { report: 'rpt', action: 'act', research: 'rsh' }[gType]
      const deptCode = { A: 'qa', B: 'mfg', C: 'pe', D: 'rd' }[p.dept]
      const agentId = `dev-${prefix}-${deptCode}-${String(Date.now() % 1000).padStart(3, '0')}`
      const a: Agent = {
        id: `a-${p.id}-dev`,
        agentId,
        profileId,
        kind: 'dev',
        endpoint: endpointFor(agentId),
        status: 'active',
        createdAt: now.toISOString(),
        createdBy: actorId(s.role),
        expiresAt: new Date(now.getTime() + 24 * 3600e3).toISOString(),
      }
      set({ agents: [...s.agents, a] })
      return { ok: true, message: `dev agent ${agentId} 已啟動，24 小時後自動移除` }
    },

    stopDevAgent: (profileId) => {
      const s = get()
      const a = s.agents.find((x) => x.profileId === profileId && x.kind === 'dev')
      if (!a) return { ok: false, message: '沒有執行中的 dev agent。' }
      set({ agents: s.agents.filter((x) => x.id !== a.id) })
      return { ok: true, message: `已停止並移除 dev agent ${a.agentId}` }
    },

    saveGoldenDraft: (goldenId, content) => {
      const s = get()
      const g = s.goldens.find((x) => x.id === goldenId)
      if (!g) return { ok: false, message: '找不到這個 golden。' }
      const open = g.draft?.requestId ? s.requests.find((r) => r.id === g.draft!.requestId) : undefined
      if (isOpen(open)) return { ok: false, message: '有新版正在審核或待發布，草稿已鎖定。' }
      set({
        goldens: s.goldens.map((x) =>
          x.id === goldenId ? { ...x, draft: { content: structuredClone(content), updatedAt: demoNow().toISOString(), requestId: x.draft?.requestId } } : x
        ),
      })
      return { ok: true, message: '草稿已儲存' }
    },

    discardGoldenDraft: (goldenId) => {
      const s = get()
      const g = s.goldens.find((x) => x.id === goldenId)
      const open = g?.draft?.requestId ? s.requests.find((r) => r.id === g.draft!.requestId) : undefined
      if (isOpen(open)) return { ok: false, message: '審核中的草稿不能捨棄，請先撤回。' }
      set({ goldens: s.goldens.map((x) => (x.id === goldenId ? { ...x, draft: undefined } : x)) })
      return { ok: true, message: '已捨棄草稿' }
    },

    submitGolden: (goldenId, note) => {
      const s = get()
      const g = s.goldens.find((x) => x.id === goldenId)
      if (!g?.draft) return { ok: false, message: '沒有草稿可以送審。' }
      const open = g.draft.requestId ? s.requests.find((r) => r.id === g.draft!.requestId) : undefined
      if (isOpen(open)) return { ok: false, message: '同一時間只能有一個版本在審核中。' }
      const req = newRequest({
        kind: 'golden-major',
        targetType: 'golden',
        targetId: g.id,
        proposedVersion: `v${latestMajor(g) + 1}`,
        content: structuredClone(g.draft.content),
        note,
        approverId: PLATFORM_ADMIN_MANAGER_ID,
      })
      set({ requests: [...s.requests, req], goldens: s.goldens.map((x) => (x.id === g.id ? { ...x, draft: { ...x.draft!, requestId: req.id } } : x)) })
      return { ok: true, message: `已送出 golden ${req.proposedVersion} 的簽核申請`, id: req.id }
    },

    submitGoldenCreate: ({ name, type, role, description, content, note, resubmitOf }) => {
      const s = get()
      const id = resubmitOf ?? uid('gnew')
      const req = newRequest({
        kind: 'golden-create',
        targetType: 'golden',
        targetId: id,
        proposedVersion: 'v1',
        content: structuredClone(content),
        note,
        approverId: PLATFORM_ADMIN_MANAGER_ID,
      })
      const pc: PendingCreate = { id, kind: 'golden', name, type, role, description, content: structuredClone(content), requestId: req.id, createdBy: actorId(s.role) }
      set({ requests: [...s.requests, req], pendingCreates: [...s.pendingCreates.filter((x) => x.id !== id), pc] })
      return { ok: true, message: `已送出 golden「${name}」的建立申請`, id: req.id }
    },

    saveTestCase: (tc) => {
      const s = get()
      const at = demoNow().toISOString()
      if (tc.id && s.testCases.some((x) => x.id === tc.id)) {
        set({ testCases: s.testCases.map((x) => (x.id === tc.id ? { ...x, ...tc, id: x.id, updatedAt: at } : x)) })
        return { ok: true, message: `已更新 test case「${tc.name}」` }
      }
      const id = uid('tc')
      set({ testCases: [...s.testCases, { ...tc, id, updatedAt: at }] })
      return { ok: true, message: `已新增 test case「${tc.name}」`, id }
    },

    deleteTestCase: (id) => {
      const tc = get().testCases.find((x) => x.id === id)
      set({ testCases: get().testCases.filter((x) => x.id !== id) })
      return { ok: true, message: `已刪除 test case「${tc?.name ?? ''}」` }
    },

    runTests: (profileId, version, draft) => {
      const s = get()
      if (s.runningTests[profileId]) return { ok: false, message: '這個 profile 已有 test run 在執行。' }
      const cases = s.testCases.filter((c) => c.profileId === profileId)
      if (cases.length === 0) return { ok: false, message: '還沒有 test case，請先新增。' }
      if (draft && !s.agents.some((a) => a.profileId === profileId && a.kind === 'dev'))
        return { ok: false, message: '草稿要用 dev agent 執行，請先啟動 dev agent。' }
      if (!draft && !s.agents.some((a) => a.profileId === profileId && a.kind === 'prod'))
        return { ok: false, message: '這個 profile 還沒有 agent，請用 dev agent 測試草稿。' }
      const label = draft ? `${version}（草稿）` : version
      set({ runningTests: { ...s.runningTests, [profileId]: label } })
      const started = demoNow().toISOString()
      setTimeout(() => {
        const run: TestRun = {
          id: uid('tr'),
          profileId,
          version: label,
          startedAt: started,
          startedBy: actorId(get().role),
          durationSec: 40 + cases.length * 18,
          results: cases.map((c) => {
            const pass = verdict(c.id, label)
            return { caseId: c.id, pass, note: pass ? '符合預期' : `未符合：「${c.expectations[0] ?? '預期條件'}」` }
          }),
        }
        set({ testRuns: [...get().testRuns, run], runningTests: { ...get().runningTests, [profileId]: undefined } })
      }, 2200)
      return { ok: true, message: `已開始執行 ${label} 的 test run（${cases.length} 個 case）` }
    },
  }
})
