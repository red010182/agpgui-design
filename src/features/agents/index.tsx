import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Copy, Search } from 'lucide-react'
import { toast } from 'sonner'
import type { Agent, AgentStatus } from '@/types'
import { deptOf, departments, personName } from '@/data/people'
import { dailyRuns, health, monthTokens } from '@/data/usage'
import { agentContent, ago, canSeeExecution, currentVersion, fmtDate, isAdmin, roleInfo } from '@/lib/domain'
import { cn } from '@/lib/utils'
import { useApp } from '@/stores/app-store'
import { AgentStatusChip, RolloutChip, DevChip, VersionTag } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { Page } from '@/components/agp/page'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AgentOps } from './ops'

export function CopyEndpoint({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1', className)}>
      <code className='truncate font-mono text-xs'>{value}</code>
      <Button
        type='button'
        size='sm'
        variant='ghost'
        className='h-6 px-1.5'
        aria-label='複製 endpoint'
        onClick={() => {
          navigator.clipboard?.writeText(value).then(
            () => toast.success('已複製 endpoint'),
            () => toast.error('無法複製，請手動選取')
          )
        }}
      >
        <Copy className='size-3.5' aria-hidden />
      </Button>
    </span>
  )
}

/** Agents = running instances. This list is the operations home. */
export function AgentList() {
  const agents = useApp((s) => s.agents)
  const profiles = useApp((s) => s.profiles)
  const role = useApp((s) => s.role)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'all' | AgentStatus>('all')
  const info = roleInfo(role)

  const rows = agents
    .map((a) => ({ a, p: profiles.find((p) => p.id === a.profileId)! }))
    .filter(({ p }) => p && canSeeExecution(role, p))
    .filter(({ a, p }) => !q || p.label.includes(q) || a.agentId.includes(q.toLowerCase()))
    .filter(({ a }) => status === 'all' || a.status === status)
    .sort((x, y) => x.p.dept.localeCompare(y.p.dept) || x.p.label.localeCompare(y.p.label, 'zh-Hant'))
  const prod = rows.filter((r) => r.a.kind === 'prod')
  const dev = rows.filter((r) => r.a.kind === 'dev')
  const hidden = agents.filter((a) => {
    const p = profiles.find((x) => x.id === a.profileId)
    return p && !canSeeExecution(role, p)
  }).length

  const filters: { id: 'all' | AgentStatus; label: string }[] = [
    { id: 'all', label: '全部' },
    { id: 'active', label: 'Active' },
    { id: 'paused', label: 'Paused' },
    { id: 'disabled', label: 'Disabled' },
  ]

  return (
    <Page
      title='Agents'
      crumbs={[{ label: 'Agents' }]}
      meta={
        <span>
          {isAdmin(role) ? `全平台 ${departments.length} 個部門` : `${deptOf(info.dept!).name}`}的 agent。agent 是 profile 生效後的執行實體，有自己的 ID、endpoint 與聊天室。
        </span>
      }
      actions={
        <div className='relative'>
          <Search className='pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder='搜尋名稱或 agent ID' aria-label='搜尋 agent' className='h-9 w-64 ps-8' />
        </div>
      }
    >
      <div role='radiogroup' aria-label='依狀態篩選' className='mb-4 inline-flex rounded-md border bg-subtle p-0.5'>
        {filters.map((f) => (
          <button
            key={f.id}
            role='radio'
            aria-checked={status === f.id}
            onClick={() => setStatus(f.id)}
            className={cn('rounded-sm px-3 py-1 text-sm tabular-nums', status === f.id ? 'bg-card font-medium shadow-[0_1px_2px_rgb(0_0_0/0.1)]' : 'text-muted-foreground hover:text-foreground')}
          >
            {f.label}
            <span className='ms-1 text-xs text-muted-foreground'>
              {f.id === 'all' ? rows.filter((r) => r.a.kind === 'prod').length : agents.filter((a) => a.kind === 'prod' && a.status === f.id && canSeeExecution(role, profiles.find((p) => p.id === a.profileId)!)).length}
            </span>
          </button>
        ))}
      </div>

      <DataBlock
        isEmpty={prod.length === 0}
        empty={{
          title: q || status !== 'all' ? '沒有符合條件的 agent' : '還沒有 agent',
          body: q || status !== 'all' ? '換個條件試試。' : 'profile 第一次發布後會自動建立 agent。到 Golden Profiles 挑一個 golden 建立 profile。',
        }}
      >
        <div className='overflow-x-auto'>
          <Table className='min-w-[1100px]'>
            <TableHeader>
              <TableRow>
                <TableHead>agent</TableHead>
                <TableHead>狀態</TableHead>
                <TableHead className='text-end'>今天 run</TableHead>
                <TableHead className='text-end'>錯誤率</TableHead>
                <TableHead className='text-end'>回應時間</TableHead>
                <TableHead className='text-end'>本月 token</TableHead>
                <TableHead className='text-end'>聊天室</TableHead>
                <TableHead>執行的 profile</TableHead>
                <TableHead>endpoint</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {prod.map(({ a }) => (
                <AgentRow key={a.id} a={a} />
              ))}
            </TableBody>
          </Table>
        </div>
        {hidden > 0 && <p className='border-t px-4 py-2 text-xs text-muted-foreground'>另有 {hidden} 個其他部門的 agent，你沒有權限查看執行狀況。</p>}
      </DataBlock>

      {dev.length > 0 && (
        <DataBlock title={`dev agents（${dev.length}）`} className='mt-4'>
          <p className='border-b px-4 py-2 text-xs text-muted-foreground'>開發中的 profile 暫時起的 agent，執行草稿內容，到期自動移除。</p>
          <ul className='divide-y'>
            {dev.map(({ a, p }) => (
              <li key={a.id} className='flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm'>
                <Link to='/agents/$agentId' params={{ agentId: a.id }} className='font-mono font-medium hover:underline'>
                  {a.agentId}
                </Link>
                <DevChip />
                <span>
                  執行
                  <Link to='/profiles/$profileId' params={{ profileId: p.id }} search={{}} className='mx-1 font-medium hover:underline'>
                    {p.label}
                  </Link>
                  的草稿
                </span>
                <span className='text-muted-foreground'>
                  {personName(a.createdBy)} 於 {ago(a.createdAt)}啟動 · {a.expiresAt && `${fmtDate(a.expiresAt, true)} 到期`}
                </span>
                <CopyEndpoint value={a.endpoint} className='ms-auto max-w-[360px]' />
              </li>
            ))}
          </ul>
        </DataBlock>
      )}
    </Page>
  )
}

