import { Fragment, useId, useState } from 'react'
import { toast } from 'sonner'
import type { AgentProfile, GoldenProfile, InheritState, ProfileContent } from '@/types'
import { Check, ChevronDown, ChevronRight, GitCompare, Minus, Upload } from 'lucide-react'
import { mcpInfo } from '@/data/mcp-catalog'
import { useApp } from '@/stores/app-store'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import {
  currentVersion,
  type FieldKey,
  adjustedSince,
  fieldHelp,
  fieldLabel,
  fmtTokens,
  goldenVersion,
  inheritState,
  overrideSentence,
  sizeLabel,
} from '@/lib/domain'
import { cn } from '@/lib/utils'
import { Chip, InheritChip } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'

export function SettingsTab({
  profile,
  golden,
  view,
  draftLabel,
  editable,
  onView,
}: {
  profile: AgentProfile
  golden: GoldenProfile
  /** 'draft' or a published version label; chosen with the picker next to the profile name */
  view: string
  draftLabel: string
  /** may change the content (role allows it and nothing is in review) */
  editable: boolean
  onView: (v: string) => void
}) {
  const showingDraft = view === 'draft' && !!profile.draft
  const ver = showingDraft ? undefined : (profile.versions.find((v) => v.version === view) ?? currentVersion(profile))
  const content: ProfileContent = showingDraft ? profile.draft!.content : ver!.content
  const goldenMajor = showingDraft ? profile.draft!.goldenMajor : ver!.goldenMajor
  const g = goldenVersion(golden, goldenMajor)!
  const label = showingDraft ? draftLabel : ver!.version
  const verIdx = ver ? profile.versions.indexOf(ver) : -1
  const [openMd, setOpenMd] = useState(false)
  const [diff, setDiff] = useState(false)
  const latest = currentVersion(profile)
  const mode: EditMode = !editable
    ? { kind: 'off', why: '你沒有權限，或有版本正在審核，現在不能調整。' }
    : showingDraft
      ? { kind: 'draft' }
      : profile.draft
        ? { kind: 'off', why: '已有草稿。要上傳 skill 或切換 MCP，請從版本選單切到草稿。' }
        : ver === latest
          ? { kind: 'fork' }
          : { kind: 'off', why: '這是較舊的核准版本，只能檢視。新版本一律從最新核准的版本開始。' }

  const counts = (
    [
      'mcpServers',
      'skills',
      'agentsMd',
      'harnessPodSize',
      'sandboxSize',
      'models',
    ] as FieldKey[]
  ).reduce(
    (acc, k) => {
      acc[inheritState(k, content, g.content)]++
      return acc
    },
    { inherit: 0, adjusted: 0, fixed: 4 }
  )

  return (
    <DataBlock
      skeleton='form'
      rows={8}
      title={
        <div className='flex flex-wrap items-center gap-3'>
          <h2 className='text-base font-semibold'>基本信息</h2>
          <span className='text-sm text-muted-foreground tabular-nums'>{label}</span>
        </div>
      }
      actions={
        <div className='flex flex-wrap items-center gap-3'>
          <p className='text-xs text-muted-foreground tabular-nums'>
            已調整 {counts.adjusted} 項 · 沿用 golden {counts.inherit} 項 · 固定{' '}
            {counts.fixed} 項
          </p>
          <Button size='sm' variant={diff ? 'default' : 'outline'} aria-pressed={diff} onClick={() => setDiff((d) => !d)}>
            <GitCompare aria-hidden /> {diff ? '關閉 Diff' : 'Diff'}
          </Button>
        </div>
      }
    >
      {!diff ? (
        <BasicTable
          profile={profile}
          golden={golden}
          content={content}
          goldenContent={g.content}
          mode={mode}
          onDraft={() => onView('draft')}
        />
      ) : (
      <div className='overflow-x-auto'>
        <p className='border-b bg-subtle/60 px-4 py-2 text-xs text-muted-foreground'>
          Diff：和 golden v{goldenMajor} 逐欄比較，標出部門調整過的地方。
        </p>
        <table className='w-full min-w-[960px] text-sm'>
          <thead className='text-left text-xs text-muted-foreground'>
            <tr className='h-9 border-b'>
              <th scope='col' className='w-[20%] px-4 font-medium'>
                欄位
              </th>
              <th scope='col' className='w-[38%] px-4 font-medium'>
                部門設定{' '}
                <span className='font-normal'>
                  （{label}）
                </span>
              </th>
              <th scope='col' className='bg-subtle px-4 font-medium'>
                golden v{goldenMajor} 參考
              </th>
              <th scope='col' className='w-[112px] px-3 font-medium'>
                狀態
              </th>
            </tr>
          </thead>
          <tbody>
            <FixedRow k='name' value={golden.name} golden={golden.name} />
            <FixedRow k='type' value={golden.type} golden={golden.type} />
            <FixedRow k='role' value={golden.role} golden={golden.role} />

            <Row
              k='mcpServers'
              profile={profile}
              golden={golden}
              content={content}
              goldenContent={g.content}
              showingDraft={showingDraft}
              upTo={verIdx}
            >
              {{
                dept: (
                  <ul className='space-y-1'>
                    {g.content.mcpServers.map((s) => {
                      const on = content.mcpServers.includes(s)
                      return (
                        <li
                          key={s}
                          className={cn(
                            'flex items-center gap-2',
                            !on && 'text-muted-foreground'
                          )}
                        >
                          {on ? (
                            <Check
                              className='size-4 text-success-fg'
                              aria-hidden
                            />
                          ) : (
                            <Minus className='size-4' aria-hidden />
                          )}
                          <span className='font-mono text-[13px]'>{s}</span>
                          {!on && <span className='text-xs'>不使用</span>}
                          <span className='sr-only'>{on ? '使用中' : ''}</span>
                        </li>
                      )
                    })}
                  </ul>
                ),
                golden: <MonoList items={g.content.mcpServers} />,
              }}
            </Row>

            <Row
              k='skills'
              profile={profile}
              golden={golden}
              content={content}
              goldenContent={g.content}
              showingDraft={showingDraft}
              upTo={verIdx}
            >
              {{
                dept: (
                  <ul className='flex flex-wrap gap-1.5'>
                    {content.skills.map((s) => {
                      const inherited = g.content.skills.includes(s)
                      return (
                        <li key={s}>
                          <Chip
                            t={inherited ? 'neutral' : 'adjusted'}
                            className='font-normal'
                          >
                            <span className='font-mono'>{s}</span>
                            <span className='text-[11px] opacity-80'>
                              {inherited ? '繼承' : '新增'}
                            </span>
                          </Chip>
                        </li>
                      )
                    })}
                    {g.content.skills
                      .filter((s) => !content.skills.includes(s))
                      .map((s) => (
                        <li key={s}>
                          <Chip t='danger' className='font-normal'>
                            <span className='font-mono line-through'>{s}</span>
                            <span className='text-[11px]'>移除</span>
                          </Chip>
                        </li>
                      ))}
                  </ul>
                ),
                golden: <MonoList items={g.content.skills} />,
              }}
            </Row>

            <Row
              k='agentsMd'
              profile={profile}
              golden={golden}
              content={content}
              goldenContent={g.content}
              showingDraft={showingDraft}
              upTo={verIdx}
            >
              {{
                dept: (
                  <div className='space-y-1.5'>
                    <p className='line-clamp-2 font-mono text-[13px] text-muted-foreground'>
                      {content.agentsMd.split('\n').slice(0, 3).join(' ')}
                    </p>
                    <button
                      onClick={() => setOpenMd((o) => !o)}
                      aria-expanded={openMd}
                      className='inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline'
                    >
                      {openMd ? (
                        <ChevronDown className='size-4' aria-hidden />
                      ) : (
                        <ChevronRight className='size-4' aria-hidden />
                      )}
                      並排比對 golden 與部門版
                    </button>
                  </div>
                ),
                golden: (
                  <p className='line-clamp-2 font-mono text-[13px] text-muted-foreground'>
                    {g.content.agentsMd.split('\n').slice(0, 3).join(' ')}
                  </p>
                ),
              }}
            </Row>
            {openMd && (
              <tr className='border-b'>
                <td colSpan={4} className='px-4 pb-4'>
                  <SideBySide
                    golden={g.content.agentsMd}
                    dept={content.agentsMd}
                    goldenLabel={`golden v${goldenMajor}（參考）`}
                    deptLabel={`部門版（${label}）`}
                  />
                </td>
              </tr>
            )}

            <Row
              k='harnessPodSize'
              profile={profile}
              golden={golden}
              content={content}
              goldenContent={g.content}
              showingDraft={showingDraft}
              upTo={verIdx}
            >
              {{
                dept: sizeLabel(content.harnessPodSize),
                golden: sizeLabel(g.content.harnessPodSize),
              }}
            </Row>
            <Row
              k='sandboxSize'
              profile={profile}
              golden={golden}
              content={content}
              goldenContent={g.content}
              showingDraft={showingDraft}
              upTo={verIdx}
            >
              {{
                dept: sizeLabel(content.sandboxSize),
                golden: sizeLabel(g.content.sandboxSize),
              }}
            </Row>
            <Row
              k='models'
              profile={profile}
              golden={golden}
              content={content}
              goldenContent={g.content}
              showingDraft={showingDraft}
              upTo={verIdx}
            >
              {{
                dept: <ModelList models={content.models} />,
                golden: <ModelList models={g.content.models} />,
              }}
            </Row>
          </tbody>
        </table>
      </div>
      )}
    </DataBlock>
  )
}

