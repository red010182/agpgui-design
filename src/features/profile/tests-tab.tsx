import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { personName } from '@/data/people'
import type { AgentProfile, TestCase } from '@/types'
import {
  CircleCheck,
  CircleX,
  FlaskConical,
  LoaderCircle,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/stores/app-store'
import { ago, currentVersion, devAgent, fmtDate } from '@/lib/domain'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Chip, DevChip } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { CopyEndpoint } from '@/features/agents'
import { ConfirmDialog } from '@/components/confirm-dialog'

export function TestsTab({
  profile,
  canEdit,
}: {
  profile: AgentProfile
  canEdit: boolean
}) {
  const allCases = useApp((s) => s.testCases)
  const allRuns = useApp((s) => s.testRuns)
  const running = useApp((s) => s.runningTests[profile.id])
  const runTests = useApp((s) => s.runTests)
  const deleteTestCase = useApp((s) => s.deleteTestCase)
  const cases = allCases.filter((c) => c.profileId === profile.id)
  const runs = allRuns
    .filter((r) => r.profileId === profile.id)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  const [selectedRun, setSelectedRun] = useState<string | undefined>(undefined)
  const [editing, setEditing] = useState<Partial<TestCase> | null>(null)
  const [deleting, setDeleting] = useState<TestCase | null>(null)
  const cur = currentVersion(profile)
  const run = runs.find((r) => r.id === selectedRun) ?? runs[0]
  const resultOf = (id: string) => run?.results.find((r) => r.caseId === id)

  const start = (draft: boolean) => {
    const r = runTests(
      profile.id,
      draft ? nextLabel(profile) : (cur?.version ?? ''),
      draft
    )
    if (r.ok) {
      toast.success(r.message)
      setSelectedRun(undefined)
    } else toast.error(r.message)
  }

  return (
    <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]'>
      <DataBlock
        title={
          <div>
            <h2 className='text-base font-semibold'>Test cases</h2>
            <p className='text-xs text-muted-foreground'>
              {run ? (
                <>
                  結果來自 {run.version} 的 test run（
                  {fmtDate(run.startedAt, true)}）
                </>
              ) : (
                '還沒有執行過 test run'
              )}
            </p>
          </div>
        }
        actions={
          canEdit && (
            <>
              <Button
                size='sm'
                variant='outline'
                onClick={() => setEditing({ expectations: [''] })}
              >
                <Plus aria-hidden /> 新增 test case
              </Button>
              {cur && (
                <Button
                  size='sm'
                  variant='outline'
                  disabled={!!running}
                  onClick={() => start(false)}
                >
                  <Play aria-hidden /> 用 {cur.version} 執行
                </Button>
              )}
              {profile.draft && (
                <Button
                  size='sm'
                  disabled={!!running}
                  onClick={() => start(true)}
                >
                  <Play aria-hidden /> 用草稿執行（dev agent）
                </Button>
              )}
            </>
          )
        }
        isEmpty={cases.length === 0}
        empty={{
          title: '還沒有 test case',
          body: 'test case 用來在送審前確認 agent 的回覆符合預期。建議先寫 3–5 個最常見的問題。',
          action: canEdit && (
            <Button
              size='sm'
              onClick={() => setEditing({ expectations: [''] })}
            >
              <Plus aria-hidden /> 新增第一個 test case
            </Button>
          ),
        }}
      >
        {running && (
          <p
            role='status'
            className='flex items-center gap-2 border-b bg-info-bg px-4 py-2 text-sm text-info-fg'
          >
            <LoaderCircle
              className='size-4 animate-spin motion-reduce:animate-none'
              aria-hidden
            />{' '}
            正在用 {running} 執行 {cases.length} 個 test case，約需 2 秒…
          </p>
        )}
        <ul className='divide-y'>
          {cases.map((c) => {
            const res = resultOf(c.id)
            return (
              <li
                key={c.id}
                className='grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto]'
              >
                <div className='min-w-0'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <span className='font-medium'>{c.name}</span>
                    {res ? (
                      res.pass ? (
                        <Chip t='success'>
                          <CircleCheck aria-hidden /> 通過
                        </Chip>
                      ) : (
                        <Chip t='danger'>
                          <CircleX aria-hidden /> 未通過
                        </Chip>
                      )
                    ) : (
                      <Chip t='neutral'>這次未執行</Chip>
                    )}
                  </div>
                  <p className='mt-1 text-sm'>
                    <span className='text-muted-foreground'>提問：</span>
                    {c.prompt}
                  </p>
                  <ul className='mt-1 space-y-0.5 text-sm text-muted-foreground'>
                    {c.expectations.map((e, i) => (
                      <li key={i}>· {e}</li>
                    ))}
                  </ul>
                  {res && !res.pass && (
                    <p className='mt-1 text-sm font-medium text-danger-fg'>
                      {res.note}
                    </p>
                  )}
                </div>
                {canEdit && (
                  <div className='flex items-start gap-1'>
                    <Button
                      size='sm'
                      variant='ghost'
                      onClick={() => setEditing(c)}
                      aria-label={`編輯 ${c.name}`}
                    >
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      size='sm'
                      variant='ghost'
                      className='text-muted-foreground'
                      onClick={() => setDeleting(c)}
                      aria-label={`刪除 ${c.name}`}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </DataBlock>

      <DataBlock
        title='Test run 紀錄'
        skeleton='list'
        isEmpty={runs.length === 0}
        empty={{
          title: '還沒有 test run',
          body: '按「執行」後，每次的結果會記錄在這裡。',
        }}
      >
        <ul className='divide-y'>
          {runs.map((r) => {
            const pass = r.results.filter((x) => x.pass).length
            const all = r.results.length
            const ok = pass === all
            return (
              <li key={r.id}>
                <button
                  type='button'
                  onClick={() => setSelectedRun(r.id)}
                  aria-pressed={run?.id === r.id}
                  className={cn(
                    'flex w-full items-start justify-between gap-3 px-4 py-2.5 text-start hover:bg-subtle',
                    run?.id === r.id && 'bg-subtle'
                  )}
                >
                  <span className='min-w-0'>
                    <span className='block font-medium'>{r.version}</span>
                    <span className='block text-xs text-muted-foreground'>
                      {fmtDate(r.startedAt, true)} · {personName(r.startedBy)} ·{' '}
                      {Math.round(r.durationSec / 60) || 1} 分鐘
                    </span>
                  </span>
                  <Chip t={ok ? 'success' : 'danger'}>
                    {ok ? <CircleCheck aria-hidden /> : <CircleX aria-hidden />}
                    {pass}/{all} 通過
                  </Chip>
                </button>
              </li>
            )
          })}
        </ul>
      </DataBlock>

      {editing && (
        <CaseDialog
          profileId={profile.id}
          initial={editing}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title={`刪除 test case「${deleting?.name}」？`}
        desc='過去 test run 的結果會保留，但之後不會再執行這個 case。'
        confirmText='刪除'
        handleConfirm={() => {
          const r = deleteTestCase(deleting!.id)
          setDeleting(null)
          toast.success(r.message)
        }}
      />
    </div>
  )
}

function nextLabel(p: AgentProfile) {
  const c = currentVersion(p)
  if (!c || (p.draft && p.draft.goldenMajor !== c.goldenMajor)) return `${p.draft?.goldenMajor ?? 1}.0`
  return `${c.goldenMajor}.${c.minor + 1}`
}

/** Temporary agent that runs the profile's draft, for trying it out before signoff. */
export function DevAgentPanel({ profile, canEdit }: { profile: AgentProfile; canEdit: boolean }) {
  const agents = useApp((s) => s.agents)
  const start = useApp((s) => s.startDevAgent)
  const stop = useApp((s) => s.stopDevAgent)
  const dev = devAgent(profile, agents)
  const act = (r: { ok: boolean; message: string }) => (r.ok ? toast.success(r.message) : toast.error(r.message))
  return (
    <section className='flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border bg-card px-4 py-3 text-sm'>
      <span className='flex items-center gap-2 font-medium'>
        dev agent <DevChip />
      </span>
      {dev ? (
        <>
          <Link to='/agents/$agentId' params={{ agentId: dev.id }} className='font-mono text-xs hover:underline'>
            {dev.agentId}
          </Link>
          <span className='text-muted-foreground'>
            執行草稿 · {personName(dev.createdBy)} 於 {ago(dev.createdAt)}啟動{dev.expiresAt && ` · ${fmtDate(dev.expiresAt, true)} 自動移除`}
          </span>
          <CopyEndpoint value={dev.endpoint} className='max-w-[320px]' />
          {canEdit && (
            <Button size='sm' variant='outline' className='ms-auto' onClick={() => act(stop(profile.id))}>
              停止並移除
            </Button>
          )}
        </>
      ) : (
        <>
          <span className='text-muted-foreground'>
            {profile.draft ? '用草稿起一個暫時的 agent，可以直接對話或跑 test run，不影響正式 agent。' : '沒有草稿。先按「新增版本」產生草稿，才能起 dev agent。'}
          </span>
          {canEdit && profile.draft && (
            <Button size='sm' variant='outline' className='ms-auto' onClick={() => act(start(profile.id))}>
              <FlaskConical aria-hidden /> 啟動 dev agent
            </Button>
          )}
        </>
      )}
    </section>
  )
}

function CaseDialog({
  profileId,
  initial,
  onClose,
}: {
  profileId: string
  initial: Partial<TestCase>
  onClose: () => void
}) {
  const save = useApp((s) => s.saveTestCase)
  const [name, setName] = useState(initial.name ?? '')
  const [prompt, setPrompt] = useState(initial.prompt ?? '')
  const [exp, setExp] = useState((initial.expectations ?? ['']).join('\n'))
  const [touched, setTouched] = useState(false)
  const expectations = exp
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
  const errs = {
    name: !name.trim() ? '請輸入名稱。' : '',
    prompt: !prompt.trim() ? '請輸入要問 agent 的問題。' : '',
    exp: expectations.length === 0 ? '至少寫一條預期結果。' : '',
  }
  const invalid = Object.values(errs).some(Boolean)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>
            {initial.id ? '編輯 test case' : '新增 test case'}
          </DialogTitle>
          <DialogDescription>
            寫下一個問題，以及好的回覆應該符合哪些條件。
          </DialogDescription>
        </DialogHeader>
        <form
          id='case-form'
          className='space-y-3'
          onSubmit={(e) => {
            e.preventDefault()
            setTouched(true)
            if (invalid) return
            const r = save({
              id: initial.id,
              profileId,
              name: name.trim(),
              prompt: prompt.trim(),
              expectations,
            })
            if (r.ok) {
              toast.success(r.message)
              onClose()
            } else toast.error(r.message)
          }}
        >
          <div className='space-y-1'>
            <Label htmlFor='tc-name'>名稱</Label>
            <Input
              id='tc-name'
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={touched && !!errs.name}
              placeholder='例如：三線不良率'
            />
            {touched && errs.name && (
              <p className='text-sm text-danger-fg'>{errs.name}</p>
            )}
          </div>
          <div className='space-y-1'>
            <Label htmlFor='tc-prompt'>提問</Label>
            <Textarea
              id='tc-prompt'
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              aria-invalid={touched && !!errs.prompt}
            />
            {touched && errs.prompt && (
              <p className='text-sm text-danger-fg'>{errs.prompt}</p>
            )}
          </div>
          <div className='space-y-1'>
            <Label htmlFor='tc-exp'>預期結果（一行一條）</Label>
            <Textarea
              id='tc-exp'
              rows={3}
              value={exp}
              onChange={(e) => setExp(e.target.value)}
              aria-invalid={touched && !!errs.exp}
            />
            {touched && errs.exp && (
              <p className='text-sm text-danger-fg'>{errs.exp}</p>
            )}
          </div>
        </form>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            取消
          </Button>
          <Button type='submit' form='case-form'>
            儲存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
