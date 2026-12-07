import { Link } from '@tanstack/react-router'
import { deptOf, personName } from '@/data/people'
import { dailyRuns, health, monthTokens } from '@/data/usage'
import type { Agent, AgentProfile } from '@/types'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '@/stores/app-store'
import {
  needsAction,
  behindBy,
  canSeeExecution,
  changeStage,
  currentVersion,
  goldenStage,
  isAdmin,
  latestMajor,
  roleInfo,
  waited, agentContent, baseMajor } from '@/lib/domain'
import { requestTarget } from '@/lib/lookup'
import { AgentStatusChip, StageChip, VersionTag } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { Page } from '@/components/agp/page'

export function Overview() {
  const role = useApp((s) => s.role)
  const profiles = useApp((s) => s.profiles)
  const goldens = useApp((s) => s.goldens)
  const requests = useApp((s) => s.requests)
  const chatrooms = useApp((s) => s.chatrooms)
  const agents = useApp((s) => s.agents)
  const info = roleInfo(role)
  const admin = isAdmin(role)
  const scope = admin ? profiles : profiles.filter((p) => p.dept === info.dept)
  // live agents in scope (dev agents excluded from ops KPIs)
  const scoped = agents
    .filter((a) => a.kind === 'prod')
    .map((a) => ({ a, p: profiles.find((x) => x.id === a.profileId)! }))
    .filter(({ p }) => p && scope.includes(p))
  const tokFrac = (a: Agent, p: AgentProfile) => {
    const c = agentContent(a, p)
    return c ? Math.max(0, ...monthTokens(a, c).map((x) => x.used / x.quota)) : 0
  }
  const mine = requests.filter((r) => r.submittedBy === info.userId)
  const todo = mine.filter((r) => needsAction(r, requests))
  const waiting = mine.filter((r) => r.status === 'in-review')
  const behind = scope.filter(
    (p) => behindBy(p, goldens.find((g) => g.id === p.goldenId)!) > 0
  )
  const attention = scoped
    .filter(({ a, p }) => canSeeExecution(role, p) && a.status !== 'disabled')
    .map(({ a, p }) => ({ p, h: health(a), t: tokFrac(a, p) }))
    .filter((x) => x.h.errorRate >= 0.03 || x.t >= 0.8)
  const goldenWork = goldens
    .map((g) => ({ g, ...goldenStage(g, requests) }))
    .filter((x) => x.stage !== 'none')

  return (
    <Page
      title='總覽'
      meta={
        <span>
          {info.label}（{personName(info.userId)}）·{' '}
          {admin ? '可以看到所有部門' : `${deptOf(info.dept!).name}`}
        </span>
      }
    >
      <DataBlock skeleton='list' rows={1} className='mb-4'>
        <dl className='grid grid-cols-2 divide-y sm:grid-cols-4 sm:divide-x sm:divide-y-0'>
          <OpsKpi label='agent' value={`${scoped.filter((x) => x.a.status === 'active').length} 個 Active`} note={`Paused ${scoped.filter((x) => x.a.status === 'paused').length} · Disabled ${scoped.filter((x) => x.a.status === 'disabled').length}`} />
          <OpsKpi label='今天 run' value={`${scoped.reduce((n, x) => n + dailyRuns(x.a, chatrooms).at(-1)!, 0)} 次`} note={`近 14 天 ${scoped.reduce((n, x) => n + dailyRuns(x.a, chatrooms).reduce((u, v) => u + v, 0), 0)} 次`} />
          <OpsKpi label='需要注意' value={`${attention.length} 個 agent`} warn={attention.length > 0} note={attention.length ? attention.map((a) => a.p.label).join('、') : '錯誤率與 token 都正常'} />
          <OpsKpi label='待我處理' value={`${todo.length} 件`} warn={todo.length > 0} note={`等別人簽核 ${waiting.length} 件`} />
        </dl>
      </DataBlock>

        <DataBlock
          className='mb-4'
          title={admin ? '各部門的 agent' : '部門的 agent'}
          isEmpty={scoped.length === 0}
          empty={{
            title: '還沒有 agent',
            body: '到 Golden Profiles 選一個 golden 建立部門 profile。',
          }}
        >
          <div className='overflow-x-auto'>
            <table className='w-full min-w-[960px] text-sm'>
              <thead className='border-b text-left text-xs text-muted-foreground'>
                <tr>
                  <th className='px-4 py-2 font-medium'>名稱</th>
                  {admin && <th className='px-4 py-2 font-medium'>部門</th>}
                  <th className='px-4 py-2 font-medium'>狀態</th>
                  <th className='px-4 py-2 text-end font-medium'>今天 run</th>
                  <th className='px-4 py-2 text-end font-medium'>錯誤率</th>
                  <th className='px-4 py-2 text-end font-medium'>本月 token</th>
                  <th className='px-4 py-2 text-end font-medium'>聊天室</th>
                  <th className='px-4 py-2 font-medium'>版本</th>
                  <th className='px-4 py-2 font-medium'>設定變更</th>
                </tr>
              </thead>
              <tbody>
                {scoped.map(({ a, p }) => (
                  <AgentRow key={a.id} a={a} p={p} admin={admin} />
                ))}
              </tbody>
            </table>
          </div>
        </DataBlock>

      <div className='grid gap-4 xl:grid-cols-2'>
        <DataBlock
          title='需要我處理'
          skeleton='list'
          rows={3}
          isEmpty={todo.length === 0}
          empty={{
            title: '目前沒有需要你處理的事',
            body: 'golden 申請被核准（等你發布）或申請被駁回（等你修改）時會出現在這裡。',
          }}
          actions={
            <Link
              to='/requests'
              className='text-sm text-primary hover:underline'
            >
              我的申請
            </Link>
          }
        >
          <ul className='divide-y'>
            {todo.map((r) => {
              const t = requestTarget(r)
              return (
                <li
                  key={r.id}
                  className='flex flex-wrap items-center justify-between gap-2 px-4 py-2.5'
                >
                  <span className='flex flex-wrap items-center gap-2'>
                    <span className='font-medium'>{t.name}</span>
                    <StageChip
                      stage={r.status === 'approved' ? 'approved' : 'rejected'}
                      version={r.proposedVersion}
                    />
                  </span>
                  {t.link && (
                    <Link
                      to={t.link.to}
                      params={t.link.params as never}
                      search={t.link.search as never}
                      className='inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline'
                    >
                      {r.status === 'approved' ? '去發布' : '看駁回意見'}{' '}
                      <ArrowRight className='size-3.5' aria-hidden />
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        </DataBlock>

        <DataBlock
          title='等別人簽核'
          skeleton='list'
          rows={3}
          isEmpty={waiting.length === 0}
          empty={{
            title: '沒有審核中的申請',
            body: '你送出的申請在簽核期間會顯示在這裡。',
          }}
        >
          <ul className='divide-y'>
            {waiting.map((r) => (
              <li
                key={r.id}
                className='flex flex-wrap items-center justify-between gap-2 px-4 py-2.5'
              >
                <span className='flex flex-wrap items-center gap-2'>
                  <span className='font-medium'>{requestTarget(r).name}</span>
                  <StageChip stage='in-review' version={r.proposedVersion} />
                </span>
                <span className='text-sm text-muted-foreground'>
                  等 {personName(r.approverId)} · 已等 {waited(r.submittedAt)}
                </span>
              </li>
            ))}
          </ul>
        </DataBlock>

        <DataBlock
          title='golden 有新版可以升級'
          skeleton='list'
          rows={3}
          isEmpty={behind.length === 0}
          empty={{
            title: '都是最新',
            body: '所有 profile 都基於最新發布的 golden 版本。',
          }}
        >
          <ul className='divide-y'>
            {behind.map((p) => {
              const g = goldens.find((x) => x.id === p.goldenId)!
              return (
                <li
                  key={p.id}
                  className='flex flex-wrap items-center justify-between gap-2 px-4 py-2.5'
                >
                  <span>
                    <span className='font-medium'>{p.label}</span>
                    <span className='ms-2 text-sm text-muted-foreground'>
                      基於 v{baseMajor(p)}，{g.name} 已有 v
                      {latestMajor(g)}
                    </span>
                  </span>
                  <Link
                    to='/profiles/$profileId'
                    params={{ profileId: p.id }}
                    search={{}}
                    className='text-sm text-primary hover:underline'
                  >
                    查看
                  </Link>
                </li>
              )
            })}
          </ul>
        </DataBlock>

        <DataBlock
          title='golden 新版進度'
          skeleton='list'
          rows={3}
          isEmpty={goldenWork.length === 0}
          empty={{
            title: '沒有進行中的 golden 新版',
            body: '平台管理員準備 golden 新版時會顯示在這裡。',
          }}
        >
          <ul className='divide-y'>
            {goldenWork.map(({ g, stage, request }) => (
              <li
                key={g.id}
                className='flex flex-wrap items-center justify-between gap-2 px-4 py-2.5'
              >
                <span className='flex items-center gap-2'>
                  <Link
                    to='/goldens/$goldenId'
                    params={{ goldenId: g.id }}
                    className='font-medium hover:underline'
                  >
                    {g.name}
                  </Link>
                  <StageChip
                    stage={stage}
                    version={
                      request?.proposedVersion ?? `v${latestMajor(g) + 1}`
                    }
                  />
                </span>
                <span className='text-sm text-muted-foreground'>
                  審核中的新版不影響部門，發布後才會提示升級
                </span>
              </li>
            ))}
          </ul>
        </DataBlock>
      </div>
    </Page>
  )
}

function AgentRow({ a, p, admin }: { a: Agent; p: AgentProfile; admin: boolean }) {
  const requests = useApp((s) => s.requests)
  const chatrooms = useApp((s) => s.chatrooms)
  const role = useApp((s) => s.role)
  const { stage, request } = changeStage(p, requests)
  const runs = dailyRuns(a, chatrooms)
  const see = canSeeExecution(role, p)
  const h = health(a)
  const c = agentContent(a, p)
  const tok = c ? Math.max(0, ...monthTokens(a, c).map((x) => x.used / x.quota)) : 0
  return (
    <tr className='border-b last:border-b-0'>
      <td className='px-4 py-2'>
        <Link to='/agents/$agentId' params={{ agentId: a.id }} className='font-medium hover:underline'>
          {p.label}
        </Link>
        <p className='font-mono text-xs text-muted-foreground'>{a.agentId}</p>
      </td>
      {admin && <td className='px-4 py-2'>{deptOf(p.dept).name}</td>}
      <td className='px-4 py-2'>{see && <AgentStatusChip status={a.status} />}</td>
      <td className='px-4 py-2 text-end tabular-nums'>{runs[runs.length - 1]}</td>
      <td className={cn('px-4 py-2 text-end tabular-nums', h.errorRate >= 0.03 && 'font-medium text-warning-fg')}>{(h.errorRate * 100).toFixed(1)}%</td>
      <td className={cn('px-4 py-2 text-end tabular-nums', tok >= 0.8 && 'font-medium text-warning-fg')}>{Math.round(tok * 100)}%</td>
      <td className='px-4 py-2 text-end tabular-nums'>{chatrooms.filter((x) => x.agentId === a.id).length}</td>
      <td className='px-4 py-2'>
        {(a.version ?? currentVersion(p)?.version) && <VersionTag v={(a.version ?? currentVersion(p)?.version)!} />}
      </td>
      <td className='px-4 py-2'>
        {stage === 'none' ? <span className='text-muted-foreground'>—</span> : <StageChip stage={stage} version={request?.proposedVersion} />}
      </td>
    </tr>
  )
}

function OpsKpi({ label, value, note, warn }: { label: string; value: string; note?: string; warn?: boolean }) {
  return (
    <div className='px-4 py-3'>
      <dt className='text-xs text-muted-foreground'>{label}</dt>
      <dd className={cn('mt-0.5 text-xl leading-7 font-semibold tabular-nums', warn && 'text-warning-fg')}>{value}</dd>
      {note && <dd className='truncate text-xs text-muted-foreground'>{note}</dd>}
    </div>
  )
}
