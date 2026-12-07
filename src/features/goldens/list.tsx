import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronDown, CircleCheck, CornerDownRight, GitFork, Plus, Search, TriangleAlert } from 'lucide-react'
import type { AgentProfile, DeptId, GoldenProfile } from '@/types'
import { departments, deptOf, personName } from '@/data/people'
import {
  behindBy,
  canEditGolden,
  canSeeExecution,
  changeStage,
  currentVersion,
  baseMajor,
  goldenStage,
  latestMajor,
  prodAgent,
  profileLife,
  roleInfo,
  waited,
} from '@/lib/domain'
import { cn } from '@/lib/utils'
import { useApp } from '@/stores/app-store'
import { AgentStatusChip, Chip, ProfileLifeChip, StageChip, VersionTag } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { NoAccess } from '@/components/agp/no-access'
import { Page } from '@/components/agp/page'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type Filters = { dept: 'all' | DeptId; behind: boolean; pending: boolean; q: string }

/**
 * Golden Profiles, merged with the lineage view: every golden is a root and its department profiles hang under it.
 * A seed user sees all goldens and who inherits from them at a glance, then forks the one they like.
 */
export function GoldenList() {
  const goldens = useApp((s) => s.goldens)
  const profiles = useApp((s) => s.profiles)
  const pending = useApp((s) => s.pendingCreates)
  const role = useApp((s) => s.role)
  const admin = canEditGolden(role)
  const [f, setF] = useState<Filters>({ dept: 'all', behind: false, pending: false, q: '' })
  const filtering = f.dept !== 'all' || f.behind || f.pending || !!f.q

  return (
    <Page
      title='Golden Profiles'
      crumbs={[{ label: 'Golden Profiles' }]}
      meta={<span>以 golden 為根，看所有部門從它建立的 profile：版本、是否最新、變更卡在哪裡。挑一個適合的 golden，建立你部門的 profile。</span>}
      actions={
        admin && (
          <Button size='sm' asChild>
            <Link to='/goldens/new'>
              <Plus aria-hidden /> 建立 golden
            </Link>
          </Button>
        )
      }
    >
      <div className='mb-4 flex flex-wrap items-center gap-x-5 gap-y-2'>
        <div className='relative'>
          <Search className='pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' aria-hidden />
          <Input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder='搜尋 golden 或 profile' aria-label='搜尋' className='h-9 w-60 ps-8' />
        </div>
        <div className='flex items-center gap-2'>
          <Label htmlFor='gl-dept' className='text-muted-foreground'>
            部門
          </Label>
          <Select value={f.dept} onValueChange={(v) => setF({ ...f, dept: v as Filters['dept'] })}>
            <SelectTrigger id='gl-dept' size='sm' className='w-[140px]'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>全部部門</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='flex items-center gap-2'>
          <Checkbox id='gl-behind' checked={f.behind} onCheckedChange={(v) => setF({ ...f, behind: v === true })} />
          <Label htmlFor='gl-behind'>只看不是最新的</Label>
        </div>
        <div className='flex items-center gap-2'>
          <Checkbox id='gl-pending' checked={f.pending} onCheckedChange={(v) => setF({ ...f, pending: v === true })} />
          <Label htmlFor='gl-pending'>只看有變更在處理的</Label>
        </div>
        {roleInfo(role).dept && (
          <Button size='sm' variant='ghost' onClick={() => setF({ ...f, dept: roleInfo(role).dept! })}>
            只看我的部門
          </Button>
        )}
        {filtering && (
          <Button size='sm' variant='ghost' onClick={() => setF({ dept: 'all', behind: false, pending: false, q: '' })}>
            清除篩選
          </Button>
        )}
      </div>

      <div className='space-y-4'>
        {goldens.map((g) => (
          <GoldenTree key={g.id} golden={g} profiles={profiles.filter((p) => p.goldenId === g.id)} f={f} />
        ))}
        {pending.map((x) => (
          <section key={x.id} className='rounded-md border border-dashed bg-card px-4 py-3'>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='font-semibold'>{x.name}</span>
              <VersionTag v='v1' />
              <PendingChip requestId={x.requestId} />
              <span className='text-sm text-muted-foreground'>建立中的 golden，核准並發布後部門才能使用。</span>
              <Link to='/requests' className='ms-auto text-sm text-primary hover:underline'>
                在「我的申請」處理
              </Link>
            </div>
          </section>
        ))}
      </div>
      <p className='mt-3 text-xs text-muted-foreground'>「是否最新」只和已發布的 golden 版本比較；審核中的 golden 新版不算。</p>
    </Page>
  )
}

