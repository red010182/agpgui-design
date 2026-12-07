import { useMemo, useState } from 'react'
import { personName } from '@/data/people'
import type {
  AgentProfile,
  GoldenProfile,
  ProfileVersion,
  SignoffRequest,
} from '@/types'
import { ArrowRight, History, Lock } from 'lucide-react'
import { useApp } from '@/stores/app-store'
import {
  type ChangeStage,
  currentVersion,
  diffContent,
  fmtDate,
  goldenVersion,
  versionCounts, prodAgent, versionUse } from '@/lib/domain'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { StageChip, VersionTag } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { ExternalSignoffLink, nextStop } from './change-status'
import { DiffList } from './diff-list'
import { DeployDialog } from '@/features/agents/deploy-dialog'
import { SideBySide } from './settings-tab'

const DRAFT = '__draft'

export function VersionsTab({
  profile,
  golden,
  stage,
  openReq,
  canEdit,
  canSeeExec,
}: {
  profile: AgentProfile
  golden: GoldenProfile
  stage: ChangeStage
  openReq?: SignoffRequest
  canEdit: boolean
  canSeeExec: boolean
}) {
  const requests = useApp((s) => s.requests)
  const chatrooms = useApp((s) => s.chatrooms)
  const agents = useApp((s) => s.agents)
  const agent = prodAgent(profile, agents)
  const rollout = agent?.rollout
  const running = agent?.version ? profile.versions.find((v) => v.version === agent.version) : undefined
  // only rendered for published profiles
  const cur = currentVersion(profile)!
  const versions = [...profile.versions].reverse()
  const counts = versionCounts(profile, chatrooms)
  const curIdx = profile.versions.indexOf(cur)
  const prevOfCur = curIdx > 0 ? profile.versions[curIdx - 1].version : cur.version

  const [from, setFrom] = useState(prevOfCur)
  const [to, setTo] = useState(
    profile.draft && stage !== 'none' ? DRAFT : cur.version
  )
  const [rollbackTarget, setRollbackTarget] = useState<ProfileVersion | null>(
    null
  )

  const contentOf = (v: string) =>
    v === DRAFT
      ? profile.draft!.content
      : profile.versions.find((x) => x.version === v)!.content
  const labelOf = (v: string) =>
    v === DRAFT ? `草稿 ${openReq?.proposedVersion ?? ''}`.trim() : v
  const diff = useMemo(
    () => diffContent(contentOf(from), contentOf(to)),
    [from, to, profile]
  ) // eslint-disable-line react-hooks/exhaustive-deps
  const [showRaw, setShowRaw] = useState(false)

  const compareOptions = [
    ...(profile.draft && stage !== 'none'
      ? [
          {
            v: DRAFT,
            label: `草稿 ${openReq?.proposedVersion ?? ''}（${stageWord(stage)}）`,
          },
        ]
      : []),
    ...versions.map((v) => ({
      v: v.version,
      label: v.version === agent?.version ? `${v.version}（agent 執行中）` : v.version === cur.version ? `${v.version}（最新核准）` : v.version,
    })),
  ]

  return (
    <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]'>
      <DataBlock
        title='版本時間軸'
        skeleton='list'
        rows={6}
        actions={
          <span className='text-xs text-muted-foreground'>
            新的在上 · 含完整簽核歷程
          </span>
        }
      >
        <ol className='relative'>
          {profile.draft && stage !== 'none' && (
            <TimelineItem pending>
              <div className='flex flex-wrap items-center gap-2'>
                <StageChip stage={stage} version={openReq?.proposedVersion} />
                <span className='text-sm text-muted-foreground'>
                  {nextStop(stage, openReq)}
                </span>
              </div>
              {openReq && (
                <>
                  <p className='mt-1.5'>{openReq.note}</p>
                  <SignoffTrail req={openReq} />
                </>
              )}
              <div className='mt-2 flex flex-wrap gap-2'>
                <Button
                  size='sm'
                  variant='ghost'
                  className='h-7 px-2'
                  onClick={() => {
                    setFrom(cur.version)
                    setTo(DRAFT)
                  }}
                >
                  和 {cur.version} 比較
                </Button>
              </div>
            </TimelineItem>
          )}
          {versions.map((v, i) => {
            const isCur = v.version === cur.version
            const prev = profile.versions[profile.versions.length - 1 - i - 1]
            const base =
              v.origin.kind === 'fork' || v.origin.kind === 'upgrade'
                ? goldenVersion(golden, v.goldenMajor)?.content
                : prev?.content
            const changes = base ? diffContent(base, v.content) : []
            const req = v.requestId
              ? requests.find((r) => r.id === v.requestId)
              : undefined
            const n = counts.find((c) => c.version === v.version)?.count ?? 0
            const use = versionUse(profile, v.version, agent)
            const isRun = use === 'running'
            const older = running ? profile.versions.indexOf(v) < profile.versions.indexOf(running) : false
            const crossMajor = !!running && v.goldenMajor < running.goldenMajor
            // routine "published and switched at once" entries are noise; show rollbacks, blue-green and later switches
            const moves = (agent?.history ?? []).filter(
              (e) =>
                e.kind !== 'first' &&
                (e.from === v.version || e.to === v.version) &&
                !(e.kind === 'switch' && profile.versions.some((x) => x.version === e.to && x.publishedAt === e.at))
            )
            return (
              <TimelineItem key={v.version} current={isRun} pending={use === 'candidate'}>
                <div className='flex flex-wrap items-center gap-2'>
                  <VersionTag v={v.version} current={isRun} />
                  {isCur && <span className='text-xs font-medium text-primary'>最新核准</span>}
                  {isRun && <span className='rounded-sm bg-success-bg px-1.5 text-xs font-medium text-success-fg'>agent 執行中</span>}
                  {use === 'candidate' && (
                    <span className='rounded-sm bg-info-bg px-1.5 text-xs font-medium text-info-fg'>新版（藍）· 流量 {rollout?.traffic ?? 0}%</span>
                  )}
                  {use === 'never' && agent && <span className='rounded-sm bg-subtle px-1.5 text-xs font-medium text-muted-foreground'>已核准，未部署</span>}
                  {use === 'rolled-back' && (
                    <span className='rounded-sm bg-warning-bg px-1.5 text-xs font-medium text-warning-fg'>已回滾 · agent 沒有執行</span>
                  )}
                  <span className='text-sm font-medium'>{originLabel(v)}</span>
                  <span className='text-xs text-muted-foreground tabular-nums'>
                    {fmtDate(v.publishedAt, true)} · {personName(v.publishedBy)}{' '}
                    核准
                  </span>
                </div>
                <p className='mt-1.5'>{v.summary}</p>
                <div className='mt-2'>
                  <p className='mb-1 text-xs text-muted-foreground'>
                    {v.origin.kind === 'fork' || v.origin.kind === 'upgrade'
                      ? `相對 golden v${v.goldenMajor}`
                      : `相對 ${prev?.version}`}
                  </p>
                  <DiffList items={changes} limit={4} />
                </div>
                {req && <SignoffTrail req={req} />}
                {moves.length > 0 && (
                  <ul className='mt-2 space-y-0.5 rounded-sm border border-dashed px-3 py-1.5 text-xs'>
                    {moves.map((e, k) => (
                      <li key={k} className='flex flex-wrap gap-x-2'>
                        <span className='text-muted-foreground tabular-nums'>{fmtDate(e.at, true)}</span>
                        <span className='font-medium'>
                          agent：{e.text}
                        </span>
                        <span className='text-muted-foreground'>{personName(e.by)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className='mt-2 flex flex-wrap items-center gap-x-3 gap-y-1'>
                  {canSeeExec ? (
                    <span className='text-xs text-muted-foreground tabular-nums'>
                      {n > 0
                        ? `${n} 個聊天室使用這一版`
                        : '沒有聊天室使用這一版'}
                    </span>
                  ) : (
                    <span className='inline-flex items-center gap-1 text-xs text-muted-foreground'>
                      <Lock className='size-3' aria-hidden />{' '}
                      聊天室數僅限該部門查看
                    </span>
                  )}
                  {running && !isRun && (
                    <Button
                      size='sm'
                      variant='ghost'
                      className='h-7 px-2'
                      onClick={() => {
                        setFrom(running.version)
                        setTo(v.version)
                      }}
                    >
                      和執行中的 {running.version} 比較
                    </Button>
                  )}
                  {running && !isRun && use !== 'candidate' && canEdit && canSeeExec && (
                    <Button
                      size='sm'
                      variant='outline'
                      className='h-7'
                      disabled={crossMajor}
                      aria-label={`${older ? '回滾' : '部署'} ${v.version} 到 agent`}
                      title={crossMajor ? `${v.version} 屬於 golden v${v.goldenMajor}，agent 執行的是 v${running.goldenMajor}，不能切回較舊的 golden 版本。` : undefined}
                      onClick={() => setRollbackTarget(v)}
                    >
                      <History aria-hidden /> {older ? '回滾到這一版' : '部署這一版'}
                    </Button>
                  )}
                </div>
                {running && !isRun && canEdit && crossMajor && (
                  <p className='mt-1 text-xs text-muted-foreground'>
                    無法回滾：這一版基於 golden v{v.goldenMajor}，agent 執行的版本基於 v
                    {running.goldenMajor}。
                  </p>
                )}
              </TimelineItem>
            )
          })}
        </ol>
      </DataBlock>

      <div className='space-y-4 xl:sticky xl:top-16 xl:self-start'>
        <DataBlock title='比較兩個版本' skeleton='list' rows={4}>
          <div className='space-y-3 px-4 py-3'>
            <div className='grid grid-cols-[1fr_auto_1fr] items-end gap-2'>
              <div className='space-y-1'>
                <Label
                  htmlFor='cmp-from'
                  className='text-xs text-muted-foreground'
                >
                  從
                </Label>
                <Select value={from} onValueChange={setFrom}>
                  <SelectTrigger id='cmp-from' size='sm' className='w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {compareOptions.map((o) => (
                      <SelectItem key={o.v} value={o.v}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ArrowRight
                className='mb-2 size-4 text-muted-foreground'
                aria-hidden
              />
              <div className='space-y-1'>
                <Label
                  htmlFor='cmp-to'
                  className='text-xs text-muted-foreground'
                >
                  到
                </Label>
                <Select value={to} onValueChange={setTo}>
                  <SelectTrigger id='cmp-to' size='sm' className='w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {compareOptions.map((o) => (
                      <SelectItem key={o.v} value={o.v}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <p className='mb-1.5 text-sm font-medium'>
                從 {labelOf(from)} 到 {labelOf(to)}，改了 {diff.length} 項
              </p>
              {from === to ? (
                <p className='text-sm text-muted-foreground'>
                  請選兩個不同的版本。
                </p>
              ) : (
                <DiffList items={diff} />
              )}
            </div>
            {from !== to &&
              contentOf(from).agentsMd !== contentOf(to).agentsMd && (
                <div>
                  <Button
                    size='sm'
                    variant='ghost'
                    className='h-7 px-2'
                    aria-expanded={showRaw}
                    onClick={() => setShowRaw((s) => !s)}
                  >
                    {showRaw ? '收起' : '看'} agents.md 逐行比較（diff）
                  </Button>
                </div>
              )}
          </div>
          {showRaw && from !== to && (
            <div className='border-t p-3'>
              <SideBySide
                golden={contentOf(from).agentsMd}
                dept={contentOf(to).agentsMd}
                goldenLabel={labelOf(from)}
                deptLabel={labelOf(to)}
              />
            </div>
          )}
        </DataBlock>
      </div>

      {rollbackTarget && agent && (
        <DeployDialog agent={agent} profile={profile} initial={rollbackTarget.version} onClose={() => setRollbackTarget(null)} />
      )}
    </div>
  )
}

function stageWord(s: ChangeStage) {
  return {
    none: '',
    draft: '草稿',
    'in-review': '審核中',
    approved: '已核准',
    rejected: '已駁回',
  }[s]
}

function originLabel(v: ProfileVersion) {
  switch (v.origin.kind) {
    case 'fork':
      return `建立（從 golden v${v.origin.goldenMajor} fork）`
    case 'upgrade':
      return `升級到 golden v${v.origin.goldenMajor}`
    default:
      return '更新設定'
  }
}

function TimelineItem({
  children,
  current,
  pending,
}: {
  children: React.ReactNode
  current?: boolean
  pending?: boolean
}) {
  return (
    <li className='relative border-b px-4 py-3 ps-10 last:border-b-0'>
      <span
        aria-hidden
        className='absolute start-[19px] top-0 bottom-0 w-px bg-border'
      />
      <span
        aria-hidden
        className={cn(
          'absolute start-[14px] top-[18px] size-[11px] rounded-full border-2',
          pending
            ? 'border-dashed border-warning-fg bg-card'
            : current
              ? 'border-primary bg-primary'
              : 'border-muted-foreground/50 bg-card'
        )}
      />
      {children}
    </li>
  )
}

export function SignoffTrail({ req }: { req: SignoffRequest }) {
  const word = {
    submitted: '送審',
    approved: '核准',
    rejected: '駁回',
    withdrawn: '撤回',
    published: '發布',
  }
  return (
    <div className='mt-2 rounded-sm bg-subtle/70 px-3 py-2 text-xs'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <span className='font-medium'>
          簽核歷程 · 簽核人 {personName(req.approverId)}
        </span>
        <ExternalSignoffLink req={req} className='text-xs' />
      </div>
      <ol className='mt-1 space-y-0.5'>
        {req.events.map((e, i) => (
          <li
            key={i}
            className='grid grid-cols-[7.5rem_auto_1fr] gap-2 tabular-nums'
          >
            <span className='text-muted-foreground'>{fmtDate(e.at, true)}</span>
            <span
              className={cn(
                'font-medium',
                e.type === 'rejected' && 'text-danger-fg',
                e.type === 'approved' && 'text-success-fg'
              )}
            >
              {word[e.type]}
            </span>
            <span>
              {personName(e.by)}
              {e.comment && (
                <span className='text-muted-foreground'>：「{e.comment}」</span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
