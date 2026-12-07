import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { PLATFORM_ADMIN_MANAGER_ID, deptOf } from '@/data/people'
import type { ProfileContent } from '@/types'
import { Lock, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/stores/app-store'
import {
  canEditGolden,
  currentVersion,
  diffContent,
  fmtDate,
  goldenStage,
  latestMajor,
} from '@/lib/domain'
import { Button } from '@/components/ui/button'
import {
  type ContentErrors,
  ContentEditor,
  validateContent,
} from '@/components/agp/content-editor'
import { DataBlock } from '@/components/agp/data-block'
import { Steps, SubmitPanel } from '@/components/agp/flow'
import { Page } from '@/components/agp/page'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DiffList } from '@/features/profile/diff-list'

export function GoldenEdit({ goldenId }: { goldenId: string }) {
  const golden = useApp((s) => s.goldens.find((g) => g.id === goldenId))
  const profiles = useApp((s) => s.profiles)
  const requests = useApp((s) => s.requests)
  const role = useApp((s) => s.role)
  const saveGoldenDraft = useApp((s) => s.saveGoldenDraft)
  const discardGoldenDraft = useApp((s) => s.discardGoldenDraft)
  const submitGolden = useApp((s) => s.submitGolden)
  const navigate = useNavigate()
  const [content, setContent] = useState<ProfileContent | null>(() =>
    golden
      ? structuredClone(
          golden.draft?.content ??
            golden.versions[golden.versions.length - 1].content
        )
      : null
  )
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<ContentErrors>({})
  const [dirty, setDirty] = useState(false)
  const [discard, setDiscard] = useState(false)

  if (!golden || !content) {
    return (
      <Page
        title='找不到這個 golden'
        crumbs={[{ label: 'Golden Profiles', to: '/goldens' }]}
      >
        <p className='text-muted-foreground'>請從 Golden Profiles 重新選擇。</p>
      </Page>
    )
  }
  const latest = latestMajor(golden)
  const lv = golden.versions[golden.versions.length - 1]
  const next = `v${latest + 1}`
  const crumbs = [
    { label: 'Golden Profiles', to: '/goldens' },
    { label: golden.name, to: `/goldens/${golden.id}` },
    { label: `準備 ${next}` },
  ]
  const { stage, request } = goldenStage(golden, requests)
  const blocked = !canEditGolden(role)
    ? '只有平台管理員可以修改 golden。請切換角色為「平台管理員」。'
    : stage === 'in-review' || stage === 'approved'
      ? `${next} 正在審核或待發布，草稿已鎖定。需要修改請先撤回。`
      : null
  if (blocked) {
    return (
      <Page
        title={`準備 golden ${golden.name} ${next}`}
        crumbs={crumbs}
        readOnly={
          !canEditGolden(role) ? 'golden 由平台管理員維護。' : undefined
        }
      >
        <div className='flex items-start gap-3 rounded-md border bg-card px-4 py-5'>
          <Lock
            className='mt-0.5 size-4 shrink-0 text-muted-foreground'
            aria-hidden
          />
          <div className='space-y-2'>
            <p>{blocked}</p>
            <Link
              to='/goldens/$goldenId'
              params={{ goldenId: golden.id }}
              className='text-sm font-medium text-primary underline'
            >
              回到 {golden.name}
            </Link>
          </div>
        </div>
      </Page>
    )
  }

  const changes = diffContent(lv.content, content)
  const forks = profiles.filter((p) => p.goldenId === golden.id)
  const removedMcp = lv.content.mcpServers.filter(
    (s) => !content.mcpServers.includes(s)
  )
  const affected = forks.filter((p) =>
    (currentVersion(p)?.content ?? p.draft?.content)?.mcpServers.some((s) => removedMcp.includes(s))
  )
  const rejection =
    stage === 'rejected' && request
      ? [...request.events].reverse().find((e) => e.type === 'rejected')
      : undefined

  const update = (c: ProfileContent) => {
    setContent(c)
    setDirty(true)
    if (Object.keys(errors).length) setErrors(validateContent(c, 'golden'))
  }
  const save = (silent = false) => {
    const r = saveGoldenDraft(golden.id, content)
    if (r.ok) {
      setDirty(false)
      if (!silent) toast.success(r.message)
    } else toast.error(r.message)
    return r.ok
  }

  return (
    <Page
      title={`準備 golden ${golden.name} ${next}`}
      crumbs={crumbs}
      meta={
        <>
          <span>以 v{latest} 為基礎。名稱、類型、角色不能在新版中修改。</span>
          {golden.draft && (
            <span>· 草稿最後儲存 {fmtDate(golden.draft.updatedAt, true)}</span>
          )}
          {dirty && <span className='text-warning-fg'>· 有未儲存的變更</span>}
        </>
      }
    >
      <Steps steps={['編輯', '預覽對部門的影響', '送簽核']} current={step} />
      <DataBlock bare skeleton='form' rows={6}>
        {rejection && step === 0 && (
          <div className='mb-4 rounded-md border border-danger-fg/40 bg-danger-bg px-4 py-3 text-sm text-danger-fg'>
            <p className='font-medium'>
              上次送審被駁回（{fmtDate(rejection.at, true)}）
            </p>
            <p className='mt-0.5'>{rejection.comment}</p>
          </div>
        )}

        {step === 0 && (
          <>
            <ContentEditor
              value={content}
              onChange={update}
              golden={lv.content}
              goldenLabel={`v${latest}（目前）`}
              mode='golden'
              errors={errors}
            />
            <div className='sticky bottom-0 mt-4 flex flex-wrap items-center justify-between gap-2 border-t bg-background/95 py-3 backdrop-blur-sm'>
              <div>
                {golden.draft && (
                  <Button
                    variant='ghost'
                    className='text-danger-fg hover:text-danger-fg'
                    onClick={() => setDiscard(true)}
                  >
                    捨棄草稿
                  </Button>
                )}
              </div>
              <div className='flex gap-2'>
                <Button variant='outline' asChild>
                  <Link
                    to='/goldens/$goldenId'
                    params={{ goldenId: golden.id }}
                  >
                    取消
                  </Link>
                </Button>
                <Button variant='outline' onClick={() => save()}>
                  儲存草稿
                </Button>
                <Button
                  onClick={() => {
                    const e = validateContent(content, 'golden')
                    setErrors(e)
                    if (Object.keys(e).length)
                      return toast.error('有欄位需要修正，請看標示紅字的地方。')
                    if (save(true)) setStep(1)
                  }}
                >
                  下一步：預覽影響
                </Button>
              </div>
            </div>
          </>
        )}

        {step === 1 && (
          <div className='space-y-4'>
            <section className='rounded-md border bg-card px-4 py-4'>
              <h2 className='mb-2 text-base font-semibold'>
                和 v{latest} 相比，改了 {changes.length} 項
              </h2>
              <DiffList items={changes} />
            </section>
            <section className='rounded-md border bg-card px-4 py-4'>
              <h2 className='mb-2 text-base font-semibold'>
                對 {forks.length} 個部門 profile 的影響
              </h2>
              <ul className='list-disc space-y-1 ps-5 text-sm'>
                <li>
                  發布後，部門 profile 不會自動改變，只會看到「golden 有新版{' '}
                  {next}」的提示，由部門自己決定是否升級。
                </li>
                <li>新建立的部門 profile 會從 {next} 開始。</li>
              </ul>
              {affected.length > 0 && (
                <div className='mt-3 rounded-sm bg-warning-bg px-3 py-2 text-sm text-warning-fg'>
                  <p className='flex items-center gap-2 font-medium'>
                    <TriangleAlert className='size-4' aria-hidden /> 移除{' '}
                    {removedMcp.join('、')} 後，以下部門升級時會失去這些 MCP
                    server：
                  </p>
                  <ul className='mt-1 list-disc ps-5'>
                    {affected.map((p) => (
                      <li key={p.id}>
                        {deptOf(p.dept).name} · {p.label}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
            <div className='flex justify-end gap-2'>
              <Button variant='outline' onClick={() => setStep(0)}>
                回去修改
              </Button>
              <Button
                disabled={changes.length === 0}
                onClick={() => setStep(2)}
              >
                {changes.length === 0 ? '沒有變更，無法送審' : '下一步：送簽核'}
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <SubmitPanel
            approverId={PLATFORM_ADMIN_MANAGER_ID}
            what={`golden ${golden.name} ${next}`}
            defaultNote={stage === 'rejected' ? (request?.note ?? '') : ''}
            onBack={() => setStep(1)}
            impact={
              <div>
                <p className='mb-1 text-sm font-medium'>這次的變更</p>
                <DiffList items={changes} />
              </div>
            }
            onSubmit={(note) => {
              const r = submitGolden(golden.id, note)
              if (r.ok) {
                toast.success(r.message)
                navigate({
                  to: '/goldens/$goldenId',
                  params: { goldenId: golden.id },
                })
              } else toast.error(r.message)
            }}
          />
        )}

        <ConfirmDialog
          open={discard}
          onOpenChange={setDiscard}
          destructive
          title={`捨棄 ${next} 的草稿？`}
          desc={`草稿內容會刪除，不影響已發布的 v${latest}。`}
          confirmText='捨棄草稿'
          handleConfirm={() => {
            const r = discardGoldenDraft(golden.id)
            setDiscard(false)
            if (r.ok) {
              toast.success(r.message)
              navigate({
                to: '/goldens/$goldenId',
                params: { goldenId: golden.id },
              })
            } else toast.error(r.message)
          }}
        />
      </DataBlock>
    </Page>
  )
}
