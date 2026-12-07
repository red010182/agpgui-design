import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { Agent, AgentProfile } from '@/types'
import { deptOf, personName } from '@/data/people'
import { dailyRuns, health, monthTokens } from '@/data/usage'
import {
  agentContent,
  behindBy,
  canEditProfile,
  canSeeExecution,
  changeStage,
  currentVersion,
  baseMajor,
  fmtDate,
  latestMajor,
  prodAgent,
  profileLife,
  roleInfo,
} from '@/lib/domain'
import { cn } from '@/lib/utils'
import { useApp } from '@/stores/app-store'
import { AgentStatusChip, RolloutChip, ProfileLifeChip, VersionTag } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { Page } from '@/components/agp/page'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CopyEndpoint } from '@/features/agents'
import { ChangeStatusCard } from './change-status'
import { SettingsTab } from './settings-tab'
import { StatusStrip } from './status-strip'
import { DevAgentPanel, TestsTab } from './tests-tab'
import { VersionsTab } from './versions-tab'

export type ProfileTab = 'settings' | 'agent' | 'tests' | 'versions'

const tabs: { id: ProfileTab; label: string }[] = [
  { id: 'settings', label: '基本信息' },
  { id: 'agent', label: 'Agent' },
  { id: 'tests', label: '測試' },
  { id: 'versions', label: '版本與簽核' },
]

