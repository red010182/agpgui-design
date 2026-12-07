import { Lock } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/** Inline no-permission marker. Never let a cell or chip silently disappear. */
export function NoAccess({ label = '無權限查看', reason = '其他部門的執行狀況與聊天室，只有該部門與平台管理員可以查看。' }: { label?: string; reason?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className='inline-flex h-6 items-center gap-1 rounded-sm bg-fixed-bg px-1.5 text-xs text-fixed-fg'>
          <Lock className='size-3.5' aria-hidden /> {label}
        </span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  )
}