function AgentRow({ a }: { a: Agent }) {
  const p = useApp((s) => s.profiles.find((x) => x.id === a.profileId))!
  const chatrooms = useApp((s) => s.chatrooms)
  const runs = dailyRuns(a, chatrooms)
  const h = health(a)
  const content = agentContent(a, p)
  const tok = content ? Math.max(0, ...monthTokens(a, content).map((x) => x.used / x.quota)) : 0
  const mine = chatrooms.filter((c) => c.agentId === a.id)
  const cur = a.version ? { version: a.version } : undefined
  const latest = currentVersion(p)
  const old = mine.filter((c) => c.version !== cur?.version && c.version !== a.rollout?.candidate).length
  return (
    <TableRow>
      <TableCell>
        <Link to='/agents/$agentId' params={{ agentId: a.id }} className='font-medium underline-offset-4 hover:underline'>
          {p.label}
        </Link>
        <p className='text-xs text-muted-foreground'>
          <span className='font-mono'>{a.agentId}</span> · {deptOf(p.dept).name}
        </p>
      </TableCell>
      <TableCell>
        <span className='flex flex-wrap items-center gap-1.5'>
          <AgentStatusChip status={a.status} />
          <RolloutChip rollout={a.rollout} />
        </span>
      </TableCell>
      <TableCell className='text-end tabular-nums'>{runs.at(-1)}</TableCell>
      <TableCell className={cn('text-end tabular-nums', h.errorRate >= 0.03 && 'font-medium text-warning-fg')}>{(h.errorRate * 100).toFixed(1)}%</TableCell>
      <TableCell className='text-end tabular-nums'>{h.p50.toFixed(1)} 秒</TableCell>
      <TableCell className={cn('text-end tabular-nums', tok >= 0.8 && 'font-medium text-warning-fg')}>{Math.round(tok * 100)}%</TableCell>
      <TableCell className='text-end tabular-nums'>
        {mine.length}
        {old > 0 && <span className='text-muted-foreground'>（舊版 {old}）</span>}
      </TableCell>
      <TableCell>
        <Link to='/profiles/$profileId' params={{ profileId: p.id }} search={{}} className='inline-flex items-center gap-1.5 hover:underline'>
          {cur && <VersionTag v={cur.version} />}
          {latest && cur && latest.version !== cur.version && latest.version !== a.rollout?.candidate && (
            <span className='text-xs text-muted-foreground'>最新 {latest.version} 未部署</span>
          )}
        </Link>
      </TableCell>
      <TableCell className='max-w-[260px]'>
        <CopyEndpoint value={a.endpoint} />
      </TableCell>
    </TableRow>
  )
}

