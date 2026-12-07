import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { FlaskConical, Pencil, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import type { Agent, AgentProfile } from '@/types'
import { personName } from '@/data/people'
import { health } from '@/data/usage'
import { ago, changeStage, fmtDate, nextMinor, slotHealth } from '@/lib/domain'
import { cn } from '@/lib/utils'
import { useApp } from '@/stores/app-store'
import { StageChip } from '@/components/agp/chips'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'

const STEPS = [0, 10, 50, 100]

type Pending =
  | { kind: 'traffic'; pct: number }
  | { kind: 'abort' }
  | { kind: 'finish' }

/** Blue-green rollout control: green = 線上 (stable), blue = 新版 (candidate). */
export function RolloutPanel({ agent, profile, canEdit }: { agent: Agent; profile: AgentProfile; canEdit: boolean }) {
  const ro = agent.rollout!
  const chatrooms = useApp((s) => s.chatrooms)
  const requests = useApp((s) => s.requests)
  const setTraffic = useApp((s) => s.setTraffic)
  const setAnomaly = useApp((s) => s.setAnomaly)
  const abortRollout = useApp((s) => s.abortRollout)
  const finishRollout = useApp((s) => s.finishRollout)
  const [pending, setPending] = useState<Pending | null>(null)

  const cand = profile.versions.find((v) => v.version === ro.candidate)
  const base = health(agent)
  const mine = chatrooms.filter((c) => c.agentId === agent.id)
  const nOn = (v: string) => mine.filter((c) => c.version === v).length
  // versions that were in the blue slot during this rollout and still have chatrooms locked to them
  const superseded = (agent.history ?? [])
    .filter((e) => e.kind === 'replace' && e.at >= ro.startedAt && e.from && nOn(e.from) > 0)
    .map((e) => ({ version: e.from!, replacedBy: e.to }))
  const { stage, request } = changeStage(profile, requests)
  const fixOpen = stage === 'in-review' || stage === 'approved'
  const blueH = slotHealth(base, true, ro.anomaly)
  const worse = blueH.errorRate >= 0.03 && blueH.errorRate > base.errorRate * 1.5

  const run = (fn: () => { ok: boolean; message: string }) => {
    const r = fn()
    setPending(null)
    if (r.ok) toast.success(r.message)
    else toast.error(r.message)
  }

  return (
    <section aria-label='藍綠部署' className='rounded-md border border-info-fg/40 bg-card'>
      <header className='flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3'>
        <div className='min-w-0'>
          <h2 className='flex items-center gap-2 text-base font-semibold'>
            藍綠部署進行中
            <span className='text-sm font-normal text-muted-foreground'>
              {ro.stable} → {ro.candidate}
            </span>
          </h2>
          <p className='text-xs text-muted-foreground'>
            {personName(ro.startedBy)} 於 {fmtDate(ro.startedAt, true)} 開始 · agent ID 與 endpoint 不變，只有「新聊天室用哪個版本」會改變
          </p>
        </div>
        <Button
          size='sm'
          variant='ghost'
          className='h-7 gap-1.5 border border-dashed border-demo-fg/60 bg-demo-bg px-2 text-demo-fg hover:bg-demo-fg/15 hover:text-demo-fg'
          onClick={() => run(() => setAnomaly(agent.id, !ro.anomaly))}
        >
          <FlaskConical aria-hidden /> {ro.anomaly ? 'Demo：讓新版恢復正常' : 'Demo：模擬新版出錯'}
        </Button>
      </header>

      <div className='grid gap-3 px-4 py-3 md:grid-cols-2'>
        <Slot
          tone='green'
          label='線上（綠）'
          version={ro.stable}
          traffic={100 - ro.traffic}
          chatrooms={nOn(ro.stable)}
          h={base}
          note='目前生效的版本'
        />
        <Slot
          tone='blue'
          label='新版（藍）'
          version={ro.candidate}
          traffic={ro.traffic}
          chatrooms={nOn(ro.candidate)}
          h={blueH}
          warn={worse}
          note={cand?.summary ?? ''}
        />
      </div>

      {worse && (
        <p className='mx-4 mb-3 flex items-start gap-2 rounded-sm bg-warning-bg px-3 py-2 text-sm text-warning-fg'>
          <TriangleAlert className='mt-0.5 size-4 shrink-0' aria-hidden />
          <span>
            新版 {ro.candidate} 的錯誤率明顯比線上 {ro.stable} 高。建議先把流量歸零，再修正後進版取代 {ro.candidate}；已經在 {ro.candidate} 的 {nOn(ro.candidate)} 個聊天室版本鎖定，會留在 {ro.candidate}。
          </span>
        </p>
      )}

      <div className='flex flex-wrap items-center gap-x-4 gap-y-3 border-t px-4 py-3'>
        <div>
          <p className='mb-1 text-xs text-muted-foreground'>新聊天室導到新版的比例</p>
          <div role='group' aria-label='切換流量' className='inline-flex overflow-hidden rounded-md border'>
            {STEPS.map((pct) => (
              <button
                key={pct}
                type='button'
                disabled={!canEdit || pct === ro.traffic || agent.status !== 'active'}
                aria-pressed={pct === ro.traffic}
                onClick={() => setPending({ kind: 'traffic', pct })}
                className={cn(
                  'h-8 min-w-14 border-e px-3 text-sm tabular-nums last:border-e-0 disabled:cursor-not-allowed',
                  pct === ro.traffic ? 'bg-info-fg font-semibold text-background' : 'hover:bg-muted disabled:opacity-50'
                )}
              >
                {pct}%
              </button>
            ))}
          </div>
          {agent.status !== 'active' && <p className='mt-1 text-xs text-muted-foreground'>agent 不是 Active，不接新聊天室，暫時不能切流量。</p>}
        </div>

        {canEdit && (
          <div className='ms-auto flex flex-wrap items-center gap-2'>
            {fixOpen ? (
              <span className='inline-flex items-center gap-2 text-xs text-muted-foreground'>
                <StageChip stage={stage} version={request?.proposedVersion} />
                核准後可用「切換版本」取代 {ro.candidate}
              </span>
            ) : (
              <Button size='sm' variant='outline' asChild>
                <Link to='/profiles/$profileId/edit' params={{ profileId: profile.id }}>
                  <Pencil aria-hidden /> 修正並進版到 {nextMinor(profile)}
                </Link>
              </Button>
            )}
            <Button size='sm' variant='outline' className='text-danger-fg hover:text-danger-fg' onClick={() => setPending({ kind: 'abort' })}>
              放棄新版
            </Button>
            <Button size='sm' disabled={ro.traffic < 100} onClick={() => setPending({ kind: 'finish' })} title={ro.traffic < 100 ? '新版接到 100% 流量後才能下線舊版' : undefined}>
              下線舊版 {ro.stable}
            </Button>
          </div>
        )}
      </div>

      {superseded.length > 0 && (
        <p className='border-t px-4 py-2 text-xs text-muted-foreground'>
          被取代的版本仍有聊天室：
          {superseded.map((x) => `${x.version}（${nOn(x.version)} 個，已被 ${x.replacedBy} 取代）`).join('、')}。這些聊天室版本鎖定，會用到結束。
        </p>
      )}

      <details className='border-t px-4 py-2 text-sm'>
        <summary className='cursor-pointer text-muted-foreground'>部署紀錄（{ro.events.length}）</summary>
        <ol className='mt-2 space-y-1'>
          {[...ro.events].reverse().map((e, i) => (
            <li key={i} className='flex gap-3'>
              <span className='w-20 shrink-0 text-xs text-muted-foreground tabular-nums'>{ago(e.at)}</span>
              <span>
                {e.text} <span className='text-xs text-muted-foreground'>· {personName(e.by)}</span>
              </span>
            </li>
          ))}
        </ol>
      </details>

      {pending && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setPending(null)}
          destructive={pending.kind === 'abort'}
          title={
            pending.kind === 'traffic'
              ? pending.pct === 0
                ? `把流量歸零，新聊天室全部回到 ${ro.stable}？`
                : `把 ${pending.pct}% 的新聊天室導到 ${ro.candidate}？`
              : pending.kind === 'abort'
                ? `放棄新版 ${ro.candidate}？`
                : `下線舊版 ${ro.stable}，讓 ${ro.candidate} 生效？`
          }
          desc={
            <ul className='list-disc space-y-1 ps-5 text-foreground'>
              {pending.kind === 'traffic' && (
                <>
                  <li>
                    {pending.pct === 0
                      ? `新聊天室全部使用線上 ${ro.stable}；${ro.candidate} 保留在新版（藍），可以繼續測試或修正後進版。`
                      : `新聊天室有 ${pending.pct}% 使用 ${ro.candidate}，其餘使用 ${ro.stable}。`}
                  </li>
                  <li>既有聊天室各自維持原本的版本。</li>
                </>
              )}
              {pending.kind === 'abort' && (
                <>
                  <li>新聊天室全部使用 {ro.stable}，藍綠部署結束。</li>
                  <li>{ro.candidate} 仍是已核准的版本，之後可以再部署。</li>
                  <li>已經在 {ro.candidate} 的 {nOn(ro.candidate)} 個聊天室版本鎖定，會用到結束。</li>
                </>
              )}
              {pending.kind === 'finish' && (
                <>
                  <li>agent 改為執行 {ro.candidate}，新聊天室全部使用 {ro.candidate}。</li>
                  <li>{ro.stable} 不再接新聊天室；既有 {nOn(ro.stable)} 個聊天室繼續用到結束。</li>
                  <li>之後若有問題，可以在這個頁面切回舊版（回滾，不需要簽核）。</li>
                </>
              )}
              <li>立即生效，不需要簽核。</li>
            </ul>
          }
          confirmText={
            pending.kind === 'traffic' ? (pending.pct === 0 ? '流量歸零' : `切到 ${pending.pct}%`) : pending.kind === 'abort' ? '放棄新版' : `下線 ${ro.stable}`
          }
          handleConfirm={() =>
            run(() =>
              pending.kind === 'traffic'
                ? setTraffic(agent.id, pending.pct)
                : pending.kind === 'abort'
                  ? abortRollout(agent.id)
                  : finishRollout(agent.id)
            )
          }
        />
      )}
    </section>
  )
}