/** Who may change the shown content from 基本信息, and how. */
type EditMode =
  | { kind: 'draft' } // viewing the draft: changes save to it
  | { kind: 'fork' } // viewing the latest approved version with no draft: first change creates the draft
  | { kind: 'off'; why: string }

/** Default view: just what the profile is. Two columns: fields on the left, skills + MCP on the right. Golden comparison lives behind the Diff button. */
function BasicTable({
  profile,
  golden,
  content,
  goldenContent,
  mode,
  onDraft,
}: {
  profile: AgentProfile
  golden: GoldenProfile
  content: ProfileContent
  goldenContent: ProfileContent
  mode: EditMode
  onDraft: () => void
}) {
  const saveDraft = useApp((s) => s.saveDraft)
  const [full, setFull] = useState(false)
  const [pending, setPending] = useState<{ title: string; desc: string; content: ProfileContent; ok: string } | null>(null)
  const state = (k: FieldKey) => inheritState(k, content, goldenContent)

  /** apply a change: straight into the draft, or after a confirm that creates the draft */
  const change = (next: ProfileContent, what: string, ok: string) => {
    if (mode.kind === 'off') return
    if (mode.kind === 'draft') {
      const r = saveDraft(profile.id, next)
      return r.ok ? toast.success(ok) : toast.error(r.message)
    }
    setPending({
      title: `建立草稿並${what}？`,
      desc: `已核准的版本不會被修改。會從最新核准的版本 ${currentVersion(profile)?.version} 建立草稿，${what}；之後在草稿上繼續調整，送審核准後才成為新版本。`,
      content: next,
      ok,
    })
  }

  const rows: { k: FieldKey; value: React.ReactNode; fixed?: boolean }[] = [
    { k: 'name', value: golden.name, fixed: true },
    { k: 'type', value: golden.type, fixed: true },
    { k: 'role', value: golden.role, fixed: true },
    {
      k: 'agentsMd',
      value: (
        <div>
          <pre className={cn('overflow-auto rounded-md border bg-subtle/50 px-3 py-2 font-mono text-[13px] leading-5 whitespace-pre-wrap', !full && 'max-h-28')}>
            {content.agentsMd}
          </pre>
          <button onClick={() => setFull((f) => !f)} aria-expanded={full} className='mt-1 text-xs font-medium text-primary hover:underline'>
            {full ? '收起' : '展開全文'}
          </button>
        </div>
      ),
    },
    { k: 'harnessPodSize', value: sizeLabel(content.harnessPodSize) },
    { k: 'sandboxSize', value: sizeLabel(content.sandboxSize) },
    { k: 'models', value: <ModelList models={content.models} /> },
  ]

  return (
    <div className='grid gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]'>
      <table className='w-full self-start text-sm'>
        <thead className='text-left text-xs text-muted-foreground'>
          <tr className='h-9 border-b'>
            <th scope='col' className='w-[168px] pe-4 font-medium'>
              欄位
            </th>
            <th scope='col' className='font-medium'>
              設定
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.k} className='border-b last:border-b-0'>
              <th scope='row' className='py-2.5 pe-4 text-left align-top font-medium'>
                {fieldLabel[row.k]}
              </th>
              <td className='py-2.5 align-top'>
                <div className='flex min-w-0 items-start gap-2'>
                  <span className='shrink-0'>
                    <InheritChip state={row.fixed ? 'fixed' : state(row.k)} />
                  </span>
                  <div className={cn('min-w-0 flex-1', row.fixed && 'text-muted-foreground')}>{row.value}</div>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className='space-y-4'>
        {mode.kind === 'off' ? (
          <p className='rounded-md bg-subtle px-3 py-2 text-xs text-muted-foreground'>{mode.why}</p>
        ) : mode.kind === 'fork' ? (
          <p className='rounded-md bg-subtle px-3 py-2 text-xs text-muted-foreground'>
            這是已核准的版本，不會被修改。在這裡上傳 skill 或切換 MCP 會先建立草稿。
          </p>
        ) : null}
        <SkillsPanel content={content} goldenContent={goldenContent} state={state('skills')} disabled={mode.kind === 'off'} onChange={change} />
        <McpPanel content={content} goldenContent={goldenContent} state={state('mcpServers')} disabled={mode.kind === 'off'} onChange={change} />
      </div>

      <ConfirmDialog
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
        title={pending?.title ?? ''}
        desc={pending?.desc ?? ''}
        confirmText='建立草稿'
        handleConfirm={() => {
          if (!pending) return
          const r = saveDraft(profile.id, pending.content)
          setPending(null)
          if (!r.ok) return toast.error(r.message)
          toast.success(`已建立草稿。${pending.ok}`)
          onDraft()
        }}
      />
    </div>
  )
}

