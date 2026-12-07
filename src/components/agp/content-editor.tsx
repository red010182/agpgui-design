import { useState } from 'react'
import { Plus, RotateCcw, Trash2, X } from 'lucide-react'
import type { ProfileContent, Size } from '@/types'
import { type FieldKey, MODEL_OPTIONS, fieldHelp, fieldLabel, fmtTokens, inheritState, overrideSentence, sizeLabel } from '@/lib/domain'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Chip, InheritChip } from './chips'

export type ContentErrors = Partial<Record<FieldKey, string>>

export function validateContent(c: ProfileContent, mode: 'profile' | 'golden'): ContentErrors {
  const e: ContentErrors = {}
  if (c.mcpServers.length === 0) e.mcpServers = mode === 'golden' ? '至少要提供 1 個 MCP server。' : '至少要選 1 個 MCP server，agent 才能取得資料。'
  if (!c.agentsMd.trim()) e.agentsMd = 'agents.md 不能是空的。'
  if (c.models.length === 0) e.models = '至少要設定 1 個模型。'
  else if (c.models.some((m) => !m.monthlyQuota || m.monthlyQuota < 10_000)) e.models = '每個模型的每月配額至少 1 萬 token。'
  return e
}

/**
 * Editor for the configurable body. In profile mode every field shows its inheritance state live
 * and the golden value beside it; in golden mode the golden itself is being edited.
 */