function GoldenTree({ golden, profiles, f }: { golden: GoldenProfile; profiles: AgentProfile[]; f: Filters }) {
  const requests = useApp((s) => s.requests)
  const role = useApp((s) => s.role)
  const [open, setOpen] = useState(true)
  const latest = latestMajor(golden)
  const { stage, request } = goldenStage(golden, requests)
  const info = roleInfo(role)
  const canFork = canEditGolden(role) || !!info.dept
  const depts = new Set(profiles.map((p) => p.dept)).size
  const behind = profiles.filter((p) => behindBy(p, golden) > 0).length
  const goldenHit = !f.q || golden.name.includes(f.q)

  const visible = profiles
    .filter((p) => f.dept === 'all' || p.dept === f.dept)
    .filter((p) => !f.behind || behindBy(p, golden) > 0)
    .filter((p) => !f.pending || changeStage(p, requests).stage !== 'none')
    .filter((p) => goldenHit || p.label.includes(f.q))
    .sort((a, b) => a.dept.localeCompare(b.dept) || a.label.localeCompare(b.label, 'zh-Hant'))
  if (!goldenHit && visible.length === 0) return null

  return (
    <DataBlock
      skeleton='table'
      rows={4}
      title={
        <div className='flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1'>
          <button
            type='button'
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={`${open ? '收合' : '展開'} ${golden.name}`}
            className='rounded-sm p-0.5 text-muted-foreground hover:bg-subtle'
          >
            <ChevronDown className={cn('size-4 transition-transform duration-150', !open && '-rotate-90')} aria-hidden />
          </button>
          <Link to='/goldens/$goldenId' params={{ goldenId: golden.id }} className='text-base font-semibold hover:underline'>
            {golden.name}
          </Link>
          <VersionTag v={`v${latest}`} current />
          <span className='font-mono text-xs text-muted-foreground'>
            {golden.type} · {golden.role}
          </span>
          {stage !== 'none' && <StageChip stage={stage} version={request?.proposedVersion ?? `v${latest + 1}`} />}
          <span className='text-sm text-muted-foreground'>
            {depts} 個部門 · {profiles.length} 個 profile{behind > 0 && ` · ${behind} 個不是最新`}
          </span>
        </div>
      }
      actions={
        <>
          <Button size='sm' variant='ghost' asChild>
            <Link to='/goldens/$goldenId' params={{ goldenId: golden.id }}>
              設定與版本
            </Link>
          </Button>
          {canFork && (
            <Button size='sm' variant='outline' asChild>
              <Link to='/goldens/$goldenId/fork' params={{ goldenId: golden.id }}>
                <GitFork aria-hidden /> 用這個 golden 建立 profile
              </Link>
            </Button>
          )}
        </>
      }
    >
      <p className='border-b px-4 py-2 text-sm text-muted-foreground'>{golden.description}</p>
      {open &&
        (visible.length === 0 ? (
          <p className='px-4 py-4 text-sm text-muted-foreground'>
            {profiles.length === 0 ? '還沒有部門用這個 golden 建立 profile。' : '沒有符合篩選條件的 profile。'}
          </p>
        ) : (
          <div className='overflow-x-auto'>
            <table className='w-full min-w-[980px] text-sm'>
              <thead className='bg-subtle text-left text-xs text-muted-foreground'>
                <tr className='h-9'>
                  <th scope='col' className='w-[22%] px-4 font-medium'>
                    部門 profile
                  </th>
                  <th scope='col' className='w-[14%] px-3 font-medium'>
                    profile 狀態
                  </th>
                  <th scope='col' className='w-[11%] px-3 font-medium'>
                    版本
                  </th>
                  <th scope='col' className='w-[17%] px-3 font-medium'>
                    是否最新
                  </th>
                  <th scope='col' className='w-[22%] px-3 font-medium'>
                    變更卡在哪裡
                  </th>
                  <th scope='col' className='px-4 font-medium'>
                    agent
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <ProfileRow key={p.id} p={p} golden={golden} />
                ))}
              </tbody>
            </table>
          </div>
        ))}
    </DataBlock>
  )
}

