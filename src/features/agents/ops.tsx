import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { NOW } from '@/data/people'
import { dailyRuns, health, monthTokens } from '@/data/usage'
import type { Agent, AgentProfile, AgentStatus } from '@/types'
import { CirclePause, CirclePlay, Ban, History } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/stores/app-store'
import { agentContent, ago, currentVersion, fmtTokens, versionCounts } from '@/lib/domain'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  AgentStatusChip,
  VersionTag,
  agentStatusHelp,
} from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { VersionBar } from '@/components/agp/version-bar'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DeployDialog } from './deploy-dialog'
import { RolloutPanel } from './rollout'

const statusMeta: Record<
  AgentStatus,
  { label: string; icon: typeof CirclePlay; verb: string }
> = {
  active: { label: 'Active', icon: CirclePlay, verb: '恢復為 Active' },
  paused: { label: 'Paused', icon: CirclePause, verb: '暫停（Paused）' },
  disabled: { label: 'Disabled', icon: Ban, verb: '停用（Disabled）' },
}

/** Operations view of one agent: health, usage, status control and its chatrooms. */
export function AgentOps({
  agent,
  profile,
  canEdit,
}: {
  agent: Agent
  profile: AgentProfile
  canEdit: boolean
}) {
  const all = useApp((s) => s.chatrooms)
  const testRuns = useApp((s) => s.testRuns)
  const setAgentStatus = useApp((s) => s.setAgentStatus)
  const [target, setTarget] = useState<AgentStatus | null>(null)
  const [version, setVersion] = useState('all')
  const [sort, setSort] = useState<'active' | 'created'>('active')
  const mine = useMemo(
    () => all.filter((c) => c.agentId === agent.id),
    [all, agent.id]
  )
  const latestV = currentVersion(profile)
  const cur = { version: agent.kind === 'dev' ? '草稿' : (agent.version ?? '—') }
  const [deployOpen, setDeployOpen] = useState(false)
  const canDeploy = canEdit && agent.kind === 'prod' && profile.versions.length > 1
  const counts = agent.kind === 'dev' ? [] : versionCounts(profile, mine)
  const runs = dailyRuns(agent, all)
  const content = agentContent(agent, profile)
  const tokens = content ? monthTokens(agent, content) : []
  const list = mine
    .filter((c) => version === 'all' || c.version === version)
    .sort((a, b) =>
      sort === 'active'
        ? b.lastActiveAt.localeCompare(a.lastActiveAt)
        : b.createdAt.localeCompare(a.createdAt)
    )
  const shown = list.slice(0, 40)
  const activeRecent = mine.filter(
    (c) => NOW.getTime() - new Date(c.lastActiveAt).getTime() < 7 * 864e5
  ).length

  const today = runs[runs.length - 1]
  const yesterday = runs[runs.length - 2]
  const hl = health(agent)
  const tokenPct = Math.max(0, ...tokens.map((t) => t.used / t.quota))
  const lastTest = testRuns.filter((r) => r.profileId === profile.id && !r.version.includes('草稿')).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
  const testPass = lastTest ? lastTest.results.filter((r) => r.pass).length : 0
  const oldN = mine.filter((c) => c.version !== cur.version && c.version !== agent.rollout?.candidate).length

  const ro = agent.rollout
  const tag = (v: string) => (ro && v === ro.candidate ? '新版（藍）' : ro && v === ro.stable ? '線上（綠）' : v !== cur.version ? '舊版' : '')

  return (
    <div className='space-y-4'>
      {ro && <RolloutPanel agent={agent} profile={profile} canEdit={canEdit} />}
      <DataBlock skeleton='list' rows={1}>
        <dl className='grid grid-cols-2 divide-y sm:grid-cols-3 sm:divide-y-0 xl:grid-cols-6 xl:divide-x'>
          <Kpi label='今天 run' value={`${today} 次`} note={yesterday ? `昨天 ${yesterday} 次` : undefined} />
          <Kpi label='錯誤率（近 7 天）' value={`${(hl.errorRate * 100).toFixed(1)}%`} warn={hl.errorRate >= 0.03} note={hl.errorRate >= 0.03 ? '偏高，建議查看未完成的 run' : '正常'} />
          <Kpi label='回應時間' value={`${hl.p50.toFixed(1)} 秒`} note={`九成在 ${hl.p90.toFixed(1)} 秒內`} />
          <Kpi label='本月 token' value={`${Math.round(tokenPct * 100)}%`} warn={tokenPct >= 0.8} note={tokenPct >= 0.8 ? '接近每月上限' : '配額內'} />
          <Kpi
            label='最近 test'
            value={lastTest ? `${testPass}/${lastTest.results.length} 通過` : '未執行'}
            warn={!!lastTest && testPass < lastTest.results.length}
            note={lastTest ? `${lastTest.version} · ${ago(lastTest.startedAt)}` : '到 profile 的「測試」分頁執行'}
          />
          <Kpi label='聊天室' value={`${activeRecent} 個活躍`} note={`共 ${mine.length} 個 · 舊版 ${oldN} 個`} />
        </dl>
      </DataBlock>

      <div className='grid gap-4 xl:grid-cols-3'>
        <DataBlock title='agent 狀態' skeleton='form' rows={3}>
          <div className='space-y-3 px-4 py-3'>
            {agent.kind === 'prod' && (
              <div className='flex flex-wrap items-center gap-2 border-b pb-3'>
                <span className='text-sm'>執行版本</span>
                <VersionTag v={cur.version} current />
                {latestV && latestV.version !== agent.version && latestV.version !== agent.rollout?.candidate && (
                  <span className='text-xs text-muted-foreground'>最新核准 {latestV.version}（未部署）</span>
                )}
                {canDeploy && (
                  <Button size='sm' variant='outline' className='ms-auto h-7' onClick={() => setDeployOpen(true)}>
                    <History aria-hidden /> 切換版本…
                  </Button>
                )}
              </div>
            )}
            <div className='flex items-center gap-2'>
              <AgentStatusChip status={agent.status} />
              <span className='text-sm text-muted-foreground'>
                {agentStatusHelp[agent.status]}
              </span>
            </div>
            {canEdit && agent.kind === 'prod' ? (
              <div className='flex flex-wrap gap-2'>
                {(['active', 'paused', 'disabled'] as AgentStatus[])
                  .filter((s) => s !== agent.status)
                  .map((s) => {
                    const M = statusMeta[s]
                    return (
                      <Button
                        key={s}
                        size='sm'
                        variant='outline'
                        className={cn(
                          s === 'disabled' &&
                            'text-danger-fg hover:text-danger-fg'
                        )}
                        onClick={() => setTarget(s)}
                      >
                        <M.icon aria-hidden /> {M.verb}
                      </Button>
                    )
                  })}
              </div>
            ) : (
              <p className='text-sm text-muted-foreground'>
                {agent.kind === 'dev' ? 'dev agent 執行草稿，到期自動移除；可在 profile 的「測試」分頁停止。' : '只有部門與平台管理員可以變更狀態。'}
              </p>
            )}
            <p className='text-xs text-muted-foreground'>
              狀態變更立即生效，不需要簽核，也不會產生新版本。
            </p>
            {agent.history && agent.history.length > 0 && (
              <details className='border-t pt-2 text-sm'>
                <summary className='cursor-pointer text-muted-foreground'>版本切換紀錄（{agent.history.length}）</summary>
                <ol className='mt-2 space-y-1'>
                  {[...agent.history].reverse().map((e, i) => (
                    <li key={i} className='text-xs'>
                      <span className='me-2 text-muted-foreground tabular-nums'>{ago(e.at)}</span>
                      {e.text}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </div>
        </DataBlock>

        <DataBlock title='最近 14 天的 run 次數' skeleton='list' rows={3}>
          <div className='px-4 py-3'>
            <DailyBars data={runs} />
          </div>
        </DataBlock>

        <DataBlock title='本月 token 用量' skeleton='list' rows={3}>
          <ul className='space-y-3 px-4 py-3'>
            {tokens.map((t) => {
              const pct = Math.min(100, (t.used / t.quota) * 100)
              const high = pct >= 80
              return (
                <li key={t.model}>
                  <div className='flex items-baseline justify-between gap-2 text-sm'>
                    <span className='font-mono text-[13px]'>{t.model}</span>
                    <span className='tabular-nums'>
                      {fmtTokens(t.used)} / {fmtTokens(t.quota)}
                    </span>
                  </div>
                  <div
                    className='mt-1 h-2 overflow-hidden rounded-full bg-subtle'
                    role='img'
                    aria-label={`已用 ${Math.round(pct)}%`}
                  >
                    <div
                      className={cn(
                        'h-full rounded-full',
                        high ? 'bg-warning-fg' : 'bg-primary'
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p
                    className={cn(
                      'mt-0.5 text-xs',
                      high
                        ? 'font-medium text-warning-fg'
                        : 'text-muted-foreground'
                    )}
                  >
                    已用 {Math.round(pct)}%{high ? '，接近每月上限' : ''}（12/1
                    起算）
                  </p>
                </li>
              )
            })}
          </ul>
        </DataBlock>
      </div>

      <DataBlock
        title={
          <div className='min-w-0'>
            <h2 className='text-base font-semibold'>聊天室</h2>
            <p className='text-xs text-muted-foreground'>
              共 {mine.length} 個 · 近 7 天有活動 {activeRecent} 個 ·
              每個聊天室在建立時鎖定版本，之後不會改變
            </p>
          </div>
        }
        actions={
          <>
            <Select value={version} onValueChange={setVersion}>
              <SelectTrigger
                size='sm'
                className='w-[150px]'
                aria-label='依版本篩選'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>全部版本</SelectItem>
                {counts
                  .filter((c) => c.count > 0)
                  .map((c) => (
                    <SelectItem key={c.version} value={c.version}>
                      {c.version}（{c.count}）
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Select
              value={sort}
              onValueChange={(v) => setSort(v as 'active' | 'created')}
            >
              <SelectTrigger size='sm' className='w-[150px]' aria-label='排序'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='active'>最近有活動</SelectItem>
                <SelectItem value='created'>最近建立</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
        isEmpty={mine.length === 0}
        empty={{
          title: '還沒有聊天室',
          body:
            agent.status === 'disabled'
              ? 'agent 已停用，不會建立新的聊天室。'
              : '使用者開始和這個 agent 對話後，聊天室會出現在這裡。',
        }}
      >
        <div className='border-b px-4 py-3'>
          <VersionBar counts={counts} current={cur.version} />
        </div>
        <div className='overflow-x-auto'>
          <Table className='min-w-[760px]'>
            <TableHeader>
              <TableRow>
                <TableHead>聊天室</TableHead>
                <TableHead>使用者</TableHead>
                <TableHead>版本</TableHead>
                <TableHead className='text-end'>run</TableHead>
                <TableHead className='text-end'>token</TableHead>
                <TableHead>最近活動</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className='max-w-[320px]'>
                    <Link
                      to='/chatrooms/$chatroomId'
                      params={{ chatroomId: c.id }}
                      className='font-medium underline-offset-4 hover:underline'
                    >
                      {c.title}
                    </Link>
                  </TableCell>
                  <TableCell>{c.ownerName}</TableCell>
                  <TableCell>
                    <span className='inline-flex items-center gap-1.5'>
                      <VersionTag
                        v={c.version}
                        current={c.version === cur.version}
                      />
                      {tag(c.version) && (
                        <span
                          className={cn(
                            'text-xs',
                            ro && c.version === ro.candidate
                              ? 'font-medium text-info-fg'
                              : ro && c.version === ro.stable
                                ? 'font-medium text-success-fg'
                                : 'text-muted-foreground'
                          )}
                        >
                          {tag(c.version)}
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>
                    {c.runCount}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>
                    {fmtTokens(c.tokens)}
                  </TableCell>
                  <TableCell className='text-muted-foreground'>
                    {ago(c.lastActiveAt)}
                  </TableCell>
                </TableRow>
              ))}
              {list.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className='py-6 text-muted-foreground'>
                    這個版本沒有聊天室。
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        {list.length > shown.length && (
          <p className='border-t px-4 py-2 text-xs text-muted-foreground'>
            顯示最近 {shown.length} 個，共 {list.length} 個。
          </p>
        )}
      </DataBlock>

      {deployOpen && <DeployDialog agent={agent} profile={profile} onClose={() => setDeployOpen(false)} />}
      {target && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setTarget(null)}
          destructive={target === 'disabled'}
          title={`把 agent ${agent.agentId}（${profile.label}）${statusMeta[target].verb}？`}
          desc={
            <ul className='list-disc space-y-1 ps-5 text-foreground'>
              {target === 'paused' && (
                <>
                  <li>不再建立新的聊天室，使用者會看到「暫停服務」。</li>
                  <li>既有的 {mine.length} 個聊天室繼續運作。</li>
                </>
              )}
              {target === 'disabled' && (
                <>
                  <li>
                    全部停止，包含既有的 {mine.length}{' '}
                    個聊天室，使用者無法再對話。
                  </li>
                  <li>設定與版本都會保留，之後可以恢復。</li>
                </>
              )}
              {target === 'active' && (
                <>
                  <li>開始接新的聊天室，新聊天室使用 {cur.version}。</li>
                  {agent.status === 'disabled' && (
                    <li>既有聊天室恢復運作，各自維持原本的版本。</li>
                  )}
                </>
              )}
              <li>立即生效，不需要簽核。</li>
            </ul>
          }
          confirmText={statusMeta[target].verb}
          handleConfirm={() => {
            const r = setAgentStatus(agent.id, target)
            setTarget(null)
            if (r.ok) toast.success(r.message)
            else toast.error(r.message)
          }}
        />
      )}
    </div>
  )
}

function DailyBars({ data }: { data: number[] }) {
  const max = Math.max(1, ...data)
  const total = data.reduce((a, b) => a + b, 0)
  const start = new Date('2026-11-21T00:00:00+08:00')
  const label = (i: number) => {
    const d = new Date(start.getTime() + i * 864e5)
    return `${d.getMonth() + 1}/${d.getDate()}`
  }
  return (
    <div>
      <p className='mb-2 text-sm'>
        合計 <strong className='tabular-nums'>{total}</strong> 次 · 今天{' '}
        <strong className='tabular-nums'>{data[data.length - 1]}</strong> 次
      </p>
      <div
        className='flex h-24 items-end gap-1'
        role='img'
        aria-label={`每日 run 次數：${data.map((n, i) => `${label(i)} ${n} 次`).join('、')}`}
      >
        {data.map((n, i) => (
          <div
            key={i}
            className='flex h-full flex-1 flex-col justify-end'
            title={`${label(i)}：${n} 次`}
          >
            <div
              className={cn(
                'min-h-px rounded-t-[2px]',
                i === data.length - 1 ? 'bg-primary' : 'bg-chart-3'
              )}
              style={{ height: `${(n / max) * 100}%` }}
            />
          </div>
        ))}
      </div>
      <div className='mt-1 flex justify-between text-[11px] text-muted-foreground tabular-nums'>
        <span>{label(0)}</span>
        <span>{label(7)}</span>
        <span>今天</span>
      </div>
    </div>
  )
}

function Kpi({ label, value, note, warn }: { label: string; value: string; note?: string; warn?: boolean }) {
  return (
    <div className='px-4 py-3'>
      <dt className='text-xs text-muted-foreground'>{label}</dt>
      <dd className={cn('mt-0.5 text-xl leading-7 font-semibold tabular-nums', warn && 'text-warning-fg')}>{value}</dd>
      {note && <dd className={cn('text-xs', warn ? 'font-medium text-warning-fg' : 'text-muted-foreground')}>{note}</dd>}
    </div>
  )
}
