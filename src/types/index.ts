// Domain types for agpgui. See docs/IA.md for the rules these encode.

export type Size = 'S' | 'M' | 'L'
export type AgentType = 'report' | 'action' | 'research'
export type AgentRole = 'ee' | 'pe' | 'mfg'
export type AgentStatus = 'active' | 'paused' | 'disabled'

export type DeptId = 'A' | 'B' | 'C' | 'D'

export type Person = {
  id: string
  name: string
  title: string
}

export type Department = {
  id: DeptId
  name: string
  seedUserId: string
  managerId: string
}

/** Demo role switcher value */
export type RoleId = 'admin' | 'seed-A' | 'seed-B'

export type ModelQuota = {
  model: string
  /** tokens per month */
  monthlyQuota: number
}

/** The configurable body shared by golden versions and agent profile versions */
export type ProfileContent = {
  mcpServers: string[]
  skills: string[]
  agentsMd: string
  harnessPodSize: Size
  sandboxSize: Size
  models: ModelQuota[]
}

export type GoldenVersion = {
  major: number
  content: ProfileContent
  /** plain-language summary of what changed vs previous major */
  summary: string
  publishedAt: string
  publishedBy: string
  requestId?: string
}

export type GoldenDraft = {
  content: ProfileContent
  updatedAt: string
  requestId?: string
}

export type GoldenProfile = {
  id: string
  name: string
  type: AgentType
  role: AgentRole
  description: string
  versions: GoldenVersion[]
  draft?: GoldenDraft
}

/** A new golden only exists once its signoff is approved and published. */
export type PendingCreate = {
  id: string
  kind: 'golden'
  name: string
  type: AgentType
  role: AgentRole
  description: string
  content: ProfileContent
  requestId: string
  createdBy: string
}

export type VersionOrigin =
  | { kind: 'fork'; goldenMajor: number }
  | { kind: 'edit' }
  | { kind: 'upgrade'; goldenMajor: number }

export type ProfileVersion = {
  /** `${goldenMajor}.${minor}` */
  version: string
  goldenMajor: number
  minor: number
  content: ProfileContent
  origin: VersionOrigin
  summary: string
  publishedAt: string
  publishedBy: string
  requestId?: string
}

export type ProfileDraft = {
  content: ProfileContent
  /** version the draft was started from */
  baseVersion: string
  /** goldenMajor this draft targets (differs from base when upgrading) */
  goldenMajor: number
  updatedAt: string
  /** current request, if the draft has been submitted at least once */
  requestId?: string
}

/**
 * A department's configuration, forked from a golden. Has its own lifecycle
 * (draft → in review → approved → published). It is NOT the running thing:
 * an Agent is created when the profile is first published.
 */
export type AgentProfile = {
  id: string
  goldenId: string
  dept: DeptId
  /** department display name, e.g. 品保週報 */
  label: string
  /** approved (published) versions, oldest → newest; empty while never published. Which one runs is the agent's choice. */
  versions: ProfileVersion[]
  draft?: ProfileDraft
  createdAt: string
  createdBy: string
}

export type RolloutEvent = { at: string; by: string; text: string }

/** A change of the version an agent runs. Rollback is one of these; it never creates a profile version. */
export type DeployEvent = {
  at: string
  by: string
  kind: 'first' | 'switch' | 'rollback' | 'bluegreen' | 'replace' | 'abort' | 'finish'
  from?: string
  to: string
  text: string
}

/**
 * Blue-green rollout on one agent. Green = the 生效 (stable) version, blue = the new version.
 * Colours are fixed by role, not by slot, so non-IT users can read them.
 */
export type Rollout = {
  stable: string
  candidate: string
  /** percent of NEW chatrooms routed to the candidate: 0, 10, 50 or 100 */
  traffic: number
  startedAt: string
  startedBy: string
  /** demo: candidate is misbehaving */
  anomaly?: boolean
  events: RolloutEvent[]
}

/** The running instance. Has an id, an endpoint, chatrooms and runs; the profile has none of these. */
export type Agent = {
  id: string
  /** system generated, e.g. rpt-qa-0142 */
  agentId: string
  profileId: string
  kind: 'prod' | 'dev'
  endpoint: string
  status: AgentStatus
  createdAt: string
  createdBy: string
  /** dev agents only: runs the profile's draft and is removed automatically */
  expiresAt?: string
  /** prod agents: the approved profile version serving new chatrooms (green during a rollout) */
  version?: string
  history?: DeployEvent[]
  rollout?: Rollout
}

export type SignoffKind =
  | 'golden-create'
  | 'golden-major'
  | 'profile-fork'
  | 'profile-minor'
  | 'profile-upgrade'

export type SignoffStatus =
  | 'in-review'
  | 'approved'
  | 'rejected'
  | 'withdrawn'
  | 'published'

export type SignoffEvent = {
  at: string
  type: 'submitted' | 'approved' | 'rejected' | 'withdrawn' | 'published'
  by: string
  comment?: string
}

export type SignoffRequest = {
  id: string
  kind: SignoffKind
  targetType: 'golden' | 'profile'
  targetId: string
  /** version this request would publish, e.g. "2.4" or "v4" */
  proposedVersion: string
  /** frozen content at submission */
  content: ProfileContent
  /** plain-language summary written by the submitter */
  note: string
  status: SignoffStatus
  submittedBy: string
  submittedAt: string
  approverId: string
  /** id in the company approval system */
  externalId: string
  /** profile version the change was prepared against */
  baseVersion?: string
  events: SignoffEvent[]
}

export type Chatroom = {
  id: string
  agentId: string
  profileId: string
  title: string
  /** end user who opened it (display only) */
  ownerName: string
  /** version locked at creation; never changes */
  version: string
  createdAt: string
  lastActiveAt: string
  runCount: number
  tokens: number
}

export type RunMessage = {
  role: 'user' | 'agent'
  text: string
  at: string
}

export type RunPhase = {
  label: string
  /** ms from run start */
  startMs: number
  durationMs: number
}

export type Run = {
  id: string
  chatroomId: string
  index: number
  prompt: RunMessage
  response: RunMessage
  phases: RunPhase[]
  totalMs: number
  inputTokens: number
  outputTokens: number
  status: 'ok' | 'error'
}

export type TestCase = {
  id: string
  profileId: string
  name: string
  prompt: string
  expectations: string[]
  updatedAt: string
}

export type TestResult = {
  caseId: string
  pass: boolean
  note: string
}

export type TestRun = {
  id: string
  profileId: string
  version: string
  startedAt: string
  startedBy: string
  durationSec: number
  results: TestResult[]
}

export type InheritState = 'inherit' | 'adjusted' | 'fixed'

export type DataState = 'normal' | 'loading' | 'empty' | 'error'