function ProfileRow({ p, golden }: { p: AgentProfile; golden: GoldenProfile }) {
  const requests = useApp((s) => s.requests)
  const agents = useApp((s) => s.agents)
  const role = useApp((s) => s.role)
  const cur = currentVersion(p)
  const life = profileLife(p, requests)
  const behind = behindBy(p, golden)
  const { stage, request } = changeStage(p, requests)
  const agent = prodAgent(p, agents)
  const see = canSeeExecution(role, p)
  const mine = roleInfo(role).dept === p.dept
  return (
    <tr className={cn('border-b last:border-b-0 hover:bg-subtle/60', mine && 'bg-adjusted-bg/25')}>
      <td className='px-4 py-2.5'>
        <div className='flex items-start gap-1.5'>
          <CornerDownRight className='ms-1 mt-0.5 size-4 shrink-0 text-muted-foreground/70' aria-hidden />
          <div className='min-w-0'>
            <Link to='/profiles/$profileId' params={{ profileId: p.id }} search={{}} className='font-medium hover:underline'>
              {p.label}
            </Link>
            <p className='text-xs text-muted-foreground'>
              {deptOf(p.dept).name}
              {mine && ' · 我的部門'}
            </p>
          </div>
        </div>
      </td>
      <td className='px-3 py-2.5'>
        <ProfileLifeChip life={life} />
      </td>
      <td className='px-3 py-2.5'>
        {cur ? <VersionTag v={cur.version} /> : <span className='text-muted-foreground'>未發布</span>}
        <p className='mt-0.5 text-xs text-muted-foreground'>基於 v{baseMajor(p)}</p>
      </td>
      <td className='px-3 py-2.5'>
        {behind === 0 ? (
          <span className='inline-flex items-center gap-1 text-success-fg'>
            <CircleCheck className='size-4' aria-hidden /> 已是最新
          </span>
        ) : (
          <div className='space-y-0.5'>
            <Chip t='warning'>
              <TriangleAlert aria-hidden /> 有新版 v{latestMajor(golden)}
            </Chip>
            <p className='text-xs text-muted-foreground'>落後 {behind} 版 · 不強制升級</p>
          </div>
        )}
      </td>
      <td className='px-3 py-2.5'>
        {stage === 'none' ? (
          <span className='text-muted-foreground'>—</span>
        ) : (
          <div className='space-y-0.5'>
            <StageChip stage={stage} version={request?.proposedVersion} />
            <p className='text-xs text-muted-foreground'>
              {stage === 'in-review' && request && `等 ${personName(request.approverId)} 簽核 · 已等 ${waited(request.submittedAt)}`}
              {stage === 'approved' && request && `已核准，等 ${personName(request.submittedBy)} 發布`}
              {stage === 'rejected' && '已退回，附駁回意見'}
              {stage === 'draft' && '草稿編輯中，尚未送審'}
            </p>
          </div>
        )}
      </td>
      <td className='px-4 py-2.5'>
        {!agent ? (
          <span className='text-xs text-muted-foreground'>生效後才會建立</span>
        ) : see ? (
          <Link to='/agents/$agentId' params={{ agentId: agent.id }} className='inline-flex items-center gap-2 whitespace-nowrap hover:underline'>
            <AgentStatusChip status={agent.status} />
            <span className='whitespace-nowrap font-mono text-xs text-muted-foreground'>{agent.agentId}</span>
          </Link>
        ) : (
          <NoAccess />
        )}
      </td>
    </tr>
  )
}

function PendingChip({ requestId }: { requestId: string }) {
  const req = useApp((s) => s.requests.find((r) => r.id === requestId))
  if (!req) return null
  return <StageChip stage={req.status === 'withdrawn' ? 'draft' : req.status} version='v1' />
}
