import { cn } from '@/lib/utils'

/**
 * Chatroom distribution across versions. Ordered data → single-hue ramp, oldest light → newest dark.
 * Every segment carries its label (visible when wide enough, always in the accessible text).
 */
export function VersionBar({
  counts,
  current,
  className,
}: {
  counts: { version: string; count: number }[]
  current: string
  className?: string
}) {
  const total = counts.reduce((s, c) => s + c.count, 0)
  const nonzero = counts.map((c, i) => ({ ...c, i })).filter((c) => c.count > 0)
  const n = counts.length
  const rampIdx = (i: number) => Math.max(1, 6 - (n - 1 - i))
  const old = total - (counts.find((c) => c.version === current)?.count ?? 0)
  const summary = counts.filter((c) => c.count > 0).map((c) => `${c.version}：${c.count} 個`).join('、')

  if (total === 0) return <span className='text-muted-foreground'>尚無聊天室</span>

  return (
    <div className={cn('min-w-0 space-y-1', className)}>
      <div className='flex h-5 w-full overflow-hidden rounded-sm' role='img' aria-label={`聊天室版本分佈：${summary}`}>
        {nonzero.map((c) => {
          const idx = rampIdx(c.i)
          const pct = (c.count / total) * 100
          return (
            <div
              key={c.version}
              title={`${c.version}：${c.count} 個聊天室`}
              className={cn(
                'flex items-center justify-center border-e border-card text-[11px] font-medium tabular-nums last:border-e-0',
                idx >= 4 ? 'text-white dark:text-background' : 'text-foreground'
              )}
              style={{ width: `${pct}%`, background: `var(--chart-${idx})` }}
            >
              {pct >= 14 && <span className='truncate px-1'>{c.version}</span>}
            </div>
          )
        })}
      </div>
      <p className='text-xs text-muted-foreground tabular-nums'>
        {old > 0 ? (
          <>
            仍用舊版 <span className='font-medium text-foreground'>{old}</span> / 共 {total}
          </>
        ) : (
          <>全部 {total} 個都在最新版</>
        )}
      </p>
    </div>
  )
}
