import { useState } from 'react'
import { Check, ExternalLink } from 'lucide-react'
import { APPROVAL_SYSTEM_URL, person } from '@/data/people'
import { cn } from '@/lib/utils'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

/** Ordered steps of a flow. Real sequence, so numbering carries information. */
export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol aria-label='步驟' className='mb-5 flex flex-wrap items-center gap-x-2 gap-y-2'>
      {steps.map((s, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={s} className='flex items-center gap-2' aria-current={active ? 'step' : undefined}>
            {i > 0 && <span aria-hidden className={cn('h-px w-6', done || active ? 'bg-primary' : 'bg-border')} />}
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full border text-xs font-semibold tabular-nums',
                done && 'border-primary bg-primary text-primary-foreground',
                active && 'border-primary text-primary',
                !done && !active && 'text-muted-foreground'
              )}
            >
              {done ? <Check className='size-3.5' aria-label='已完成' /> : i + 1}
            </span>
            <span className={cn('text-sm', active ? 'font-medium' : 'text-muted-foreground')}>{s}</span>
          </li>
        )
      })}
    </ol>
  )
}

/** Final step of every signoff flow: plain note, who approves, what happens next. */
export function SubmitPanel({
  approverId,
  what,
  impact,
  onSubmit,
  onBack,
  submitLabel = '送出簽核申請',
  defaultNote = '',
  afterApprove = '核准後不會自動生效，要由你按「發布」。',
}: {
  approverId: string
  /** e.g. 「品保週報 2.4」 */
  what: string
  impact: React.ReactNode
  onSubmit: (note: string) => void
  onBack: () => void
  submitLabel?: string
  defaultNote?: string
  /** what happens once approved (profile versions take effect at once; goldens need 發布) */
  afterApprove?: string
}) {
  const [note, setNote] = useState(defaultNote)
  const [touched, setTouched] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const approver = person(approverId)
  const invalid = note.trim().length < 6
  return (
    <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]'>
      <div className='space-y-4 rounded-md border bg-card px-4 py-4'>
        <div className='space-y-1.5'>
          <Label htmlFor='submit-note'>送審說明（簽核人會看到）</Label>
          <Textarea
            id='submit-note'
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={touched && invalid}
            placeholder='用一兩句話說明為什麼要改、改了什麼，例如：月底結算量大，token 配額提高到 250 萬。'
          />
          {touched && invalid ? (
            <p className='text-sm text-danger-fg'>請至少寫 6 個字，讓簽核人知道為什麼要改。</p>
          ) : (
            <p className='text-xs text-muted-foreground'>這段文字也會出現在版本時間軸上。</p>
          )}
        </div>
        <div>{impact}</div>
      </div>
      <aside className='space-y-3 self-start rounded-md border bg-card px-4 py-4'>
        <div>
          <p className='text-xs text-muted-foreground'>簽核人</p>
          <p className='font-medium'>
            {approver?.name} <span className='font-normal text-muted-foreground'>· {approver?.title}</span>
          </p>
        </div>
        <ol className='space-y-1.5 text-sm'>
          <li>1. 申請送到公司簽核系統，由 {approver?.name} 審核。</li>
          <li>2. 審核期間草稿會鎖定，只能撤回。</li>
          <li>3. {afterApprove}</li>
        </ol>
        <a href={APPROVAL_SYSTEM_URL} target='_blank' rel='noreferrer' className='inline-flex items-center gap-1 text-sm text-primary hover:underline'>
          簽核系統 <ExternalLink className='size-3.5' aria-hidden />
          <span className='sr-only'>（開新視窗）</span>
        </a>
        <div className='flex flex-wrap gap-2 pt-1'>
          <Button variant='outline' onClick={onBack}>
            上一步
          </Button>
          <Button
            onClick={() => {
              setTouched(true)
              if (!invalid) setConfirm(true)
            }}
          >
            {submitLabel}
          </Button>
        </div>
      </aside>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`送出「${what}」的簽核申請？`}
        desc={
          <div className='space-y-2'>
            <p>
              申請會送到 {approver?.name}（{approver?.title}）。審核期間草稿鎖定，只能撤回。
            </p>
            <p className='rounded-sm bg-subtle px-3 py-2 text-foreground'>{note}</p>
          </div>
        }
        confirmText='送出'
        handleConfirm={() => {
          setConfirm(false)
          onSubmit(note.trim())
        }}
      />
    </div>
  )
}
