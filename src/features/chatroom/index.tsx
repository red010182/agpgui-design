import { useMemo } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { runsFor } from '@/data/chatrooms'
import { deptOf } from '@/data/people'
import type { Run } from '@/types'
import { CircleX, Lock } from 'lucide-react'
import { useApp } from '@/stores/app-store'
import {
  canSeeExecution,
  currentVersion,
  fmtDate,
  fmtTokens,
} from '@/lib/domain'
import { cn } from '@/lib/utils'
import { AgentStatusChip, Chip, VersionTag } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { Page } from '@/components/agp/page'

const phaseColor = [
  'var(--chart-1)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-6)',
]

export function ChatroomDetail({
  chatroomId,
  run,
}: {
  chatroomId: string
  run?: number
}) {
  const chatroom = useApp((s) => s.chatrooms.find((c) => c.id === chatroomId))
  const profile = useApp((s) =>
    chatroom ? s.profiles.find((p) => p.id === chatroom.profileId) : undefined
  )
  const agent = useApp((s) => (chatroom ? s.agents.find((a) => a.id === chatroom.agentId) : undefined))
  const role = useApp((s) => s.role)
  const navigate = useNavigate()
  const runs = useMemo(() => (chatroom ? runsFor(chatroom) : []), [chatroom])

  if (!chatroom || !profile) {
    return (
      <Page
        title='找不到這個聊天室'
        crumbs={[{ label: 'Agent Profiles', to: '/profiles' }]}
      >
        <p className='text-muted-foreground'>
          聊天室可能已被刪除，請從 agent 頁面重新選擇。
        </p>
      </Page>
    )
  }
  const dept = deptOf(profile.dept)
  const crumbs = [
    { label: 'Agents', to: '/agents' },
    { label: agent ? `${profile.label}（${agent.agentId}）` : profile.label, to: agent ? `/agents/${agent.id}` : `/profiles/${profile.id}` },
    { label: chatroom.title },
  ]
  if (!canSeeExecution(role, profile)) {
    return (
      <Page
        title='聊天室'
        crumbs={crumbs}
        readOnly={`這是${dept.name}的聊天室。`}
      >
        <div className='flex items-start gap-3 rounded-md border bg-card px-4 py-5'>
          <Lock
            className='mt-0.5 size-4 shrink-0 text-muted-foreground'
            aria-hidden
          />
          <div>
            <p className='font-medium'>你沒有權限查看這個聊天室</p>
            <p className='text-muted-foreground'>
              聊天室內容只有{dept.name}與平台管理員可以查看。
            </p>
          </div>
        </div>
      </Page>
    )
  }

  // the version the agent runs for new chatrooms now
  const cur = agent?.version ? { version: agent.version } : currentVersion(profile)
  const selected = runs.find((r) => r.index === run) ?? runs[runs.length - 1]
  const maxMs = Math.max(...runs.map((r) => r.totalMs))
  const errors = runs.filter((r) => r.status === 'error').length
  const totalTokens = runs.reduce(
    (s, r) => s + r.inputTokens + r.outputTokens,
    0
  )
  const select = (i: number) =>
    navigate({
      to: '/chatrooms/$chatroomId',
      params: { chatroomId },
      search: { run: i },
      replace: true,
    })

  return (
    <Page
      crumbs={crumbs}
      title={chatroom.title}
      meta={
        <>
          <span>{chatroom.ownerName}</span>
          <span aria-hidden>·</span>
          <span>建立於 {fmtDate(chatroom.createdAt, true)}</span>
          <span aria-hidden>·</span>
          <span className='inline-flex items-center gap-1.5'>
            使用版本{' '}
            <VersionTag
              v={chatroom.version}
              current={chatroom.version === cur?.version}
            />
            {cur && chatroom.version !== cur.version && (
              <span>
                （agent 目前執行 {cur.version}，聊天室建立時鎖定版本，不會自動更新）
              </span>
            )}
          </span>
          <span aria-hidden>·</span>
          {agent && <AgentStatusChip status={agent.status} />}
        </>
      }
    >
      <div className='grid gap-4 xl:grid-cols-[400px_minmax(0,1fr)]'>
        <DataBlock
          title={
            <div>
              <h2 className='text-base font-semibold'>Runs（{runs.length}）</h2>
              <p className='text-xs text-muted-foreground'>
                每次提問是一個 run · 共 {fmtTokens(totalTokens)} token
                {errors ? ` · ${errors} 次未完成` : ''}
              </p>
            </div>
          }
          skeleton='list'
          rows={8}
          isEmpty={runs.length === 0}
          empty={{
            title: '這個聊天室還沒有 run',
            body: '使用者送出第一個問題後會出現在這裡。',
          }}
          className='self-start'
        >
          <ol
            className='divide-y'
            aria-label='run 列表'
            onKeyDown={(e) => {
              if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
              e.preventDefault()
              const n = Math.min(
                runs.length,
                Math.max(1, selected.index + (e.key === 'ArrowDown' ? 1 : -1))
              )
              select(n)
              requestAnimationFrame(() =>
                document.getElementById(`run-btn-${n}`)?.focus()
              )
            }}
          >
            {runs.map((r) => (
              <li key={r.id}>
                <button
                  id={`run-btn-${r.index}`}
                  type='button'
                  onClick={() => select(r.index)}
                  aria-current={selected.index === r.index}
                  className={cn(
                    'grid w-full grid-cols-[28px_minmax(0,1fr)] gap-2 px-4 py-2.5 text-start hover:bg-subtle',
                    selected.index === r.index && 'bg-subtle'
                  )}
                >
                  <span className='pt-0.5 text-xs text-muted-foreground tabular-nums'>
                    #{r.index}
                  </span>
                  <span className='min-w-0'>
                    <span className='block truncate text-sm'>
                      {r.prompt.text}
                    </span>
                    <span className='mt-1 flex items-center gap-2'>
                      <span className='h-1.5 flex-1 overflow-hidden rounded-full bg-subtle'>
                        <span
                          className={cn(
                            'block h-full rounded-full',
                            r.status === 'error' ? 'bg-danger-fg' : 'bg-chart-4'
                          )}
                          style={{ width: `${(r.totalMs / maxMs) * 100}%` }}
                        />
                      </span>
                      <span className='w-12 text-end text-xs text-muted-foreground tabular-nums'>
                        {(r.totalMs / 1000).toFixed(1)} 秒
                      </span>
                      {r.status === 'error' && (
                        <Chip t='danger'>
                          <CircleX aria-hidden /> 未完成
                        </Chip>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </DataBlock>

        {selected && <RunDetail run={selected} />}
      </div>
      <p className='mt-4 text-xs text-muted-foreground'>
        鍵盤：在 run 列表按 ↑↓ 切換。
        <Link
          to='/agents/$agentId'
          params={{ agentId: chatroom.agentId }}
          className='ms-1 underline'
        >
          回到 agent {agent?.agentId} 的維運頁
        </Link>
      </p>
    </Page>
  )
}

function RunDetail({ run }: { run: Run }) {
  return (
    <DataBlock
      title={
        <div>
          <h2 className='text-base font-semibold'>Run #{run.index}</h2>
          <p className='text-xs text-muted-foreground'>
            {fmtDate(run.prompt.at, true)} · 花了{' '}
            {(run.totalMs / 1000).toFixed(1)} 秒 · 輸入{' '}
            {run.inputTokens.toLocaleString()} / 輸出{' '}
            {run.outputTokens.toLocaleString()} token
          </p>
        </div>
      }
      skeleton='form'
    >
      <div className='space-y-5 px-4 py-4'>
        <section aria-label='處理時間'>
          <h3 className='mb-2 text-sm font-semibold'>時間花在哪裡</h3>
          <div
            className='flex h-6 overflow-hidden rounded-sm'
            role='img'
            aria-label={run.phases
              .map((p) => `${p.label} ${(p.durationMs / 1000).toFixed(1)} 秒`)
              .join('、')}
          >
            {run.phases.map((p, i) => (
              <div
                key={p.label}
                style={{
                  width: `${(p.durationMs / run.totalMs) * 100}%`,
                  background: phaseColor[i],
                }}
                className='border-e-2 border-card last:border-e-0'
              />
            ))}
          </div>
          <ul className='mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4'>
            {run.phases.map((p, i) => (
              <li key={p.label} className='flex items-center gap-1.5'>
                <span
                  aria-hidden
                  className='size-2.5 rounded-[2px]'
                  style={{ background: phaseColor[i] }}
                />
                {p.label}
                <span className='ms-auto text-muted-foreground tabular-nums'>
                  {(p.durationMs / 1000).toFixed(1)} 秒
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label='對話' className='space-y-3'>
          <div>
            <p className='mb-1 text-xs text-muted-foreground'>
              使用者 · {fmtDate(run.prompt.at, true)}
            </p>
            <p className='rounded-md bg-subtle px-3 py-2'>{run.prompt.text}</p>
          </div>
          <div>
            <p className='mb-1 text-xs text-muted-foreground'>
              agent · {fmtDate(run.response.at, true)}
            </p>
            <div
              className={cn(
                'rounded-md border px-3 py-2 text-sm leading-6 whitespace-pre-wrap',
                run.status === 'error' &&
                  'border-danger-fg/40 bg-danger-bg text-danger-fg'
              )}
            >
              {run.response.text}
            </div>
          </div>
        </section>
      </div>
    </DataBlock>
  )
}
