import { type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Eye } from 'lucide-react'
import { cn } from '@/lib/utils'

export type Crumb = { label: string; to?: string; params?: Record<string, string> }

export function Page({
  crumbs,
  title,
  meta,
  actions,
  readOnly,
  children,
  className,
}: {
  crumbs?: Crumb[]
  title: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  /** sentence explaining why this page is read-only */
  readOnly?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('min-h-full', readOnly && 'bg-readonly-bg')}>
      {readOnly && (
        <div
          role='note'
          className='flex items-center gap-2 border-b border-readonly-border bg-readonly-bg px-6 py-2 text-sm text-readonly-fg'
        >
          <Eye className='size-4 shrink-0' aria-hidden />
          <span className='font-medium'>唯讀檢視</span>
          <span>{readOnly}</span>
        </div>
      )}
      <div className={cn('mx-auto w-full max-w-[1600px] px-6 pt-4 pb-10', className)}>
        {crumbs && crumbs.length > 0 && (
          <nav aria-label='位置' className='mb-2'>
            <ol className='flex flex-wrap items-center gap-1 text-xs text-muted-foreground'>
              {crumbs.map((c, i) => (
                <li key={i} className='flex items-center gap-1'>
                  {i > 0 && <ChevronRight className='size-3' aria-hidden />}
                  {c.to ? (
                    <Link to={c.to} params={c.params as never} className='hover:text-foreground hover:underline'>
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current='page' className='text-foreground'>
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className='mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3'>
          <div className='min-w-0 space-y-1.5'>
            <h1 className='text-xl leading-7 font-semibold'>{title}</h1>
            {meta && <div className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>{meta}</div>}
          </div>
          {actions && <div className='flex flex-wrap items-center gap-2'>{actions}</div>}
        </div>
        {children}
      </div>
    </div>
  )
}
