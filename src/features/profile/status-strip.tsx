import { Link } from '@tanstack/react-router'
import { ArrowRight, Sparkles } from 'lucide-react'
import type { AgentProfile, GoldenProfile, SignoffRequest } from '@/types'
import { personName } from '@/data/people'
import { type ChangeStage, waited } from '@/lib/domain'
import { StageChip } from '@/components/agp/chips'

/**
 * One quiet line for version / signoff housekeeping, so the page can lead with operations.
 * Details live in the 「版本與簽核」 tab.
 */
export function StatusStrip({
  profile,
  golden,
  stage,
  req,
  behind,
  latest,
  canEdit,
  blockedUpgrade,
}: {
  profile: AgentProfile
  golden: GoldenProfile
  stage: ChangeStage
  req?: SignoffRequest
  behind: number
  latest: number
  canEdit: boolean
  blockedUpgrade: boolean
}) {
  if (stage === 'none' && behind === 0) return null
  const line =
    stage === 'in-review' && req
      ? `等 ${personName(req.approverId)} 簽核 · 已等 ${waited(req.submittedAt)}`
      : stage === 'approved' && req
        ? `已核准，等 ${personName(req.submittedBy)} 發布`
        : stage === 'rejected' && req
          ? `${personName(req.approverId)} 已駁回，請看意見`
          : stage === 'draft'
            ? '草稿尚未送審'
            : ''
  return (
    <div className='mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-md border bg-card px-4 py-2 text-sm'>
      {stage !== 'none' && (
        <span className='flex flex-wrap items-center gap-2'>
          <span className='text-muted-foreground'>設定變更</span>
          <StageChip stage={stage} version={req?.proposedVersion} />
          <span className='text-muted-foreground'>{line}</span>
          <Link
            to='/profiles/$profileId'
            params={{ profileId: profile.id }}
            search={{ tab: 'versions' }}
            className='inline-flex items-center gap-0.5 font-medium text-primary hover:underline'
          >
            {stage === 'approved' && canEdit ? '前往發布' : '查看'}
            <ArrowRight className='size-3.5' aria-hidden />
          </Link>
        </span>
      )}
      {behind > 0 && (
        <span className='flex flex-wrap items-center gap-2'>
          <Sparkles className='size-4 text-info-fg' aria-hidden />
          <span>
            golden {golden.name} 有新版 v{latest}
            <span className='text-muted-foreground'>（不強制升級）</span>
          </span>
          {canEdit &&
            (blockedUpgrade ? (
              <span className='text-xs text-muted-foreground'>變更處理完才能升級</span>
            ) : (
              <Link
                to='/profiles/$profileId/upgrade'
                params={{ profileId: profile.id }}
                className='inline-flex items-center gap-0.5 font-medium text-primary hover:underline'
              >
                查看並升級
                <ArrowRight className='size-3.5' aria-hidden />
              </Link>
            ))}
        </span>
      )}
    </div>
  )
}
