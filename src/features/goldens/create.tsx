import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { PLATFORM_ADMIN_MANAGER_ID, personName } from '@/data/people'
import type { AgentRole, AgentType, ProfileContent } from '@/types'
import { Lock } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/stores/app-store'
import { canEditGolden, diffContent } from '@/lib/domain'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  type ContentErrors,
  ContentEditor,
  validateContent,
} from '@/components/agp/content-editor'
import { DataBlock } from '@/components/agp/data-block'
import { Steps, SubmitPanel } from '@/components/agp/flow'
import { Page } from '@/components/agp/page'
import { DiffList } from '@/features/profile/diff-list'

const TYPES: { v: AgentType; label: string }[] = [
  { v: 'report', label: 'report（整理資料、產生報表）' },
  { v: 'research', label: 'research（查資料、分析原因）' },
  { v: 'action', label: 'action（在其他系統執行動作）' },
]
const ROLES: { v: AgentRole; label: string }[] = [
  { v: 'mfg', label: 'mfg（製造）' },
  { v: 'ee', label: 'ee（電子工程）' },
  { v: 'pe', label: 'pe（產品工程）' },
]

const empty: ProfileContent = {
  mcpServers: [],
  skills: [],
  agentsMd: '# 角色\n\n# 回覆規則\n- \n',
  harnessPodSize: 'S',
  sandboxSize: 'S',
  models: [{ model: 'claude-sonnet-5-5', monthlyQuota: 1_000_000 }],
}

