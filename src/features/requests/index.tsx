import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { personName } from '@/data/people'
import type { SignoffRequest } from '@/types'
import { toast } from 'sonner'
import { useApp } from '@/stores/app-store'
import { fmtDate, isAdmin, needsAction, roleInfo, waited } from '@/lib/domain'
import { kindLabel, requestTarget } from '@/lib/lookup'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { StageChip } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { Page } from '@/components/agp/page'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ExternalSignoffLink } from '@/features/profile/change-status'

type Filter = 'todo' | 'in-review' | 'done' | 'all'

export function MyRequests() {
  const requests = useApp((s) => s.requests)
  const profiles = useApp((s) => s.profiles)
  const role = useApp((s) => s.role)
  const me = roleInfo(role).userId
  const [scope, setScope] = useState<'mine' | 'all'>('mine')
  const [filter, setFilter] = useState<Filter>('todo')
  const base = requests.filter((r) => scope === 'all' || r.submittedBy === me)
  const groups: Record<Filter, SignoffRequest[]> = {
    todo: base.filter((r) => needsAction(r, requests)),
    'in-review': base.filter((r) => r.status === 'in-review'),
    done: base.filter(
      (r) => r.status === 'published' || r.status === 'withdrawn'
    ),
    all: base,
  }
  const list = [...groups[filter]].sort((a, b) =>
    b.submittedAt.localeCompare(a.submittedAt)
  )
  const filters: { id: Filter; label: string }[] = [
    { id: 'todo', label: '需要我處理' },
    { id: 'in-review', label: '審核中' },
    { id: 'done', label: '已完成' },
    { id: 'all', label: '全部' },
  ]

  return (
    <Page
      title='我的申請'
      crumbs={[{ label: '我的申請' }]}
      meta={
        <span>
          profile 的申請核准後就成為已核准的版本，要不要讓 agent 執行由 agent 頁決定；golden 的申請核准後由送審人按「發布」。被駁回的申請可以修改後重新送審。
        </span>
      }
      actions={
        isAdmin(role) && (
          <div
            role='radiogroup'
            aria-label='範圍'
            className='inline-flex rounded-md border bg-subtle p-0.5'
          >
            {(['mine', 'all'] as const).map((s) => (
              <button
                key={s}
                role='radio'
                aria-checked={scope === s}
                onClick={() => setScope(s)}
                className={cn(
                  'rounded-sm px-3 py-1 text-sm',
                  scope === s
                    ? 'bg-card font-medium shadow-[0_1px_2px_rgb(0_0_0/0.1)]'
                    : 'text-muted-foreground'
                )}
              >
                {s === 'mine' ? '我送出的' : '所有人的'}
              </button>
            ))}
          </div>
        )
      }
    >
      <div
        role='tablist'
        aria-label='申請狀態'
        className='mb-4 flex flex-wrap gap-1 border-b'
      >
        {filters.map((f) => (
          <button
            key={f.id}
            role='tab'
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              '-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm',
              filter === f.id
                ? 'border-primary font-medium'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {f.label}
            <span
              className={cn(
                'rounded-sm px-1.5 text-xs tabular-nums',
                f.id === 'todo' && groups.todo.length
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-subtle'
              )}
            >
              {groups[f.id].length}
            </span>
          </button>
        ))}
      </div>

      <DataBlock
        skeleton='list'
        isEmpty={list.length === 0}
        empty={
          filter === 'todo'
            ? {
                title: '沒有需要你處理的申請',
                body: '核准或駁回的申請會出現在這裡。審核中的申請請看「審核中」。',
              }
            : {
                title: '沒有申請',
                body: '從 profile 的「新增版本」或 Golden Profiles 的「用這個 golden 建立 profile」開始。',
              }
        }
      >
        <ul className='divide-y'>
          {list.map((r) => (
            <RequestRow key={r.id} req={r} me={me} profiles={profiles} />
          ))}
        </ul>
      </DataBlock>
    </Page>
  )
}

