import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { deptOf, personName } from '@/data/people'
import type { GoldenProfile, ProfileContent, SignoffRequest } from '@/types'
import { GitFork, Network } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/stores/app-store'
import {
  type ChangeStage,
  canEditGolden,
  currentVersion,
  diffContent,
  fmtDate,
  fmtTokens,
  goldenStage,
  latestMajor,
  roleInfo,
  sizeLabel,
  waited, baseMajor } from '@/lib/domain'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { StageChip, VersionTag } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { Page } from '@/components/agp/page'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ExternalSignoffLink } from '@/features/profile/change-status'
import { DiffList } from '@/features/profile/diff-list'
import { SignoffTrail } from '@/features/profile/versions-tab'

export function GoldenDetail({ goldenId }: { goldenId: string }) {
  const golden = useApp((s) => s.goldens.find((g) => g.id === goldenId))
  const profiles = useApp((s) => s.profiles)
  const requests = useApp((s) => s.requests)
  const role = useApp((s) => s.role)
  const [showMd, setShowMd] = useState(false)

  if (!golden) {
    return (
      <Page
        title='找不到這個 golden'
        crumbs={[{ label: 'Golden Profiles', to: '/goldens' }]}
      >
        <p className='text-muted-foreground'>
          它可能還在建立中（尚未發布），或網址有誤。
        </p>
      </Page>
    )
  }
  const admin = canEditGolden(role)
  const latest = latestMajor(golden)
  const lv = golden.versions[golden.versions.length - 1]
  const { stage, request } = goldenStage(golden, requests)
  const forks = profiles.filter((p) => p.goldenId === golden.id)
  const info = roleInfo(role)
  const canFork = admin || !!info.dept
  const locked = stage === 'in-review' || stage === 'approved'

  return (
    <Page
      crumbs={[
        { label: 'Golden Profiles', to: '/goldens' },
        { label: golden.name },
      ]}
      title={
        <span className='flex flex-wrap items-center gap-2'>
          golden {golden.name} <VersionTag v={`v${latest}`} current />
        </span>
      }
      meta={
        <>
          <span>{golden.description}</span>
          <span aria-hidden>·</span>
          <span className='font-mono text-xs'>
            {golden.type} · {golden.role}
          </span>
          <span aria-hidden>·</span>
          <span>由平台管理員維護</span>
        </>
      }
      actions={
        <>
          <Button size='sm' variant='outline' asChild>
            <Link to='/goldens'>
              <Network aria-hidden /> 看所有部門的 profile
            </Link>
          </Button>
          {canFork && (
            <Button size='sm' variant='outline' asChild>
              <Link
                to='/goldens/$goldenId/fork'
                params={{ goldenId: golden.id }}
              >
                <GitFork aria-hidden /> 用這個 golden 建立 profile
              </Link>
            </Button>
          )}
          {admin &&
            (locked ? (
              <Button size='sm' disabled>
                v{latest + 1} {stage === 'in-review' ? '審核中' : '待發布'}
              </Button>
            ) : (
              <Button size='sm' asChild>
                <Link
                  to='/goldens/$goldenId/edit'
                  params={{ goldenId: golden.id }}
                >
                  {golden.draft
                    ? `繼續編輯 v${latest + 1} 草稿`
                    : `準備 v${latest + 1}`}
                </Link>
              </Button>
            ))}
        </>
      }
    >
      <div className='space-y-4'>
        {stage !== 'none' && (
          <GoldenChangeCard
            golden={golden}
            stage={stage}
            req={request}
            admin={admin}
          />
        )}

        <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]'>
          <DataBlock title={`v${latest} 的設定`} skeleton='form' rows={6}>
            <dl className='divide-y'>
              <Item k='Agent 名稱 / 類型 / 角色' note='部門不能修改'>
                {golden.name} ·{' '}
                <span className='font-mono text-[13px]'>
                  {golden.type} · {golden.role}
                </span>
              </Item>
              <Item k='MCP servers' note='部門只能從這裡挑'>
                <Mono items={lv.content.mcpServers} />
              </Item>
              <Item k='Skills' note='部門可以增刪'>
                <Mono items={lv.content.skills} />
              </Item>
              <Item k='agents.md' note='部門可以整份改寫'>
                <button
                  className='text-sm font-medium text-primary underline'
                  onClick={() => setShowMd((s) => !s)}
                >
                  {showMd
                    ? '收起'
                    : `展開（${lv.content.agentsMd.split('\n').length} 行）`}
                </button>
                {showMd && (
                  <pre className='mt-2 max-h-80 overflow-auto rounded-md bg-subtle/60 px-3 py-2 font-mono text-[13px] leading-5 whitespace-pre-wrap'>
                    {lv.content.agentsMd}
                  </pre>
                )}
              </Item>
              <Item k='執行資源 / Python 沙箱'>
                {sizeLabel(lv.content.harnessPodSize)} /{' '}
                {sizeLabel(lv.content.sandboxSize)}
              </Item>
              <Item k='模型與每月配額'>
                <ul>
                  {lv.content.models.map((m) => (
                    <li key={m.model}>
                      <span className='font-mono text-[13px]'>{m.model}</span> ·{' '}
                      {fmtTokens(m.monthlyQuota)} token
                    </li>
                  ))}
                </ul>
              </Item>
            </dl>
          </DataBlock>

          <DataBlock title='版本時間軸' skeleton='list' className='self-start'>
            <ol className='divide-y'>
              {[...golden.versions].reverse().map((v, i, arr) => {
                const prev = arr[i + 1]
                const req = v.requestId
                  ? requests.find((r) => r.id === v.requestId)
                  : undefined
                return (
                  <li key={v.major} className='px-4 py-3'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <VersionTag v={`v${v.major}`} current={i === 0} />
                      <span className='text-sm text-muted-foreground'>
                        {fmtDate(v.publishedAt)} · {personName(v.publishedBy)}{' '}
                        發布
                      </span>
                    </div>
                    <p className='mt-1 text-sm'>{v.summary}</p>
                    {prev && (
                      <DiffList
                        items={diffContent(prev.content, v.content)}
                        className='mt-1'
                        limit={4}
                      />
                    )}
                    {req && <SignoffTrail req={req} />}
                  </li>
                )
              })}
            </ol>
          </DataBlock>
        </div>

        <DataBlock
          title={`從這個 golden 建立的部門 profile（${forks.length}）`}
          isEmpty={forks.length === 0}
          empty={{
            title: '還沒有部門使用這個 golden',
            body: '部門按「用這個 golden 建立 profile」後會出現在這裡（先是草稿，生效後才有 agent）。',
          }}
        >
          <div className='overflow-x-auto'>
            <Table className='min-w-[640px]'>
              <TableHeader>
                <TableRow>
                  <TableHead>名稱</TableHead>
                  <TableHead>部門</TableHead>
                  <TableHead>目前版本</TableHead>
                  <TableHead>基於</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {forks.map((p) => {
                  const cur = currentVersion(p)
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Link
                          to='/profiles/$profileId'
                          params={{ profileId: p.id }}
                          search={{}}
                          className='font-medium hover:underline'
                        >
                          {p.label}
                        </Link>
                      </TableCell>
                      <TableCell>{deptOf(p.dept).name}</TableCell>
                      <TableCell>
                        {cur ? <VersionTag v={cur.version} /> : <span className='text-muted-foreground'>未發布（草稿）</span>}
                      </TableCell>
                      <TableCell
                        className={cn(
                          baseMajor(p) < latest &&
                            'font-medium text-warning-fg'
                        )}
                      >
                        v{baseMajor(p)}
                        {baseMajor(p) < latest && '（不是最新）'}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </DataBlock>
      </div>
    </Page>
  )
}

function Item({
  k,
  note,
  children,
}: {
  k: string
  note?: string
  children: React.ReactNode
}) {
  return (
    <div className='grid gap-1 px-4 py-2.5 sm:grid-cols-[200px_1fr]'>
      <dt>
        <span className='font-medium'>{k}</span>
        {note && <p className='text-xs text-muted-foreground'>{note}</p>}
      </dt>
      <dd className='min-w-0'>{children}</dd>
    </div>
  )
}

function Mono({ items }: { items: string[] }) {
  return <p className='font-mono text-[13px] leading-6'>{items.join('、')}</p>
}

function GoldenChangeCard({
  golden,
  stage,
  req,
  admin,
}: {
  golden: GoldenProfile
  stage: ChangeStage
  req?: SignoffRequest
  admin: boolean
}) {
  const withdraw = useApp((s) => s.withdraw)
  const publish = useApp((s) => s.publish)
  const profiles = useApp((s) => s.profiles)
  const role = useApp((s) => s.role)
  const [dlg, setDlg] = useState<'withdraw' | 'publish' | null>(null)
  const latest = latestMajor(golden)
  const next = req?.proposedVersion ?? `v${latest + 1}`
  const lv = golden.versions[golden.versions.length - 1]
  const content: ProfileContent | undefined =
    req?.content ?? golden.draft?.content
  const changes = content ? diffContent(lv.content, content) : []
  const isSubmitter = !!req && req.submittedBy === roleInfo(role).userId
  const rejection = req
    ? [...req.events].reverse().find((e) => e.type === 'rejected')
    : undefined
  const forks = profiles.filter((p) => p.goldenId === golden.id).length
  const line =
    stage === 'in-review' && req
      ? `等 ${personName(req.approverId)} 簽核 · 已等 ${waited(req.submittedAt)} · 審核期間草稿鎖定`
      : stage === 'approved' && req
        ? `${personName(req.approverId)} 已核准 · 發布前部門看不到新版`
        : stage === 'rejected' && req
          ? `${personName(req.approverId)} 已駁回 · 可以修改後重新送審`
          : '草稿尚未送審，部門看不到'

  return (
    <section
      className={cn(
        'rounded-md border bg-card px-4 py-3',
        stage === 'rejected' && 'border-danger-fg/40',
        stage === 'approved' && 'border-info-fg/40',
        stage === 'in-review' && 'border-warning-fg/40'
      )}
    >
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='space-y-1'>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='font-medium'>golden 新版</span>
            <StageChip stage={stage} version={next} />
          </div>
          <p className='text-sm text-muted-foreground'>{line}</p>
        </div>
        <div className='flex flex-wrap items-center gap-3'>
          {req && stage !== 'draft' && <ExternalSignoffLink req={req} />}
          {admin && isSubmitter && stage === 'in-review' && (
            <Button
              size='sm'
              variant='outline'
              onClick={() => setDlg('withdraw')}
            >
              撤回申請
            </Button>
          )}
          {admin && isSubmitter && stage === 'approved' && (
            <Button size='sm' onClick={() => setDlg('publish')}>
              發布 {next}
            </Button>
          )}
          {req && !isSubmitter && stage === 'approved' && (
            <span className='text-xs text-muted-foreground'>
              等送審人 {personName(req.submittedBy)} 發布
            </span>
          )}
          {admin && (stage === 'draft' || stage === 'rejected') && (
            <Button size='sm' variant='outline' asChild>
              <Link
                to='/goldens/$goldenId/edit'
                params={{ goldenId: golden.id }}
              >
                {stage === 'rejected' ? '修改後重新送審' : '繼續編輯草稿'}
              </Link>
            </Button>
          )}
        </div>
      </div>
      {req && stage !== 'draft' && (
        <p className='mt-2 text-sm'>
          <span className='text-muted-foreground'>送審說明：</span>
          {req.note}
        </p>
      )}
      {changes.length > 0 && (
        <div className='mt-2'>
          <p className='text-sm text-muted-foreground'>和 v{latest} 相比：</p>
          <DiffList items={changes} />
        </div>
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
        <>
          <ConfirmDialog
            open={dlg === 'withdraw'}
            onOpenChange={(o) => !o && setDlg(null)}
            title={`撤回 golden ${next} 的簽核申請？`}
            desc={`簽核系統中的 ${req.externalId} 會取消。草稿保留，可以修改後再送審。`}
            confirmText='撤回申請'
            handleConfirm={() => {
              const r = withdraw(req.id)
              setDlg(null)
              if (r.ok) toast.success(r.message)
              else toast.error(r.message)
            }}
          />
          <ConfirmDialog
            open={dlg === 'publish'}
            onOpenChange={(o) => !o && setDlg(null)}
            title={`發布 golden ${golden.name} ${next}？`}
            desc={
              <ul className='list-disc space-y-1 ps-5 text-foreground'>
                <li>新建立的部門 profile 會從 {next} 開始。</li>
                <li>
                  現有 {forks} 個部門 profile 不會自動改變；它們會看到「golden
                  有新版」的提示，由各部門決定是否升級。
                </li>
                <li>發布後無法撤銷；若有問題，請再準備下一個版本。</li>
              </ul>
            }
            confirmText={`發布 ${next}`}
            handleConfirm={() => {
              const r = publish(req.id)
              setDlg(null)
              if (r.ok) toast.success(r.message)
              else toast.error(r.message)
            }}
          />
        </>
      )}
    </section>
  )
}