export function AgentDetail({ agentId }: { agentId: string }) {
  const agent = useApp((s) => s.agents.find((a) => a.id === agentId))
  const profile = useApp((s) => (agent ? s.profiles.find((p) => p.id === agent.profileId) : undefined))
  const goldens = useApp((s) => s.goldens)
  const role = useApp((s) => s.role)
  const stopDevAgent = useApp((s) => s.stopDevAgent)

  if (!agent || !profile) {
    return (
      <Page title='找不到這個 agent' crumbs={[{ label: 'Agents', to: '/agents' }]}>
        <p className='text-muted-foreground'>dev agent 可能已到期移除，或網址有誤。請從 Agents 重新選擇。</p>
      </Page>
    )
  }
  const dept = deptOf(profile.dept)
  const crumbs = [{ label: 'Agents', to: '/agents' }, { label: agent.agentId }]
  if (!canSeeExecution(role, profile)) {
    return (
      <Page title={`agent ${agent.agentId}`} crumbs={crumbs} readOnly={`這是${dept.name}的 agent。`}>
        <DataBlock title='執行狀況' denied={`agent 的執行狀況、聊天室與對話只有${dept.name}與平台管理員可以查看。`}>
          {null}
        </DataBlock>
      </Page>
    )
  }
  const golden = goldens.find((g) => g.id === profile.goldenId)!
  const cur = agent.version ? { version: agent.version } : undefined
  const canEdit = isAdmin(role) || roleInfo(role).dept === profile.dept

  return (
    <Page
      crumbs={crumbs}
      title={
        <span className='flex flex-wrap items-center gap-2'>
          {profile.label}
          <span className='font-mono text-base font-normal text-muted-foreground'>{agent.agentId}</span>
          <AgentStatusChip status={agent.status} />
          <RolloutChip rollout={agent.rollout} />
          {agent.kind === 'dev' && <DevChip />}
        </span>
      }
      meta={
        <>
          <span>{dept.name}</span>
          <span aria-hidden>·</span>
          <span className='inline-flex items-center gap-1.5'>
            執行 profile
            <Link to='/profiles/$profileId' params={{ profileId: profile.id }} search={{}} className='font-medium text-foreground hover:underline'>
              {profile.label}
            </Link>
            {agent.kind === 'dev' ? <span>的草稿</span> : cur && <VersionTag v={cur.version} />}
          </span>
          <span aria-hidden>·</span>
          <span>golden {golden.name}</span>
          <span aria-hidden>·</span>
          <span>建立於 {fmtDate(agent.createdAt)}</span>
        </>
      }
      actions={
        agent.kind === 'dev' &&
        canEdit && (
          <Button
            size='sm'
            variant='outline'
            onClick={() => {
              const r = stopDevAgent(profile.id)
              if (r.ok) toast.success(r.message)
              else toast.error(r.message)
            }}
          >
            停止並移除 dev agent
          </Button>
        )
      }
    >
      <div className='mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-md border bg-card px-4 py-2.5 text-sm'>
        <span className='flex min-w-0 items-center gap-2'>
          <span className='text-muted-foreground'>endpoint</span>
          <CopyEndpoint value={agent.endpoint} />
        </span>
        {agent.kind === 'dev' && agent.expiresAt && <span className='text-muted-foreground'>{fmtDate(agent.expiresAt, true)} 自動移除</span>}
        <span className='text-xs text-muted-foreground'>
          prompt 送到 agent gateway 後由 worker pool 處理，agent 本身不是一台機器。
        </span>
      </div>
      <AgentOps agent={agent} profile={profile} canEdit={canEdit} />
    </Page>
  )
}