export function GoldenCreate() {
  const role = useApp((s) => s.role)
  const goldens = useApp((s) => s.goldens)
  const submit = useApp((s) => s.submitGoldenCreate)
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [type, setType] = useState<AgentType | ''>('')
  const [agentRole, setAgentRole] = useState<AgentRole | ''>('')
  const [content, setContent] = useState<ProfileContent>(structuredClone(empty))
  const [touched, setTouched] = useState(false)
  const [errors, setErrors] = useState<ContentErrors>({})
  const crumbs = [
    { label: 'Golden Profiles', to: '/goldens' },
    { label: '建立 golden' },
  ]

  if (!canEditGolden(role)) {
    return (
      <Page
        title='建立 golden'
        crumbs={crumbs}
        readOnly='golden 由平台管理員維護。'
      >
        <div className='flex items-start gap-3 rounded-md border bg-card px-4 py-5'>
          <Lock
            className='mt-0.5 size-4 shrink-0 text-muted-foreground'
            aria-hidden
          />
          <p>
            只有平台管理員可以建立 golden。請在右上角切換角色為「平台管理員」。
          </p>
        </div>
      </Page>
    )
  }

  const basicErr = {
    name: !name.trim()
      ? '請輸入名稱。'
      : goldens.some((g) => g.name === name.trim())
        ? '已有同名的 golden。'
        : '',
    type: !type ? '請選擇類型。' : '',
    role: !agentRole ? '請選擇角色。' : '',
    desc:
      desc.trim().length < 6
        ? '請用一句話說明這個 golden 的用途（至少 6 個字）。'
        : '',
  }
  const basicInvalid = Object.values(basicErr).some(Boolean)

  return (
    <Page
      title='建立 golden'
      crumbs={crumbs}
      meta={
        <span>
          建立後需經 {personName(PLATFORM_ADMIN_MANAGER_ID)}（AI 平台部
          主管）簽核，發布後部門才能 fork。
        </span>
      }
    >
      <Steps steps={['基本資料', '設定', '送簽核']} current={step} />
      <DataBlock bare skeleton='form' rows={6}>
        {step === 0 && (
          <form
            className='max-w-2xl space-y-4 rounded-md border bg-card px-4 py-4'
            onSubmit={(e) => {
              e.preventDefault()
              setTouched(true)
              if (!basicInvalid) setStep(1)
            }}
          >
            <div className='space-y-1'>
              <Label htmlFor='g-name'>Agent 名稱</Label>
              <Input
                id='g-name'
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={touched && !!basicErr.name}
                placeholder='例如：會議記錄助理'
              />
              {touched && basicErr.name ? (
                <p className='text-sm text-danger-fg'>{basicErr.name}</p>
              ) : (
                <p className='text-xs text-muted-foreground'>
                  部門 fork 後不能修改名稱。
                </p>
              )}
            </div>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-1'>
                <Label htmlFor='g-type'>類型</Label>
                <Select
                  value={type}
                  onValueChange={(v) => setType(v as AgentType)}
                >
                  <SelectTrigger
                    id='g-type'
                    className='w-full'
                    aria-invalid={touched && !!basicErr.type}
                  >
                    <SelectValue placeholder='選擇類型' />
                  </SelectTrigger>
                  <SelectContent>
                    {TYPES.map((t) => (
                      <SelectItem key={t.v} value={t.v}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {touched && basicErr.type && (
                  <p className='text-sm text-danger-fg'>{basicErr.type}</p>
                )}
              </div>
              <div className='space-y-1'>
                <Label htmlFor='g-role'>角色</Label>
                <Select
                  value={agentRole}
                  onValueChange={(v) => setAgentRole(v as AgentRole)}
                >
                  <SelectTrigger
                    id='g-role'
                    className='w-full'
                    aria-invalid={touched && !!basicErr.role}
                  >
                    <SelectValue placeholder='選擇角色' />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((t) => (
                      <SelectItem key={t.v} value={t.v}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {touched && basicErr.role && (
                  <p className='text-sm text-danger-fg'>{basicErr.role}</p>
                )}
              </div>
            </div>
            <div className='space-y-1'>
              <Label htmlFor='g-desc'>用途說明</Label>
              <Textarea
                id='g-desc'
                rows={2}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                aria-invalid={touched && !!basicErr.desc}
              />
              {touched && basicErr.desc && (
                <p className='text-sm text-danger-fg'>{basicErr.desc}</p>
              )}
            </div>
            <div className='flex justify-end gap-2'>
              <Button variant='outline' asChild>
                <Link to='/goldens'>取消</Link>
              </Button>
              <Button type='submit'>下一步：設定</Button>
            </div>
          </form>
        )}

        {step === 1 && (
          <>
            <ContentEditor
              value={content}
              onChange={(c) => {
                setContent(c)
                if (Object.keys(errors).length)
                  setErrors(validateContent(c, 'golden'))
              }}
              mode='golden'
              errors={errors}
            />
            <div className='sticky bottom-0 mt-4 flex justify-end gap-2 border-t bg-background/95 py-3 backdrop-blur-sm'>
              <Button variant='outline' onClick={() => setStep(0)}>
                上一步
              </Button>
              <Button
                onClick={() => {
                  const e = validateContent(content, 'golden')
                  setErrors(e)
                  if (Object.keys(e).length)
                    return toast.error('有欄位需要修正，請看標示紅字的地方。')
                  setStep(2)
                }}
              >
                下一步：送簽核
              </Button>
            </div>
          </>
        )}

        {step === 2 && (
          <SubmitPanel
            approverId={PLATFORM_ADMIN_MANAGER_ID}
            what={`建立 golden ${name.trim()}`}
            defaultNote={desc.trim()}
            onBack={() => setStep(1)}
            impact={
              <div>
                <p className='mb-1 text-sm font-medium'>
                  {name.trim()} v1 ·{' '}
                  <span className='font-mono'>
                    {type} · {agentRole}
                  </span>
                </p>
                <DiffList
                  items={diffContent(
                    {
                      ...empty,
                      mcpServers: [],
                      skills: [],
                      agentsMd: '',
                      models: [],
                    },
                    content
                  )}
                />
              </div>
            }
            onSubmit={(note) => {
              const r = submit({
                name: name.trim(),
                type: type as AgentType,
                role: agentRole as AgentRole,
                description: desc.trim(),
                content,
                note,
              })
              if (r.ok) {
                toast.success(r.message)
                navigate({ to: '/requests' })
              } else toast.error(r.message)
            }}
          />
        )}
      </DataBlock>
    </Page>
  )
}
