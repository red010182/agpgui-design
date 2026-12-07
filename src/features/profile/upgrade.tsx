import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { deptOf, personName } from '@/data/people'
import type { ProfileContent } from '@/types'
import { Lock, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/stores/app-store'
import {
  canEditProfile,
  changeStage,
  currentVersion,
  diffContent,
  fmtDate,
  fmtTokens,
  goldenVersion,
  latestMajor,
  sizeLabel } from '@/lib/domain'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { DataBlock } from '@/components/agp/data-block'
import { Steps, SubmitPanel } from '@/components/agp/flow'
import { Page } from '@/components/agp/page'
import { DiffList } from './diff-list'
import { SideBySide } from './settings-tab'

type Adopt = {
  id: string
  label: string
  detail?: string
  apply: (c: ProfileContent) => ProfileContent
}

export function UpgradeWizard({ profileId }: { profileId: string }) {
  const profile = useApp((s) => s.profiles.find((p) => p.id === profileId))
  const goldens = useApp((s) => s.goldens)
  const requests = useApp((s) => s.requests)
  const role = useApp((s) => s.role)
  const saveDraft = useApp((s) => s.saveDraft)
  const submitProfile = useApp((s) => s.submitProfile)
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [picked, setPicked] = useState<Record<string, boolean>>({})
  const [ack, setAck] = useState(false)
  const [showMd, setShowMd] = useState(false)

  const golden = profile
    ? goldens.find((g) => g.id === profile.goldenId)
    : undefined
  const cur = profile ? currentVersion(profile) : undefined
  const latest = golden ? latestMajor(golden) : 0
  const g0 =
    golden && cur ? goldenVersion(golden, cur.goldenMajor)!.content : undefined
  const g1v = golden ? goldenVersion(golden, latest) : undefined
  const g1 = g1v?.content

  const plan = (() => {
    if (!cur || !g0 || !g1) return null
    const dept = cur.content
    const removedInUse = dept.mcpServers.filter(
      (s) => !g1.mcpServers.includes(s)
    )
    const adopt: Adopt[] = []
    for (const s of g1.mcpServers.filter(
      (x) => !g0.mcpServers.includes(x) && !dept.mcpServers.includes(x)
    ))
      adopt.push({
        id: `mcp+${s}`,
        label: `開始使用 MCP server「${s}」`,
        detail: 'golden 新版新增',
        apply: (c) => ({ ...c, mcpServers: [...c.mcpServers, s] }),
      })
    for (const s of g1.skills.filter(
      (x) => !g0.skills.includes(x) && !dept.skills.includes(x)
    ))
      adopt.push({
        id: `sk+${s}`,
        label: `加入 skill「${s}」`,
        detail: 'golden 新版新增',
        apply: (c) => ({ ...c, skills: [...c.skills, s] }),
      })
    for (const s of g0.skills.filter(
      (x) => !g1.skills.includes(x) && dept.skills.includes(x)
    ))
      adopt.push({
        id: `sk-${s}`,
        label: `也移除 skill「${s}」`,
        detail: 'golden 新版已移除；部門可以保留',
        apply: (c) => ({ ...c, skills: c.skills.filter((x) => x !== s) }),
      })
    for (const m of g1.models) {
      const old = g0.models.find((x) => x.model === m.model)
      const mine = dept.models.find((x) => x.model === m.model)
      if (!old && !mine)
        adopt.push({
          id: `md+${m.model}`,
          label: `加入模型 ${m.model}（每月 ${fmtTokens(m.monthlyQuota)} token）`,
          detail: 'golden 新版新增',
          apply: (c) => ({ ...c, models: [...c.models, { ...m }] }),
        })
      else if (
        old &&
        old.monthlyQuota !== m.monthlyQuota &&
        mine &&
        mine.monthlyQuota !== m.monthlyQuota
      )
        adopt.push({
          id: `mq${m.model}`,
          label: `${m.model} 改用 golden 的配額 ${fmtTokens(m.monthlyQuota)}`,
          detail: `部門目前 ${fmtTokens(mine.monthlyQuota)}`,
          apply: (c) => ({
            ...c,
            models: c.models.map((x) =>
              x.model === m.model ? { ...x, monthlyQuota: m.monthlyQuota } : x
            ),
          }),
        })
    }
    for (const k of ['harnessPodSize', 'sandboxSize'] as const)
      if (g0[k] !== g1[k] && dept[k] !== g1[k])
        adopt.push({
          id: k,
          label: `${k === 'harnessPodSize' ? '執行資源' : 'Python 沙箱'}改用 golden 的 ${sizeLabel(g1[k])}`,
          detail: `部門目前 ${sizeLabel(dept[k])}`,
          apply: (c) => ({ ...c, [k]: g1[k] }),
        })
    if (g0.agentsMd !== g1.agentsMd && dept.agentsMd !== g1.agentsMd)
      adopt.push({
        id: 'md',
        label: `改用 golden v${latest} 的 agents.md`,
        detail: '會整份取代部門版',
        apply: (c) => ({ ...c, agentsMd: g1.agentsMd }),
      })
    return { removedInUse, adopt, goldenChanges: diffContent(g0, g1) }
  })()

  if (!profile || !golden || !cur || !g0 || !g1 || !plan) {
    return (
      <Page
        title='找不到這個 agent profile'
        crumbs={[{ label: 'Agent Profiles', to: '/profiles' }]}
      >
        <p className='text-muted-foreground'>請從 Agent Profiles 重新選擇。</p>
      </Page>
    )
  }

  const dept = deptOf(profile.dept)
  const { stage, request } = changeStage(profile, requests)
  const crumbs = [
    { label: 'Agent Profiles', to: '/profiles' },
    { label: profile.label, to: `/profiles/${profile.id}` },
    { label: `升級到 golden v${latest}` },
  ]
  const blocker = !canEditProfile(role, profile)
    ? `你目前的角色不能修改${dept.name}的 profile。`
    : latest <= cur.goldenMajor
      ? `已經基於最新的 golden v${latest}，不需要升級。`
      : stage === 'in-review' || stage === 'approved'
        ? `${request?.proposedVersion} 正在審核（等 ${personName(request!.approverId)}），處理完才能升級。`
        : null

  if (blocker) {
    return (
      <Page title={`升級 ${profile.label}`} crumbs={crumbs}>
        <div className='flex items-start gap-3 rounded-md border bg-card px-4 py-5'>
          <Lock
            className='mt-0.5 size-4 shrink-0 text-muted-foreground'
            aria-hidden
          />
          <div className='space-y-2'>
            <p>{blocker}</p>
            <Link
              to='/profiles/$profileId'
              params={{ profileId: profile.id }}
              search={{ tab: 'versions' }}
              className='text-sm font-medium text-primary underline'
            >
              回到 {profile.label}
            </Link>
          </div>
        </div>
      </Page>
    )
  }

  // dept content wins; locked fields follow golden; removed MCP servers drop out
  let result: ProfileContent = {
    ...structuredClone(cur.content),
    mcpServers: cur.content.mcpServers.filter((s) => g1.mcpServers.includes(s)),
  }
  for (const a of plan.adopt) if (picked[a.id]) result = a.apply(result)
  const changes = diffContent(cur.content, result)
  const newV = `${latest}.0`
  const needAck = plan.removedInUse.length > 0

  return (
    <Page
      title={`升級 ${profile.label} 到 golden v${latest}`}
      crumbs={crumbs}
      meta={
        <span>
          目前 {cur.version}（基於 v{cur.goldenMajor}）→ 升級後發布{' '}
          <strong className='text-foreground'>{newV}</strong>
          。部門的設定為準，golden 的變更由你決定是否採用。
        </span>
      }
    >
      <Steps steps={['golden 改了什麼', '確認結果', '送簽核']} current={step} />
      <DataBlock bare skeleton='form' rows={6}>
        {stage === 'draft' || stage === 'rejected' ? (
          <p className='mb-4 rounded-md border border-warning-fg/40 bg-warning-bg px-4 py-2.5 text-sm text-warning-fg'>
            你有一份尚未送審的草稿。送出升級申請後，草稿會被這次升級的內容取代。
          </p>
        ) : null}

        {step === 0 && (
          <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]'>
            <div className='space-y-4'>
              {needAck && (
                <section
                  role='alert'
                  className='rounded-md border border-danger-fg/50 bg-danger-bg px-4 py-3 text-danger-fg'
                >
                  <p className='flex items-center gap-2 font-semibold'>
                    <TriangleAlert className='size-4' aria-hidden /> golden v
                    {latest} 移除了部門正在使用的 MCP server
                  </p>
                  <ul className='mt-1 list-disc ps-5 text-sm'>
                    {plan.removedInUse.map((s) => (
                      <li key={s}>
                        <span className='font-mono'>{s}</span>：升級後會從這個
                        agent 移除，相關功能將無法使用。
                      </li>
                    ))}
                  </ul>
                  <div className='mt-2 flex items-center gap-2'>
                    <Checkbox
                      id='ack'
                      checked={ack}
                      onCheckedChange={(v) => setAck(v === true)}
                      className='border-danger-fg bg-card'
                    />
                    <Label htmlFor='ack' className='text-sm text-danger-fg'>
                      我了解升級後會移除 {plan.removedInUse.join('、')}
                    </Label>
                  </div>
                </section>
              )}

              <section className='rounded-md border bg-card'>
                <header className='border-b px-4 py-2.5'>
                  <h2 className='text-base font-semibold'>
                    可以採用的 golden 變更
                  </h2>
                  <p className='text-xs text-muted-foreground'>
                    不勾選就維持部門目前的設定。
                  </p>
                </header>
                {plan.adopt.length === 0 ? (
                  <p className='px-4 py-4 text-sm text-muted-foreground'>
                    golden 新版沒有需要你決定的項目；升級只會帶入鎖定欄位。
                  </p>
                ) : (
                  <ul className='divide-y'>
                    {plan.adopt.map((a) => (
                      <li
                        key={a.id}
                        className='flex items-start gap-3 px-4 py-3'
                      >
                        <Checkbox
                          id={`ad-${a.id}`}
                          checked={!!picked[a.id]}
                          onCheckedChange={(v) =>
                            setPicked({ ...picked, [a.id]: v === true })
                          }
                          className='mt-0.5'
                        />
                        <div className='min-w-0 flex-1'>
                          <Label htmlFor={`ad-${a.id}`} className='font-normal'>
                            {a.label}
                          </Label>
                          {a.detail && (
                            <p className='text-xs text-muted-foreground'>
                              {a.detail}
                            </p>
                          )}
                          {a.id === 'md' && (
                            <button
                              className='mt-1 text-xs font-medium text-primary underline'
                              onClick={() => setShowMd((s) => !s)}
                            >
                              {showMd ? '收起' : '比較部門版與 golden 新版'}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {showMd && (
                  <div className='border-t p-3'>
                    <SideBySide
                      golden={g1.agentsMd}
                      dept={cur.content.agentsMd}
                      goldenLabel={`golden v${latest}`}
                      deptLabel={`部門版 ${cur.version}`}
                    />
                  </div>
                )}
              </section>

              <section className='rounded-md border bg-card px-4 py-3'>
                <h2 className='mb-1 flex items-center gap-2 text-base font-semibold'>
                  <Lock className='size-4 text-fixed-fg' aria-hidden />{' '}
                  鎖定欄位直接帶入
                </h2>
                <p className='text-sm text-muted-foreground'>
                  Agent 名稱「{golden.name}」、類型 {golden.type}、角色{' '}
                  {golden.role} 由 golden 決定，升級時自動使用 v{latest} 的值。
                </p>
              </section>
            </div>

            <aside className='self-start rounded-md border bg-card'>
              <header className='border-b px-4 py-2.5'>
                <h2 className='text-base font-semibold'>
                  golden v{cur.goldenMajor} → v{latest} 改了什麼
                </h2>
                <p className='text-xs text-muted-foreground'>
                  {fmtDate(g1v!.publishedAt)} 發布 · 僅供參考
                </p>
              </header>
              <div className='space-y-2 px-4 py-3'>
                <p className='text-sm'>{g1v!.summary}</p>
                <DiffList items={plan.goldenChanges} />
              </div>
            </aside>

            <div className='flex justify-end gap-2 xl:col-span-2'>
              <Button variant='outline' asChild>
                <Link
                  to='/profiles/$profileId'
                  params={{ profileId: profile.id }}
                  search={{ tab: 'settings' }}
                >
                  取消
                </Link>
              </Button>
              <Button disabled={needAck && !ack} onClick={() => setStep(1)}>
                {needAck && !ack ? '請先確認 MCP 移除警告' : '下一步：確認結果'}
              </Button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className='space-y-4'>
            <section className='rounded-md border bg-card px-4 py-4'>
              <h2 className='mb-2 text-base font-semibold'>
                {newV} 和目前的 {cur.version} 相比，改了 {changes.length} 項
              </h2>
              <DiffList items={changes} />
              <h3 className='mt-4 mb-1 text-sm font-semibold'>核准後的影響</h3>
              <ul className='list-disc space-y-1 ps-5 text-sm'>
                <li>{newV} 核准後立即成為最新版本；agent 要不要切到 {newV}，到 agent 頁決定。</li>
                <li>agent 與既有聊天室在部署前都不受影響。</li>
                <li>
                  升級後基於 golden v{latest}，之後的版本號從 {latest}.1 開始。
                </li>
              </ul>
            </section>
            <div className='flex justify-end gap-2'>
              <Button variant='outline' onClick={() => setStep(0)}>
                上一步
              </Button>
              <Button onClick={() => setStep(2)}>下一步：送簽核</Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <SubmitPanel
            afterApprove='核准後立即成為最新版本，不需要再按發布；agent 要不要切到新版，到 agent 頁決定。'
            approverId={dept.managerId}
            what={`${profile.label} 升級到 ${newV}`}
            defaultNote={`升級到 golden ${golden.name} v${latest}。`}
            onBack={() => setStep(1)}
            impact={
              <div>
                <p className='mb-1 text-sm font-medium'>這次的變更</p>
                <DiffList items={changes} />
              </div>
            }
            onSubmit={(note) => {
              const s1 = saveDraft(profile.id, result, latest)
              if (!s1.ok) return toast.error(s1.message)
              const r = submitProfile(profile.id, note)
              if (r.ok) {
                toast.success(r.message)
                navigate({
                  to: '/profiles/$profileId',
                  params: { profileId: profile.id },
                  search: { tab: 'versions' },
                })
              } else toast.error(r.message)
            }}
          />
        )}
      </DataBlock>
    </Page>
  )
}
