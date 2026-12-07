import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { APPROVAL_SYSTEM_URL, personName } from '@/data/people'
import type { AgentProfile, SignoffRequest } from '@/types'
import { ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/stores/app-store'
import {
  type ChangeStage,
  currentVersion,
  fmtDate,
  roleInfo,
  waited,
} from '@/lib/domain'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { StageChip } from '@/components/agp/chips'
import { ConfirmDialog } from '@/components/confirm-dialog'

export function ExternalSignoffLink({
  req,
  className,
}: {
  req: SignoffRequest
  className?: string
}) {
  return (
    <a
      href={`${APPROVAL_SYSTEM_URL}/${req.externalId}`}
      target='_blank'
      rel='noreferrer'
      className={cn(
        'inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline',
        className
      )}
    >
      到簽核系統查看 <span className='font-mono text-xs'>{req.externalId}</span>
      <ExternalLink className='size-3.5' aria-hidden />
      <span className='sr-only'>（開新視窗）</span>
    </a>
  )
}

/** The one-sentence "next stop" for a pending change. */
export function nextStop(stage: ChangeStage, req?: SignoffRequest) {
  if (!req) return stage === 'draft' ? '草稿尚未送審' : ''
  switch (stage) {
    case 'in-review':
      return `等 ${personName(req.approverId)} 簽核 · 已等 ${waited(req.submittedAt)} · 審核期間草稿鎖定`
    case 'approved': {
      const ev = req.events.find((e) => e.type === 'approved')
      return `${personName(req.approverId)} 已於 ${fmtDate(ev?.at ?? req.submittedAt, true)} 核准 · 發布前不會生效`
    }
    case 'rejected':
      return `${personName(req.approverId)} 已駁回 · 草稿已退回，可以修改後重新送審`
    case 'draft':
      return '已撤回，草稿可以再編輯'
    default:
      return ''
  }
}

/** Pending change card with the actions allowed at its stage. */
export function ChangeStatusCard({
  profile,
  stage,
  req,
  canEdit,
}: {
  profile: AgentProfile
  stage: ChangeStage
  req?: SignoffRequest
  canEdit: boolean
}) {
  const withdraw = useApp((s) => s.withdraw)
  const role = useApp((s) => s.role)
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
  if (stage === 'none') return null
  const rejection = req
    ? [...req.events].reverse().find((e) => e.type === 'rejected')
    : undefined
  // require.md: only the submitter withdraws or presses 發布
  const isSubmitter = !!req && req.submittedBy === roleInfo(role).userId

  return (
    <div
      className={cn(
        'rounded-md border bg-card px-4 py-3',
        stage === 'rejected' && 'border-danger-fg/40',
        stage === 'approved' && 'border-info-fg/40',
        stage === 'in-review' && 'border-warning-fg/40'
      )}
    >
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='min-w-0 space-y-1'>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='font-medium'>待處理的變更</span>
            <StageChip stage={stage} version={req?.proposedVersion} />
          </div>
          <p className='text-sm text-muted-foreground'>
            {nextStop(stage, req)}
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-3'>
          {req && <ExternalSignoffLink req={req} />}
          {req &&
            !isSubmitter &&
            (stage === 'in-review' || stage === 'approved') && (
              <span className='text-xs text-muted-foreground'>
                {stage === 'approved'
                  ? `等送審人 ${personName(req.submittedBy)} 發布`
                  : `只有送審人 ${personName(req.submittedBy)} 可以撤回`}
              </span>
            )}
          {isSubmitter && (stage === 'in-review' || stage === 'approved') && (
            <Button
              size='sm'
              variant='outline'
              onClick={() => setConfirmWithdraw(true)}
            >
              撤回申請
            </Button>
          )}
          {canEdit && (stage === 'rejected' || stage === 'draft') && (
            <Button size='sm' variant='outline' asChild>
              <Link
                to='/profiles/$profileId/edit'
                params={{ profileId: profile.id }}
              >
                {stage === 'rejected' ? '修改後重新送審' : '繼續編輯草稿'}
              </Link>
            </Button>
          )}
        </div>
      </div>
      {req && (
        <p className='mt-2 text-sm'>
          <span className='text-muted-foreground'>送審說明：</span>
          {req.note}
        </p>
      )}
      {stage === 'rejected' && rejection?.comment && (
        <div className='mt-2 rounded-sm bg-danger-bg px-3 py-2 text-sm text-danger-fg'>
          <p className='font-medium'>
            駁回意見 · {personName(rejection.by)} ·{' '}
            {fmtDate(rejection.at, true)}
          </p>
          <p className='mt-0.5'>{rejection.comment}</p>
        </div>
      )}

      {req && (
        <ConfirmDialog
          open={confirmWithdraw}
          onOpenChange={setConfirmWithdraw}
          title={`撤回 ${req.proposedVersion} 的簽核申請？`}
          desc={
            <div className='space-y-2'>
              <p>
                {req.status === 'approved'
                  ? `撤回後，已核准的 ${req.proposedVersion} 不會發布，之後修改要重新送審。`
                  : `撤回後，簽核系統中的申請 ${req.externalId} 會取消，${personName(req.approverId)} 不需要再簽核。`}
              </p>
              <p>
                草稿內容會保留，你可以修改後重新送審。
                {currentVersion(profile) ? `已核准的版本與 agent 都不受影響。` : ''}
              </p>
            </div>
          }
          confirmText='撤回申請'
          handleConfirm={() => {
            const r = withdraw(req.id)
            setConfirmWithdraw(false)
            if (r.ok) toast.success(r.message)
            else toast.error(r.message)
          }}
        />
      )}
    </div>
  )
}