export function ProfileDetail({ profileId, tab = 'settings' }: { profileId: string; tab?: ProfileTab }) {
  const profiles = useApp((s) => s.profiles)
  const goldens = useApp((s) => s.goldens)
  const requests = useApp((s) => s.requests)
  const agents = useApp((s) => s.agents)
  const role = useApp((s) => s.role)
  const deleteProfile = useApp((s) => s.deleteProfile)
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  /** version shown on 基本信息: a version label or 'draft' */
  const [picked, setPicked] = useState<string | undefined>()

  const profile = profiles.find((p) => p.id === profileId)
  if (!profile) {
    return (
      <Page title='找不到這個 agent profile' crumbs={[{ label: 'Agent Profiles', to: '/profiles' }]}>
        <p className='text-muted-foreground'>它可能已被刪除，或網址有誤。</p>
      </Page>
    )
  }
  const golden = goldens.find((g) => g.id === profile.goldenId)!
  const cur = currentVersion(profile)
  const canEdit = canEditProfile(role, profile)
  const canSee = canSeeExecution(role, profile)
  const { stage, request } = changeStage(profile, requests)
  const life = profileLife(profile, requests)
  const behind = behindBy(profile, golden)
  const latest = latestMajor(golden)
  const dept = deptOf(profile.dept)
  const locked = stage === 'in-review' || stage === 'approved'
  const agent = prodAgent(profile, agents)
  const valid = (v?: string) => (v === 'draft' ? !!profile.draft : !!v && profile.versions.some((x) => x.version === v))
  const shown = valid(picked) ? picked! : cur ? cur.version : 'draft'
  const draftLabel = `草稿${request?.proposedVersion ? ` ${request.proposedVersion}` : ''}${
    stage === 'in-review' ? '（審核中）' : stage === 'rejected' ? '（被駁回）' : ''
  }`

  const readOnly = canEdit
    ? undefined
    : `這是${dept.name}的 profile。你可以瀏覽設定與版本，不能修改；agent 執行狀況與 test 只有${dept.name}可以查看。`

  return (
    <Page
      readOnly={readOnly}
      crumbs={[{ label: 'Agent Profiles', to: '/profiles' }, { label: dept.name }, { label: profile.label }]}
      title={
        <span className='flex flex-wrap items-center gap-2'>
          {profile.label}
          <VersionPicker
            profile={profile}
            value={shown}
            running={agent?.version}
            draftLabel={draftLabel}
            onChange={(v) => {
              setPicked(v)
              if (tab !== 'settings') navigate({ to: '/profiles/$profileId', params: { profileId }, search: { tab: 'settings' } })
            }}
          />
          <ProfileLifeChip life={life} />
        </span>
      }
      meta={
        <>
          <span>{dept.name}</span>
          <span aria-hidden>·</span>
          <span>
            基於{' '}
            <Link to='/goldens/$goldenId' params={{ goldenId: golden.id }} className='text-foreground underline-offset-4 hover:underline'>
              golden {golden.name} v{baseMajor(profile)}
            </Link>
          </span>
          <span aria-hidden>·</span>
          <span>負責人 {personName(dept.seedUserId)}</span>
          <span aria-hidden>·</span>
          <span>建立於 {fmtDate(profile.createdAt)}</span>
        </>
      }
      actions={
        canEdit && (
          <>
            {!cur && !locked && (
              <Button size='sm' variant='ghost' className='text-danger-fg hover:text-danger-fg' onClick={() => setConfirmDelete(true)}>
                <Trash2 aria-hidden /> 刪除草稿 profile
              </Button>
            )}
            {locked && (
              <>
                <span className='text-xs text-muted-foreground'>
                  {request?.proposedVersion} {stage === 'in-review' ? '審核中' : '已核准待發布'}，編輯已鎖定
                </span>
                <Button size='sm' variant='outline' asChild>
                  <Link to='/profiles/$profileId' params={{ profileId }} search={{ tab: 'versions' }}>
                    <Pencil aria-hidden /> {stage === 'approved' ? '先發布或撤回才能編輯' : '撤回後才能編輯'}
                  </Link>
                </Button>
              </>
            )}
            {!locked && (
              <Button size='sm' variant={cur ? 'outline' : 'default'} asChild>
                <Link to='/profiles/$profileId/edit' params={{ profileId }}>
                  <Pencil aria-hidden /> {profile.draft ? '繼續編輯草稿' : cur ? '新增版本' : '編輯草稿'}
                </Link>
              </Button>
            )}
          </>
        )
      }
    >
      <StatusStrip
        profile={profile}
        golden={golden}
        stage={stage}
        req={request}
        behind={behind}
        latest={latest}
        canEdit={canEdit}
        blockedUpgrade={locked || !cur}
      />

      <nav role='tablist' aria-label='profile 分頁' className='mb-4 flex gap-1 border-b'>
        {tabs.map((t) => (
          <Link
            key={t.id}
            role='tab'
            aria-selected={tab === t.id}
            to='/profiles/$profileId'
            params={{ profileId }}
            search={{ tab: t.id }}
            className={cn(
              '-mb-px border-b-2 px-3 py-2 text-sm transition-colors',
              tab === t.id ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
            onKeyDown={(e) => {
              const i = tabs.findIndex((x) => x.id === tab)
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]
                navigate({ to: '/profiles/$profileId', params: { profileId }, search: { tab: n.id } })
              }
            }}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === 'settings' && <SettingsTab profile={profile} golden={golden} view={shown} draftLabel={draftLabel} editable={canEdit && !locked} onView={setPicked} />}
      {tab === 'agent' && <AgentTab profile={profile} agent={agent} canSee={canSee} canEdit={canEdit} />}
      {tab === 'tests' &&
        (canSee ? (
          <TestsTab profile={profile} canEdit={canEdit} />
        ) : (
          <DataBlock title='測試' denied={`test case、test run 與 dev agent 只有${dept.name}與平台管理員可以查看。你目前是「${roleInfo(role).label}」。`}>
            {null}
          </DataBlock>
        ))}
      {tab === 'versions' && (
        <>
          {stage !== 'none' && (
            <div className='mb-4'>
              <ChangeStatusCard profile={profile} stage={stage} req={request} canEdit={canEdit} />
            </div>
          )}
          {cur ? (
            <VersionsTab key={profile.id + cur.version} profile={profile} golden={golden} stage={stage} openReq={request} canEdit={canEdit} canSeeExec={canSee} />
          ) : (
            <DataBlock title='版本時間軸'>
              <p className='px-4 py-6 text-sm text-muted-foreground'>還沒有核准的版本。第一次核准後會是 {baseMajor(profile)}.0，同時建立 agent。</p>
            </DataBlock>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        destructive
        title={`刪除草稿 profile「${profile.label}」？`}
        desc='這個 profile 從未核准過，刪除後草稿、test case 與 dev agent 都會移除。已有核准版本的 profile 不能刪除。'
        confirmText='刪除'
        handleConfirm={() => {
          const r = deleteProfile(profile.id)
          setConfirmDelete(false)
          if (r.ok) {
            toast.success(r.message)
            navigate({ to: '/profiles' })
          } else toast.error(r.message)
        }}
      />
    </Page>
  )
}

/** 生效中 agent (prod) and the dev agent. Day-to-day operations live on the agent page. */
function AgentTab({ profile, agent, canSee, canEdit }: { profile: AgentProfile; agent?: Agent; canSee: boolean; canEdit: boolean }) {
  const dept = deptOf(profile.dept)
  if (!canSee) {
    return (
      <DataBlock title='Agent' denied={`agent 執行狀況與 dev agent 只有${dept.name}與平台管理員可以查看。`}>
        {null}
      </DataBlock>
    )
  }
  return (
    <div className='space-y-4'>
      <section aria-labelledby='prod-agent'>
        <h2 id='prod-agent' className='mb-2 text-base font-semibold'>
          生效中 agent
        </h2>
        {agent ? (
          <ProdAgentCard profile={profile} agent={agent} />
        ) : (
          <p className='rounded-md border border-dashed bg-card px-4 py-3 text-sm text-muted-foreground'>
            尚未建立。profile 第一次核准後，會自動建立 agent（Active）並配發 agent ID 與 endpoint。
          </p>
        )}
      </section>
      <section aria-labelledby='dev-agent'>
        <h2 id='dev-agent' className='mb-2 text-base font-semibold'>
          dev agent
        </h2>
        <DevAgentPanel profile={profile} canEdit={canEdit} />
        <p className='mt-1.5 text-xs text-muted-foreground'>dev agent 執行草稿，用來在送審前試跑；到期自動移除，不影響生效中的 agent。</p>
      </section>
    </div>
  )
}

function ProdAgentCard({ profile, agent }: { profile: AgentProfile; agent: Agent }) {
  const chatrooms = useApp((s) => s.chatrooms)
  const runs = dailyRuns(agent, chatrooms)
  const h = health(agent)
  const content = agentContent(agent, profile)
  const tok = content ? Math.max(0, ...monthTokens(agent, content).map((x) => x.used / x.quota)) : 0
  const n = chatrooms.filter((c) => c.agentId === agent.id).length
  const latest = currentVersion(profile)
  return (
    <div className='rounded-md border bg-card'>
      <div className='flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-3'>
        <Link to='/agents/$agentId' params={{ agentId: agent.id }} className='font-mono text-sm font-medium hover:underline'>
          {agent.agentId}
        </Link>
        <AgentStatusChip status={agent.status} />
        {agent.version && (
          <span className='inline-flex items-center gap-1 text-sm'>
            執行 <VersionTag v={agent.version} current />
          </span>
        )}
        <RolloutChip rollout={agent.rollout} />
        {latest && agent.version && latest.version !== agent.version && latest.version !== agent.rollout?.candidate && (
          <span className='text-xs text-muted-foreground'>最新核准 {latest.version} 尚未部署</span>
        )}
        <Link to='/agents/$agentId' params={{ agentId: agent.id }} className='ms-auto inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline'>
          前往 agent 維運 <ArrowRight className='size-3.5' aria-hidden />
        </Link>
      </div>
      <dl className='grid grid-cols-2 gap-x-6 gap-y-2 px-4 py-3 text-sm sm:grid-cols-4'>
        <div>
          <dt className='text-xs text-muted-foreground'>今天 run</dt>
          <dd className='font-semibold tabular-nums'>{runs.at(-1)} 次</dd>
        </div>
        <div>
          <dt className='text-xs text-muted-foreground'>錯誤率（近 7 天）</dt>
          <dd className={cn('font-semibold tabular-nums', h.errorRate >= 0.03 && 'text-warning-fg')}>{(h.errorRate * 100).toFixed(1)}%</dd>
        </div>
        <div>
          <dt className='text-xs text-muted-foreground'>本月 token</dt>
          <dd className={cn('font-semibold tabular-nums', tok >= 0.8 && 'text-warning-fg')}>{Math.round(tok * 100)}%</dd>
        </div>
        <div>
          <dt className='text-xs text-muted-foreground'>聊天室</dt>
          <dd className='font-semibold tabular-nums'>{n} 個</dd>
        </div>
      </dl>
      <div className='border-t px-4 py-2.5'>
        <CopyEndpoint value={agent.endpoint} className='max-w-full' />
      </div>
    </div>
  )
}

/** Title-side version switch: every approved version plus the draft. Drives what 基本信息 shows. */
function VersionPicker({
  profile,
  value,
  running,
  draftLabel,
  onChange,
}: {
  profile: AgentProfile
  value: string
  running?: string
  draftLabel: string
  onChange: (v: string) => void
}) {
  const latest = currentVersion(profile)?.version
  const options = [
    ...(profile.draft ? [{ v: 'draft', label: draftLabel }] : []),
    ...[...profile.versions].reverse().map((x) => ({
      v: x.version,
      label: `${x.version}${x.version === latest ? '（最新核准）' : ''}${x.version === running ? '（agent 執行中）' : ''}`,
    })),
  ]
  if (options.length === 1 && value === 'draft') return <span className='rounded-sm border border-dashed px-1.5 text-sm font-medium'>草稿</span>
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size='sm' aria-label='切換檢視的版本' className={cn('h-7 gap-1 px-2 text-sm font-semibold tabular-nums', value === 'draft' && 'border-dashed')}>
        <SelectValue>{value === 'draft' ? '草稿' : value}</SelectValue>
      </SelectTrigger>
      <SelectContent align='start'>
        {options.map((o) => (
          <SelectItem key={o.v} value={o.v}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