function Slot({
  tone,
  label,
  version,
  traffic,
  chatrooms,
  h,
  note,
  warn,
}: {
  tone: 'green' | 'blue'
  label: string
  version: string
  traffic: number
  chatrooms: number
  h: { errorRate: number; p50: number }
  note: string
  warn?: boolean
}) {
  const fg = tone === 'green' ? 'text-success-fg' : 'text-info-fg'
  const bar = tone === 'green' ? 'bg-success-fg' : 'bg-info-fg'
  return (
    <div className={cn('rounded-md border-s-4 bg-subtle/50 px-3 py-2', tone === 'green' ? 'border-s-success-fg' : 'border-s-info-fg')}>
      <div className='flex items-baseline justify-between gap-2'>
        <span className={cn('text-sm font-semibold', fg)}>{label}</span>
        <span className='text-lg font-semibold tabular-nums'>{version}</span>
      </div>
      {note && <p className='truncate text-xs text-muted-foreground' title={note}>{note}</p>}
      <div className='mt-2 h-2 overflow-hidden rounded-full bg-muted' role='img' aria-label={`新聊天室流量 ${traffic}%`}>
        <div className={cn('h-full rounded-full', bar)} style={{ width: `${traffic}%` }} />
      </div>
      <dl className='mt-2 grid grid-cols-4 gap-2 text-sm'>
        <Stat k='流量' v={`${traffic}%`} />
        <Stat k='聊天室' v={`${chatrooms}`} />
        <Stat k='錯誤率' v={`${(h.errorRate * 100).toFixed(1)}%`} warn={warn} />
        <Stat k='回應' v={`${h.p50.toFixed(1)} 秒`} warn={warn} />
      </dl>
    </div>
  )
}

function Stat({ k, v, warn }: { k: string; v: string; warn?: boolean }) {
  return (
    <div>
      <dt className='text-xs text-muted-foreground'>{k}</dt>
      <dd className={cn('font-semibold tabular-nums', warn && 'text-warning-fg')}>{v}</dd>
    </div>
  )
}