type Change = (next: ProfileContent, what: string, ok: string) => void

function SkillsPanel({
  content,
  goldenContent,
  state,
  disabled,
  onChange,
}: {
  content: ProfileContent
  goldenContent: ProfileContent
  state: InheritState
  disabled: boolean
  onChange: Change
}) {
  const [files, setFiles] = useState<File[] | null>(null)
  const [over, setOver] = useState(false)
  const inputId = useId()
  const removed = goldenContent.skills.filter((s) => !content.skills.includes(s))
  const take = (list: FileList | null) => {
    if (!list?.length || disabled) return
    const all = [...list]
    const bad = all.filter((f) => !f.name.toLowerCase().endsWith('.zip'))
    if (bad.length) toast.error(`只接受 .zip 檔：${bad.map((f) => f.name).join('、')} 沒有加入。`)
    const zips = all.filter((f) => f.name.toLowerCase().endsWith('.zip'))
    if (zips.length) setFiles(zips)
  }
  const names = (files ?? []).map((f) => f.name.replace(/\.zip$/i, ''))
  const fresh = [...new Set(names)].filter((n) => !content.skills.includes(n))
  const dup = names.filter((n) => content.skills.includes(n))

  return (
    <section aria-labelledby='skills-h' className='rounded-lg border'>
      <header className='flex items-center gap-2 border-b px-4 py-2.5'>
        <InheritChip state={state} />
        <h3 id='skills-h' className='text-sm font-semibold'>
          Skills
        </h3>
        <span className='text-xs text-muted-foreground tabular-nums'>{content.skills.length} 個</span>
      </header>
      <div className='space-y-3 p-4'>
        <ul className='flex flex-wrap gap-1.5'>
          {content.skills.map((s) => {
            const inherited = goldenContent.skills.includes(s)
            return (
              <li key={s}>
                <Chip t={inherited ? 'neutral' : 'adjusted'} className='font-normal'>
                  <span className='text-[11px] opacity-80'>{inherited ? '繼承' : '新增'}</span>
                  <span className='font-mono'>{s}</span>
                </Chip>
              </li>
            )
          })}
          {removed.map((s) => (
            <li key={s}>
              <Chip t='danger' className='font-normal'>
                <span className='text-[11px]'>移除</span>
                <span className='font-mono line-through'>{s}</span>
              </Chip>
            </li>
          ))}
        </ul>
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            if (disabled) return
            e.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setOver(false)
            take(e.dataTransfer.files)
          }}
          className={cn(
            'flex flex-col items-center gap-1 rounded-md border border-dashed px-4 py-4 text-center text-sm',
            disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-subtle/60',
            over && 'border-primary bg-primary/5'
          )}
        >
          <Upload className='size-4 text-muted-foreground' aria-hidden />
          <span className='font-medium'>上傳 skill</span>
          <span className='text-xs text-muted-foreground'>拖曳或點選 .zip 檔，可一次多個；檔名就是 skill 名稱。</span>
          <input
            id={inputId}
            type='file'
            accept='.zip,application/zip'
            multiple
            disabled={disabled}
            className='sr-only'
            onChange={(e) => {
              take(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
      </div>
      <ConfirmDialog
        open={!!files}
        onOpenChange={(o) => !o && setFiles(null)}
        disabled={!fresh.length}
        title={`加入 ${fresh.length} 個 skill？`}
        desc={
          <div className='space-y-2 text-foreground'>
            <ul className='space-y-1 text-sm'>
              {(files ?? []).map((f) => {
                const n = f.name.replace(/\.zip$/i, '')
                return (
                  <li key={f.name} className='flex items-center gap-2'>
                    <span className='font-mono'>{f.name}</span>
                    <span className='text-xs text-muted-foreground tabular-nums'>{(f.size / 1024).toFixed(1)} KB</span>
                    {dup.includes(n) && <span className='text-xs text-muted-foreground'>已有同名 skill，略過</span>}
                  </li>
                )
              })}
            </ul>
            <p className='text-xs text-muted-foreground'>Demo：檔案不會真的上傳，只把 skill 名稱加進草稿。</p>
          </div>
        }
        confirmText='加入'
        handleConfirm={() => {
          setFiles(null)
          onChange({ ...content, skills: [...content.skills, ...fresh] }, `加入 skill ${fresh.join('、')}`, `已加入 skill：${fresh.join('、')}`)
        }}
      />
    </section>
  )
}

function McpPanel({
  content,
  goldenContent,
  state,
  disabled,
  onChange,
}: {
  content: ProfileContent
  goldenContent: ProfileContent
  state: InheritState
  disabled: boolean
  onChange: Change
}) {
  const ids = [...new Set([...goldenContent.mcpServers, ...content.mcpServers])]
  const total = content.mcpServers.reduce((n, id) => n + mcpInfo(id).tokens, 0)
  return (
    <section aria-labelledby='mcp-h' className='rounded-lg border'>
      <header className='flex flex-wrap items-center gap-2 border-b px-4 py-2.5'>
        <InheritChip state={state} />
        <h3 id='mcp-h' className='text-sm font-semibold'>
          MCP servers
        </h3>
        <span className='text-xs text-muted-foreground tabular-nums'>
          訂閱 {content.mcpServers.length} / {ids.length}
        </span>
        <span className='ms-auto text-xs text-muted-foreground tabular-nums'>每次對話約 {fmtTokens(total)} token</span>
      </header>
      <ul className='divide-y'>
        {ids.map((id) => {
          const info = mcpInfo(id)
          const on = content.mcpServers.includes(id)
          const sid = `mcp-${id}`
          return (
            <li key={id} className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3', !on && 'bg-subtle/40')}>
              <div className='min-w-0'>
                <div className='flex flex-wrap items-baseline gap-x-2'>
                  <label htmlFor={sid} className={cn('font-medium', !on && 'text-muted-foreground')}>
                    {info.title}
                  </label>
                  <span className='font-mono text-xs text-muted-foreground'>{id}</span>
                </div>
                <p className='text-sm text-muted-foreground'>{info.description}</p>
              </div>
              <div className='flex items-center gap-3'>
                <span className={cn('text-xs tabular-nums', on ? 'text-foreground' : 'text-muted-foreground')}>~{fmtTokens(info.tokens)} token</span>
                <Switch
                  id={sid}
                  checked={on}
                  disabled={disabled}
                  aria-describedby={`${sid}-st`}
                  onCheckedChange={(v) =>
                    onChange(
                      { ...content, mcpServers: v ? ids.filter((x) => x === id || content.mcpServers.includes(x)) : content.mcpServers.filter((x) => x !== id) },
                      `${v ? '訂閱' : '取消訂閱'} MCP「${info.title}」`,
                      `已${v ? '訂閱' : '取消訂閱'} MCP「${info.title}」`
                    )
                  }
                />
                <span id={`${sid}-st`} className='sr-only'>
                  {on ? '已訂閱' : '未訂閱'}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function FixedRow({
  k,
  value,
  golden,
  note,
}: {
  k: FieldKey
  value: React.ReactNode
  golden: React.ReactNode
  note?: string
}) {
  return (
    <tr className='border-b'>
      <th scope='row' className='px-4 py-2.5 text-left align-top font-normal'>
        <span className='font-medium'>{fieldLabel[k]}</span>
        <p className='text-xs text-muted-foreground'>{fieldHelp[k]}</p>
      </th>
      <td className='px-4 py-2.5 align-top text-muted-foreground'>{value}</td>
      <td className='bg-subtle/60 px-4 py-2.5 align-top text-muted-foreground'>
        {golden}
      </td>
      <td className='px-3 py-2.5 align-top'>
        <InheritChip state='fixed' />
        {note && <p className='mt-1 text-xs text-muted-foreground'>{note}</p>}
      </td>
    </tr>
  )
}

function Row({
  k,
  profile,
  golden,
  content,
  goldenContent,
  showingDraft,
  upTo,
  children,
}: {
  k: FieldKey
  profile: AgentProfile
  golden: GoldenProfile
  content: ProfileContent
  goldenContent: ProfileContent
  showingDraft: boolean
  /** index of the version being viewed (for 「於 x.y 調整」) */
  upTo: number
  children: { dept: React.ReactNode; golden: React.ReactNode }
}) {
  const state = inheritState(k, content, goldenContent)
  const since =
    state === 'adjusted' && !showingDraft
      ? adjustedSince(k, profile, golden, upTo)
      : undefined
  return (
    <tr className='border-b'>
      <th scope='row' className='px-4 py-2.5 text-left align-top font-normal'>
        <span className='font-medium'>{fieldLabel[k]}</span>
        <p className='text-xs text-muted-foreground'>{fieldHelp[k]}</p>
      </th>
      <td
        className={cn(
          'px-4 py-2.5 align-top',
          state === 'adjusted' && 'bg-adjusted-bg/35'
        )}
      >
        {children.dept}
        {state === 'adjusted' && (
          <p className='mt-1.5 text-xs font-medium text-adjusted-fg'>
            {overrideSentence(k, content, goldenContent)}
          </p>
        )}
      </td>
      <td className='bg-subtle/60 px-4 py-2.5 align-top text-muted-foreground'>
        {children.golden}
      </td>
      <td className='px-3 py-2.5 align-top'>
        <InheritChip state={state} />
        {since && (
          <p className='mt-1 text-xs text-muted-foreground tabular-nums'>
            於 {since} 調整
          </p>
        )}
        {state === 'adjusted' && showingDraft && (
          <p className='mt-1 text-xs text-muted-foreground'>草稿中的設定</p>
        )}
      </td>
    </tr>
  )
}

function MonoList({ items }: { items: string[] }) {
  return (
    <ul className='space-y-1'>
      {items.map((s) => (
        <li key={s} className='font-mono text-[13px]'>
          {s}
        </li>
      ))}
    </ul>
  )
}

function ModelList({ models }: { models: ProfileContent['models'] }) {
  return (
    <ul className='space-y-1'>
      {models.map((m) => (
        <li key={m.model} className='flex flex-wrap items-baseline gap-x-2'>
          <span className='font-mono text-[13px]'>{m.model}</span>
          <span className='tabular-nums'>
            每月 {fmtTokens(m.monthlyQuota)} token
          </span>
        </li>
      ))}
    </ul>
  )
}

/** agents.md side by side: golden (reference) | department. Lines unique to a side are marked with text, not colour only. */
export function SideBySide({
  golden,
  dept,
  goldenLabel,
  deptLabel,
}: {
  golden: string
  dept: string
  goldenLabel: string
  deptLabel: string
}) {
  const gl = golden.split('\n')
  const dl = dept.split('\n')
  return (
    <div className='grid gap-3 lg:grid-cols-2'>
      {[
        {
          label: goldenLabel,
          lines: gl,
          other: dl,
          mark: '僅 golden' as const,
        },
        { label: deptLabel, lines: dl, other: gl, mark: '僅部門版' as const },
      ].map((side) => (
        <figure key={side.label} className='overflow-hidden rounded-md border'>
          <figcaption className='flex items-center justify-between border-b bg-subtle px-3 py-1.5 text-xs font-medium'>
            {side.label}
            <span className='font-normal text-muted-foreground tabular-nums'>
              {side.lines.length} 行
            </span>
          </figcaption>
          <pre className='max-h-80 overflow-auto bg-card py-2 font-mono text-[13px] leading-5'>
            {side.lines.map((l, i) => {
              const unique = l.trim() !== '' && !side.other.includes(l)
              return (
                <Fragment key={i}>
                  <span
                    className={cn(
                      'grid grid-cols-[2.5rem_1fr_auto] gap-2 px-2',
                      unique &&
                        (side.mark === '僅部門版'
                          ? 'bg-adjusted-bg text-adjusted-fg'
                          : 'bg-subtle text-muted-foreground')
                    )}
                  >
                    <span className='text-right text-muted-foreground select-none'>
                      {i + 1}
                    </span>
                    <span className='whitespace-pre-wrap'>{l || ' '}</span>
                    <span className='text-[11px] select-none'>
                      {unique ? side.mark : ''}
                    </span>
                  </span>
                </Fragment>
              )
            })}
          </pre>
        </figure>
      ))}
    </div>
  )
}