function RequestRow({
  req,
  me,
  profiles,
}: {
  req: SignoffRequest
  me: string
  profiles: ReturnType<typeof useApp.getState>['profiles']
}) {
  const withdraw = useApp((s) => s.withdraw)
  const abandon = useApp((s) => s.abandonCreate)
  const allReqs = useApp((s) => s.requests)
  const publish = useApp((s) => s.publish)
  const navigate = useNavigate()
  const [dlg, setDlg] = useState<'withdraw' | 'publish' | 'abandon' | null>(
    null
  )
  const isCreate = req.kind === 'golden-create'
  const open = needsAction(req, allReqs)
  const t = requestTarget(req)
  const mine = req.submittedBy === me
  const profile =
    req.targetType === 'profile'
      ? profiles.find((p) => p.id === req.targetId)
      : undefined
  const rejection = [...req.events].reverse().find((e) => e.type === 'rejected')
  // a profile request is done on approval (status 'published' internally): show it as 已核准
  const stage = req.status === 'withdrawn' ? 'draft' : req.status === 'published' && req.targetType === 'profile' ? 'accepted' : req.status
  const last = req.events[req.events.length - 1]
  const verb = {
    submitted: '送審',
    approved: '核准',
    rejected: '駁回',
    withdrawn: '撤回',
    published: '發布',
  }[last.type]

  return (
    <li className='grid gap-3 px-4 py-3 lg:grid-cols-[minmax(0,1fr)_auto]'>
      <div className='min-w-0 space-y-1'>
        <div className='flex flex-wrap items-center gap-2'>
          {t.link ? (
            <Link
              to={t.link.to}
              params={t.link.params as never}
              search={t.link.search as never}
              className='font-medium hover:underline'
            >
              {t.name}
            </Link>
          ) : (
            <span className='font-medium'>{t.name}</span>
          )}
          <span className='text-sm text-muted-foreground'>
            {t.dept} · {kindLabel[req.kind]}
          </span>
          {req.status === 'withdrawn' ? (
            <span className='text-xs text-muted-foreground'>
              已撤回 {req.proposedVersion}
            </span>
          ) : (
            <StageChip stage={stage} version={req.proposedVersion} />
          )}
        </div>
        <p className='text-sm'>{req.note}</p>
        <p className='text-xs text-muted-foreground'>
          {personName(req.submittedBy)} 於 {fmtDate(req.submittedAt, true)} 送審
          · 簽核人 {personName(req.approverId)}
          {req.status === 'in-review'
            ? ` · 已等 ${waited(req.submittedAt)}`
            : ` · ${fmtDate(last.at, true)} ${personName(last.by)} ${verb}`}
        </p>
        {req.status === 'rejected' && rejection?.comment && (
          <p className='rounded-sm bg-danger-bg px-3 py-1.5 text-sm text-danger-fg'>
            駁回意見：{rejection.comment}
          </p>
        )}
      </div>
      <div className='flex flex-wrap items-start gap-2 lg:justify-end'>
        <ExternalSignoffLink req={req} className='h-8' />
        {mine && (req.status === 'in-review' || req.status === 'approved') && (
          <Button
            size='sm'
            variant='outline'
            onClick={() => setDlg('withdraw')}
          >
            撤回
          </Button>
        )}
        {mine && req.status === 'approved' && (
          <Button size='sm' onClick={() => setDlg('publish')}>
            發布 {req.proposedVersion}
          </Button>
        )}
        {!mine && req.status === 'approved' && (
          <span className='text-xs text-muted-foreground'>等送審人發布</span>
        )}
        {req.status === 'rejected' && !open && (
          <span className='text-xs text-muted-foreground'>已重新送審</span>
        )}
        {req.status === 'rejected' && mine && isCreate && open && (
          <Button size='sm' variant='outline' onClick={() => setDlg('abandon')}>
            放棄這個申請
          </Button>
        )}
        {req.status === 'rejected' && mine && open && profile && (
          <Button size='sm' variant='outline' asChild>
            <Link
              to='/profiles/$profileId/edit'
              params={{ profileId: profile.id }}
            >
              修改後重新送審
            </Link>
          </Button>
        )}
        {req.status === 'rejected' &&
          mine &&
          open &&
          req.kind === 'golden-major' && (
            <Button size='sm' variant='outline' asChild>
              <Link
                to='/goldens/$goldenId/edit'
                params={{ goldenId: req.targetId }}
              >
                修改後重新送審
              </Link>
            </Button>
          )}
      </div>

      <ConfirmDialog
        open={dlg === 'withdraw'}
        onOpenChange={(o) => !o && setDlg(null)}
        title={`撤回「${t.name} ${req.proposedVersion}」的申請？`}
        desc={`簽核系統中的 ${req.externalId} 會取消，${personName(req.approverId)} 不需要再簽核。`}
        confirmText='撤回'
        handleConfirm={() => {
          const r = withdraw(req.id)
          setDlg(null)
          if (r.ok) toast.success(r.message)
          else toast.error(r.message)
        }}
      />
      <ConfirmDialog
        open={dlg === 'abandon'}
        onOpenChange={(o) => !o && setDlg(null)}
        title={`放棄「${t.name}」的建立申請？`}
        desc='申請會結束，不會建立任何東西。若要重新建立，請到 Golden Profiles 按「建立 golden」，參考駁回意見重新填寫。'
        confirmText='放棄'
        handleConfirm={() => {
          const r = abandon(req.id)
          setDlg(null)
          if (r.ok) toast.success(r.message)
          else toast.error(r.message)
        }}
      />
      {!profile && (
        <ConfirmDialog
          open={dlg === 'publish'}
          onOpenChange={(o) => !o && setDlg(null)}
          title={`發布「${t.name}」${req.proposedVersion}？`}
          desc={
            req.kind === 'golden-create'
                ? '發布後所有部門都能從這個 golden 建立 profile。'
                : '發布後部門會看到「golden 有新版」的提示，由各部門決定是否升級。'
          }
          confirmText='發布'
          handleConfirm={() => {
            const r = publish(req.id)
            setDlg(null)
            if (!r.ok) return toast.error(r.message)
            toast.success(r.message)
            if (r.id && req.kind === 'golden-create')
              navigate({ to: '/goldens/$goldenId', params: { goldenId: r.id } })
          }}
        />
      )}
    </li>
  )
}
