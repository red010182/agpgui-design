import {
  BadgeCheck,
  Ban,
  CircleCheck,
  CirclePause,
  CirclePlay,
  CircleX,
  FilePen,
  FlaskConical,
  Hourglass,
  Link2,
  Lock,
  PenLine,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AgentStatus, InheritState } from '@/types'
import type { ChangeStage } from '@/lib/domain'

const base =
  'inline-flex h-6 shrink-0 items-center gap-1 rounded-sm px-1.5 text-xs font-medium whitespace-nowrap [&>svg]:size-3.5 [&>svg]:shrink-0'

const tone = {
  neutral: 'bg-inherit-bg text-inherit-fg',
  fixed: 'bg-fixed-bg text-fixed-fg',
  adjusted: 'bg-adjusted-bg text-adjusted-fg',
  success: 'bg-success-bg text-success-fg',
  warning: 'bg-warning-bg text-warning-fg',
  danger: 'bg-danger-bg text-danger-fg',
  info: 'bg-info-bg text-info-fg',
} as const

export function Chip({
  t,
  className,
  ...props
}: React.ComponentProps<'span'> & { t: keyof typeof tone }) {
  return <span className={cn(base, tone[t], className)} {...props} />
}

export function InheritChip({ state }: { state: InheritState }) {
  if (state === 'fixed')
    return (
      <Chip t='fixed'>
        <Lock aria-hidden /> 固定
      </Chip>
    )
  if (state === 'adjusted')
    return (
      <Chip t='adjusted'>
        <PenLine aria-hidden /> 已調整
      </Chip>
    )
  return (
    <Chip t='neutral'>
      <Link2 aria-hidden /> 沿用 golden
    </Chip>
  )
}

export function AgentStatusChip({ status }: { status: AgentStatus }) {
  if (status === 'active')
    return (
      <Chip t='success'>
        <CirclePlay aria-hidden /> Active
      </Chip>
    )
  if (status === 'paused')
    return (
      <Chip t='warning'>
        <CirclePause aria-hidden /> Paused
      </Chip>
    )
  return (
    <Chip t='fixed'>
      <Ban aria-hidden /> Disabled
    </Chip>
  )
}

export const agentStatusHelp: Record<AgentStatus, string> = {
  active: '正常運作，會接新的聊天室。',
  paused: '不接新的聊天室；既有聊天室繼續運作。',
  disabled: '全部停止，包含既有聊天室。',
}

export function StageChip({
  stage,
  version,
  className,
}: {
  stage: ChangeStage | 'published' | 'accepted'
  version?: string
  className?: string
}) {
  switch (stage) {
    case 'draft':
      return (
        <Chip t='neutral' className={className}>
          <FilePen aria-hidden /> 草稿{version ? ` ${version}` : ''}
        </Chip>
      )
    case 'in-review':
      return (
        <Chip t='warning' className={className}>
          <Hourglass aria-hidden /> 審核中{version ? ` ${version}` : ''}
        </Chip>
      )
    case 'approved':
      return (
        <Chip t='info' className={className}>
          <BadgeCheck aria-hidden /> 已核准{version ? ` ${version}` : ''}・待發布
        </Chip>
      )
    case 'rejected':
      return (
        <Chip t='danger' className={className}>
          <CircleX aria-hidden /> 已駁回{version ? ` ${version}` : ''}
        </Chip>
      )
    case 'accepted':
      return (
        <Chip t='success' className={className}>
          <CircleCheck aria-hidden /> 已核准{version ? ` ${version}` : ''}
        </Chip>
      )
    case 'published':
      return (
        <Chip t='success' className={className}>
          <CircleCheck aria-hidden /> 已發布{version ? ` ${version}` : ''}
        </Chip>
      )
    default:
      return null
  }
}

/** Version label. Profiles: 2.3 · Golden: v3 */
export function VersionTag({
  v,
  current,
  className,
}: {
  v: string
  current?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-sm border px-1.5 text-xs font-semibold tabular-nums',
        current ? 'border-primary/40 bg-primary/10 text-foreground' : 'border-border bg-card text-foreground',
        className
      )}
    >
      {v}
    </span>
  )
}

/** The profile's own lifecycle (separate from its agent's Active/Paused/Disabled). */
export function ProfileLifeChip({ life, className }: { life: 'draft' | 'in-review' | 'approved' | 'rejected' | 'live'; className?: string }) {
  switch (life) {
    case 'live':
      return (
        <Chip t='success' className={className}>
          <CircleCheck aria-hidden /> 已生效
        </Chip>
      )
    case 'draft':
      return (
        <Chip t='neutral' className={className}>
          <FilePen aria-hidden /> 草稿（未生效）
        </Chip>
      )
    case 'in-review':
      return (
        <Chip t='warning' className={className}>
          <Hourglass aria-hidden /> 審核中（未生效）
        </Chip>
      )
    case 'approved':
      return (
        <Chip t='info' className={className}>
          <BadgeCheck aria-hidden /> 已核准・待發布
        </Chip>
      )
    case 'rejected':
      return (
        <Chip t='danger' className={className}>
          <CircleX aria-hidden /> 已駁回（未生效）
        </Chip>
      )
  }
}

export function DevChip({ className }: { className?: string }) {
  return (
    <Chip t='adjusted' className={className}>
      <FlaskConical aria-hidden /> dev
    </Chip>
  )
}

/** Agent is mid blue-green rollout: candidate version and its share of new chatrooms. */
export function RolloutChip({ rollout }: { rollout?: { candidate: string; traffic: number; anomaly?: boolean } }) {
  if (!rollout) return null
  return (
    <Chip t={rollout.anomaly ? 'warning' : 'info'} className='whitespace-nowrap'>
      藍綠部署 {rollout.candidate} · {rollout.traffic}%
    </Chip>
  )
}
