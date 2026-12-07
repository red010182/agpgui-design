import { useState } from 'react'
import { ChevronsUpDown, FlaskConical, Gavel, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import type { DataState, RoleId } from '@/types'
import { personName, roles } from '@/data/people'
import { waited } from '@/lib/domain'
import { kindLabel, requestTarget } from '@/lib/lookup'
import { useApp } from '@/stores/app-store'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

/**
 * Demo-only controls, living in the sidebar's user block. Violet + dashed outline so they never read as product features.
 * The user block doubles as the identity switcher; 模擬簽核 sits right under it.
 */
export function SidebarDemo({ name, sub }: { name: string; sub: string }) {
  const role = useApp((s) => s.role)
  const setRole = useApp((s) => s.setRole)
  return (
    <div className='space-y-1.5 rounded-md border border-dashed border-demo-fg/60 p-1.5 group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:p-0'>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type='button'
            aria-label={`目前身分：${name}（Demo：切換身分）`}
            className='flex w-full items-center gap-2 rounded-sm bg-sidebar-accent px-2 py-1.5 text-start text-xs hover:bg-sidebar-accent/80 focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none'
          >
            <UserRound className='size-4 shrink-0 text-sidebar-foreground' aria-hidden />
            <span className='min-w-0 flex-1 group-data-[collapsible=icon]:hidden'>
              <span className='block truncate font-medium text-sidebar-foreground'>{name}</span>
              <span className='block truncate text-sidebar-muted'>{sub}</span>
            </span>
            <ChevronsUpDown className='size-3.5 shrink-0 text-sidebar-muted group-data-[collapsible=icon]:hidden' aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent side='right' align='end' className='w-72 p-0'>
          <div className='border-b border-dashed border-demo-fg/50 bg-demo-bg px-3 py-2 text-demo-fg'>
            <p className='text-sm font-semibold'>切換身分（Demo 專用）</p>
            <p className='text-xs'>用來驗證不同角色看到的內容與權限。</p>
          </div>
          <div role='radiogroup' aria-label='Demo 身分' className='p-1.5'>
            {roles.map((r) => (
              <button
                key={r.id}
                type='button'
                role='radio'
                aria-checked={role === r.id}
                onClick={() => {
                  setRole(r.id as RoleId)
                  toast.message(`已切換為「${r.label}」`)
                }}
                className='flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-start text-sm hover:bg-subtle'
              >
                <span className={`flex size-4 items-center justify-center rounded-full border ${role === r.id ? 'border-primary' : ''}`}>
                  {role === r.id && <span className='size-2 rounded-full bg-primary' />}
                </span>
                <span>
                  {r.label}
                  <span className='ms-1 text-muted-foreground'>{personName(r.userId)}</span>
                </span>
              </button>
            ))}
          </div>
          <div className='flex items-center justify-between gap-2 border-t px-3 py-2'>
            <span className='text-xs text-muted-foreground'>資料狀態</span>
            <DataStateMenu />
          </div>
        </PopoverContent>
      </Popover>
      <SimulateSignoff />
    </div>
  )
}

function SimulateSignoff() {
  const requests = useApp((s) => s.requests)
  const decide = useApp((s) => s.decide)
  const pending = requests.filter((r) => r.status === 'in-review')
  const [rejecting, setRejecting] = useState<string | null>(null)
  const [comment, setComment] = useState('')

  const act = (id: string, d: 'approve' | 'reject') => {
    const res = decide(id, d, d === 'reject' ? comment.trim() : '核准（模擬）。')
    if (res.ok) toast.success(res.message)
    else toast.error(res.message)
    setRejecting(null)
    setComment('')
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size='sm' variant='ghost' aria-label='模擬簽核（Demo）' className='h-7 w-full justify-start gap-1.5 bg-demo-bg px-2 text-demo-fg hover:bg-demo-fg/15 hover:text-demo-fg group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0'>
          <Gavel aria-hidden /> <span className='group-data-[collapsible=icon]:hidden'>模擬簽核</span>
          {pending.length > 0 && (
            <span className='ms-auto rounded-sm group-data-[collapsible=icon]:hidden bg-demo-fg px-1 text-[11px] leading-4 text-white tabular-nums dark:text-black'>{pending.length}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent side='right' align='end' className='w-[420px] p-0'>
        <div className='border-b bg-demo-bg px-4 py-2.5 text-demo-fg'>
          <p className='text-sm font-semibold'>模擬簽核（Demo 專用）</p>
          <p className='text-xs'>代替公司簽核系統，把審核中的申請設為核准或駁回。</p>
        </div>
        {pending.length === 0 ? (
          <p className='px-4 py-6 text-sm text-muted-foreground'>目前沒有審核中的申請。到 profile 送出申請後，會出現在這裡。</p>
        ) : (
          <ul className='max-h-[420px] divide-y overflow-auto'>
            {pending.map((r) => {
              const t = requestTarget(r)
              return (
                <li key={r.id} className='space-y-2 px-4 py-3'>
                  <div>
                    <p className='font-medium'>
                      {t.name} <span className='tabular-nums'>{r.proposedVersion}</span>
                    </p>
                    <p className='text-xs text-muted-foreground'>
                      {kindLabel[r.kind]} · {t.dept} · 送審人 {personName(r.submittedBy)} · 簽核人 {personName(r.approverId)} · 已等 {waited(r.submittedAt)}
                    </p>
                  </div>
                  {rejecting === r.id ? (
                    <div className='space-y-2'>
                      <Label htmlFor={`rj-${r.id}`} className='text-xs'>
                        駁回意見（必填，會顯示給送審人）
                      </Label>
                      <Textarea id={`rj-${r.id}`} value={comment} onChange={(e) => setComment(e.target.value)} rows={2} autoFocus />
                      <div className='flex justify-end gap-2'>
                        <Button size='sm' variant='ghost' onClick={() => setRejecting(null)}>
                          取消
                        </Button>
                        <Button size='sm' variant='destructive' disabled={!comment.trim()} onClick={() => act(r.id, 'reject')}>
                          以 {personName(r.approverId)} 身分駁回
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className='flex gap-2'>
                      <Button size='sm' onClick={() => act(r.id, 'approve')}>
                        以 {personName(r.approverId)} 身分核准
                      </Button>
                      <Button size='sm' variant='outline' onClick={() => setRejecting(r.id)}>
                        駁回…
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}

const stateLabels: Record<DataState, string> = {
  normal: '正常資料',
  loading: '載入中',
  empty: '空狀態',
  error: '錯誤',
}

function DataStateMenu() {
  const dataState = useApp((s) => s.dataState)
  const setDataState = useApp((s) => s.setDataState)
  return (
    <Select value={dataState} onValueChange={(v) => setDataState(v as DataState)}>
      <SelectTrigger size='sm' aria-label='Demo：資料狀態' className='h-7 w-[132px] border-demo-fg/30 bg-card text-foreground'>
        <FlaskConical className='size-3.5 text-demo-fg' aria-hidden />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(stateLabels) as DataState[]).map((k) => (
          <SelectItem key={k} value={k}>
            {stateLabels[k]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