export function ContentEditor({
  value,
  onChange,
  golden,
  goldenLabel,
  mode,
  errors = {},
}: {
  value: ProfileContent
  onChange: (c: ProfileContent) => void
  /** reference content (profile mode: golden; golden mode: the previous published version) */
  golden?: ProfileContent
  goldenLabel?: string
  mode: 'profile' | 'golden'
  errors?: ContentErrors
}) {
  const set = <K extends keyof ProfileContent>(k: K, v: ProfileContent[K]) => onChange({ ...value, [k]: v })
  const state = (k: FieldKey) => (golden ? inheritState(k, value, golden) : undefined)

  return (
    <div className='divide-y rounded-md border bg-card'>
      {/* MCP servers */}
      <Field k='mcpServers' state={mode === 'profile' ? state('mcpServers') : undefined} error={errors.mcpServers} value={value} golden={golden} mode={mode}>
        {mode === 'profile' && golden ? (
          <fieldset>
            <legend className='sr-only'>選擇要使用的 MCP servers</legend>
            <ul className='grid gap-2 sm:grid-cols-2'>
              {golden.mcpServers.map((s) => {
                const on = value.mcpServers.includes(s)
                return (
                  <li key={s} className='flex items-center gap-2'>
                    <Checkbox
                      id={`mcp-${s}`}
                      checked={on}
                      onCheckedChange={(c) => set('mcpServers', c ? [...value.mcpServers, s] : value.mcpServers.filter((x) => x !== s))}
                    />
                    <Label htmlFor={`mcp-${s}`} className='font-mono text-[13px] font-normal'>
                      {s}
                    </Label>
                  </li>
                )
              })}
            </ul>
            <p className='mt-2 text-xs text-muted-foreground'>只顯示 {goldenLabel ?? 'golden'} 提供的 MCP servers；golden 沒有的不能加入。</p>
          </fieldset>
        ) : (
          <TagEditor items={value.mcpServers} onChange={(v) => set('mcpServers', v)} reference={golden?.mcpServers} placeholder='輸入 MCP server 名稱，例如 sharepoint' />
        )}
      </Field>

      {/* skills */}
      <Field k='skills' state={mode === 'profile' ? state('skills') : undefined} value={value} golden={golden} mode={mode}>
        <TagEditor items={value.skills} onChange={(v) => set('skills', v)} reference={golden?.skills} placeholder='輸入 skill 名稱後按 Enter' showOrigin={mode === 'profile'} />
      </Field>

      {/* agents.md */}
      <Field k='agentsMd' state={mode === 'profile' ? state('agentsMd') : undefined} error={errors.agentsMd} value={value} golden={golden} mode={mode} wide>
        <div className={cn('grid gap-3', golden && 'lg:grid-cols-2')}>
          <div className='space-y-1'>
            <Label htmlFor='agents-md' className='text-xs text-muted-foreground'>
              {mode === 'profile' ? '部門版（可整份改寫）' : '內容'}
            </Label>
            <Textarea
              id='agents-md'
              value={value.agentsMd}
              onChange={(e) => set('agentsMd', e.target.value)}
              rows={14}
              aria-invalid={!!errors.agentsMd}
              className='font-mono text-[13px] leading-5'
            />
          </div>
          {golden && (
            <div className='space-y-1'>
              <div className='flex items-center justify-between'>
                <span className='text-xs text-muted-foreground'>{goldenLabel ?? 'golden'}（參考，唯讀）</span>
                {mode === 'profile' && value.agentsMd !== golden.agentsMd && (
                  <Button type='button' size='sm' variant='ghost' className='h-6 px-2 text-xs' onClick={() => set('agentsMd', golden.agentsMd)}>
                    <RotateCcw aria-hidden /> 改回 golden 內容
                  </Button>
                )}
              </div>
              <pre className='h-[296px] overflow-auto rounded-md border bg-subtle/60 px-3 py-2 font-mono text-[13px] leading-5 whitespace-pre-wrap text-muted-foreground'>
                {golden.agentsMd}
              </pre>
            </div>
          )}
        </div>
      </Field>

      {/* sizes */}
      {(['harnessPodSize', 'sandboxSize'] as const).map((k) => (
        <Field key={k} k={k} state={mode === 'profile' ? state(k) : undefined} value={value} golden={golden} mode={mode}>
          <SizePicker name={fieldLabel[k]} value={value[k]} onChange={(v) => set(k, v)} goldenValue={golden?.[k]} />
        </Field>
      ))}

      {/* models */}
      <Field k='models' state={mode === 'profile' ? state('models') : undefined} error={errors.models} value={value} golden={golden} mode={mode}>
        <ul className='space-y-2'>
          {value.models.map((m, i) => {
            const ref = golden?.models.find((x) => x.model === m.model)
            return (
              <li key={i} className='flex flex-wrap items-center gap-2'>
                <Select
                  value={m.model}
                  onValueChange={(v) => set('models', value.models.map((x, j) => (j === i ? { ...x, model: v } : x)))}
                >
                  <SelectTrigger size='sm' className='w-[200px] font-mono text-[13px]' aria-label={`第 ${i + 1} 個模型`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODEL_OPTIONS.map((o) => (
                      <SelectItem key={o} value={o} disabled={o !== m.model && value.models.some((x) => x.model === o)} className='font-mono text-[13px]'>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Label htmlFor={`quota-${i}`} className='sr-only'>
                  每月 token 配額（萬）
                </Label>
                <div className='flex items-center gap-1.5'>
                  <span className='text-sm text-muted-foreground'>每月</span>
                  <Input
                    id={`quota-${i}`}
                    type='number'
                    min={1}
                    step={10}
                    inputMode='numeric'
                    className='h-8 w-24 text-right tabular-nums'
                    value={Math.round(m.monthlyQuota / 10_000) || ''}
                    onChange={(e) => set('models', value.models.map((x, j) => (j === i ? { ...x, monthlyQuota: Number(e.target.value) * 10_000 } : x)))}
                  />
                  <span className='text-sm text-muted-foreground'>萬 token</span>
                </div>
                {ref && ref.monthlyQuota !== m.monthlyQuota && (
                  <span className='text-xs text-muted-foreground'>golden：{fmtTokens(ref.monthlyQuota)}</span>
                )}
                <Button
                  type='button'
                  size='sm'
                  variant='ghost'
                  className='h-8 px-2 text-muted-foreground'
                  disabled={value.models.length <= 1}
                  onClick={() => set('models', value.models.filter((_, j) => j !== i))}
                  aria-label={`移除 ${m.model}`}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            )
          })}
        </ul>
        {value.models.length < MODEL_OPTIONS.length && (
          <Button
            type='button'
            size='sm'
            variant='outline'
            className='mt-2'
            onClick={() => {
              const next = MODEL_OPTIONS.find((o) => !value.models.some((m) => m.model === o))!
              set('models', [...value.models, { model: next, monthlyQuota: 1_000_000 }])
            }}
          >
            <Plus aria-hidden /> 加入模型
          </Button>
        )}
      </Field>
    </div>
  )
}

function Field({
  k,
  state,
  error,
  children,
  value,
  golden,
  mode,
  wide,
}: {
  k: FieldKey
  state?: ReturnType<typeof inheritState>
  error?: string
  children: React.ReactNode
  value: ProfileContent
  golden?: ProfileContent
  mode: 'profile' | 'golden'
  wide?: boolean
}) {
  return (
    <div className={cn('grid gap-3 px-4 py-4', wide ? 'lg:grid-cols-[200px_1fr]' : 'lg:grid-cols-[200px_1fr_180px]')}>
      <div>
        <p className='font-medium'>{fieldLabel[k]}</p>
        <p className='text-xs text-muted-foreground'>{mode === 'golden' ? goldenHelp[k] : fieldHelp[k]}</p>
        {wide && state && (
          <div className='mt-2'>
            <InheritChip state={state} />
          </div>
        )}
      </div>
      <div className='min-w-0'>
        {children}
        {error && (
          <p role='alert' className='mt-1.5 text-sm text-danger-fg'>
            {error}
          </p>
        )}
        {state === 'adjusted' && golden && <p className='mt-1.5 text-xs font-medium text-adjusted-fg'>{overrideSentence(k, value, golden)}</p>}
      </div>
      {!wide && <div>{state && <InheritChip state={state} />}</div>}
    </div>
  )
}

const goldenHelp: Partial<Record<FieldKey, string>> = {
  mcpServers: '部門只能從這份清單中挑選。',
  skills: '部門 fork 後可以自由增刪。',
  agentsMd: '部門可以整份改寫；這裡的內容是預設與參考。',
  harnessPodSize: '部門可以自由調整。',
  sandboxSize: '部門可以自由調整。',
  models: '部門可以自由調整模型與配額。',
}

function SizePicker({ name, value, onChange, goldenValue }: { name: string; value: Size; onChange: (s: Size) => void; goldenValue?: Size }) {
  return (
    <div role='radiogroup' aria-label={name} className='inline-flex rounded-md border bg-subtle p-0.5'>
      {(['S', 'M', 'L'] as Size[]).map((s) => (
        <button
          type='button'
          key={s}
          role='radio'
          aria-checked={value === s}
          onClick={() => onChange(s)}
          className={cn(
            'relative rounded-sm px-3 py-1 text-sm transition-colors',
            value === s ? 'bg-card font-medium shadow-[0_1px_2px_rgb(0_0_0/0.1)]' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {sizeLabel(s)}
          {goldenValue === s && <span className='ms-1 text-[11px] text-muted-foreground'>golden</span>}
        </button>
      ))}
    </div>
  )
}

function TagEditor({
  items,
  onChange,
  reference,
  placeholder,
  showOrigin,
}: {
  items: string[]
  onChange: (v: string[]) => void
  reference?: string[]
  placeholder: string
  showOrigin?: boolean
}) {
  const [draft, setDraft] = useState('')
  const [err, setErr] = useState('')
  const add = () => {
    const v = draft.trim()
    if (!v) return
    if (!/^[a-z0-9][a-z0-9-]*$/.test(v)) {
      setErr('只能使用小寫英文、數字和連字號（-）。')
      return
    }
    if (items.includes(v)) {
      setErr(`「${v}」已經在清單中。`)
      return
    }
    onChange([...items, v])
    setDraft('')
    setErr('')
  }
  const removed = showOrigin && reference ? reference.filter((r) => !items.includes(r)) : []
  return (
    <div className='space-y-2'>
      <ul className='flex flex-wrap gap-1.5'>
        {items.map((s) => {
          const inherited = !reference || reference.includes(s)
          return (
            <li key={s}>
              <Chip t={showOrigin && !inherited ? 'adjusted' : 'neutral'} className='h-7 pe-0.5 font-normal'>
                <span className='font-mono'>{s}</span>
                {showOrigin && <span className='text-[11px] opacity-80'>{inherited ? '繼承' : '新增'}</span>}
                <button type='button' onClick={() => onChange(items.filter((x) => x !== s))} className='rounded-sm p-0.5 hover:bg-black/10 dark:hover:bg-white/10' aria-label={`移除 ${s}`}>
                  <X className='size-3.5' aria-hidden />
                </button>
              </Chip>
            </li>
          )
        })}
        {removed.map((s) => (
          <li key={s}>
            <Chip t='danger' className='h-7 pe-0.5 font-normal'>
              <span className='font-mono line-through'>{s}</span>
              <span className='text-[11px]'>移除</span>
              <button type='button' onClick={() => onChange([...items, s])} className='rounded-sm px-1 text-[11px] underline hover:bg-black/10' aria-label={`加回 ${s}`}>
                加回
              </button>
            </Chip>
          </li>
        ))}
      </ul>
      <div className='flex gap-2'>
        <Input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setErr('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          aria-invalid={!!err}
          className='h-8 max-w-xs font-mono text-[13px]'
        />
        <Button type='button' size='sm' variant='outline' onClick={add}>
          <Plus aria-hidden /> 加入
        </Button>
      </div>
      {err && <p className='text-sm text-danger-fg'>{err}</p>}
    </div>
  )
}
