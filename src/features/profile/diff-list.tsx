import { Minus, PenLine, Plus } from 'lucide-react'
import type { DiffItem } from '@/lib/domain'
import { cn } from '@/lib/utils'

const icon = { add: Plus, remove: Minus, change: PenLine }
const word = { add: '新增', remove: '移除', change: '修改' }

/** Plain-language change list. Each line: icon + word + sentence (never colour alone). */
export function DiffList({
  items,
  className,
  limit,
}: {
  items: DiffItem[]
  className?: string
  limit?: number
}) {
  if (items.length === 0)
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        設定內容沒有差異。
      </p>
    )
  const shown = limit ? items.slice(0, limit) : items
  return (
    <ul className={cn('space-y-1 text-sm', className)}>
      {shown.map((d, i) => {
        const I = icon[d.kind]
        return (
          <li key={i} className='flex items-start gap-2'>
            <span
              className={cn(
                'mt-0.5 inline-flex h-5 shrink-0 items-center gap-0.5 rounded-sm px-1 text-[11px] font-medium',
                d.kind === 'add' && 'bg-success-bg text-success-fg',
                d.kind === 'remove' && 'bg-danger-bg text-danger-fg',
                d.kind === 'change' && 'bg-adjusted-bg text-adjusted-fg'
              )}
            >
              <I className='size-3' aria-hidden />
              {word[d.kind]}
            </span>
            <span>{d.text}</span>
          </li>
        )
      })}
      {limit && items.length > limit && (
        <li className='text-xs text-muted-foreground'>
          還有 {items.length - limit} 項變更
        </li>
      )}
    </ul>
  )
}
