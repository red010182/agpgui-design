import { type ReactNode, useEffect, useState } from 'react'
import { CircleAlert, Lock, RotateCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '@/stores/app-store'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

type Props = {
  title?: ReactNode
  actions?: ReactNode
  /** content renders when data is ready */
  children: ReactNode
  /** true when the real data set is empty */
  isEmpty?: boolean
  empty?: { title: string; body: string; action?: ReactNode }
  /** when set, the block shows the no-permission state with this explanation */
  denied?: string
  skeleton?: 'table' | 'list' | 'form'
  rows?: number
  className?: string
  bodyClassName?: string
  bare?: boolean
}

/**
 * Every data region goes through here, so loading / empty / error / denied look the same everywhere.
 * The demo menu can force a state (useApp().dataState) to review each one.
 */
export function DataBlock({
  title,
  actions,
  children,
  isEmpty,
  empty,
  denied,
  skeleton = 'table',
  rows = 5,
  className,
  bodyClassName,
  bare,
}: Props) {
  const forced = useApp((s) => s.dataState)
  const [booting, setBooting] = useState(true)
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setBooting(false), 350)
    return () => clearTimeout(t)
  }, [])

  const retry = () => {
    setRetrying(true)
    setTimeout(() => {
      setRetrying(false)
      useApp.getState().setDataState('normal')
    }, 600)
  }

  let body: ReactNode
  if (denied) {
    body = (
      <div className='flex items-start gap-3 px-4 py-6'>
        <Lock className='mt-0.5 size-4 shrink-0 text-muted-foreground' aria-hidden />
        <div className='space-y-1'>
          <p className='font-medium'>你沒有權限查看這個區塊</p>
          <p className='text-muted-foreground'>{denied}</p>
        </div>
      </div>
    )
  } else if (booting || retrying || forced === 'loading') {
    body = <BlockSkeleton kind={skeleton} rows={rows} />
  } else if (forced === 'error') {
    body = (
      <div role='alert' className='flex items-start gap-3 px-4 py-6'>
        <CircleAlert className='mt-0.5 size-4 shrink-0 text-danger-fg' aria-hidden />
        <div className='space-y-2'>
          <p className='font-medium'>資料載入失敗</p>
          <p className='text-muted-foreground'>無法連線到 agpgui 服務（逾時 10 秒）。資料沒有遺失，請重試；持續失敗請聯絡平台管理員。</p>
          <Button size='sm' variant='outline' onClick={retry}>
            <RotateCw aria-hidden /> 重試
          </Button>
        </div>
      </div>
    )
  } else if (isEmpty || forced === 'empty') {
    body = (
      <div className='px-4 py-8'>
        <p className='font-medium'>{empty?.title ?? '目前沒有資料'}</p>
        <p className='mt-1 max-w-prose text-muted-foreground'>{empty?.body ?? '資料產生後會顯示在這裡。'}</p>
        {empty?.action && <div className='mt-3'>{empty.action}</div>}
      </div>
    )
  } else {
    body = children
  }

  if (bare) return <div className={className}>{body}</div>

  return (
    <section className={cn('rounded-md border bg-card', className)}>
      {(title || actions) && (
        <header className='flex min-h-11 flex-wrap items-center justify-between gap-2 border-b px-4 py-2'>
          {typeof title === 'string' ? <h2 className='text-base font-semibold'>{title}</h2> : title}
          {actions && !denied && <div className='flex items-center gap-2'>{actions}</div>}
        </header>
      )}
      <div className={bodyClassName}>{body}</div>
    </section>
  )
}

function BlockSkeleton({ kind, rows }: { kind: 'table' | 'list' | 'form'; rows: number }) {
  return (
    <div className='space-y-0' aria-busy='true' aria-label='載入中'>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className='flex h-11 items-center gap-4 border-b px-4 last:border-b-0'>
          {kind === 'form' ? (
            <>
              <Skeleton className='h-4 w-32' />
              <Skeleton className='h-4 flex-1' />
              <Skeleton className='h-5 w-20' />
            </>
          ) : (
            <>
              <Skeleton className='h-4 w-40' />
              <Skeleton className='h-4 w-12' />
              <Skeleton className='h-4 flex-1' />
              <Skeleton className='h-5 w-16' />
            </>
          )}
        </div>
      ))}
    </div>
  )
}
