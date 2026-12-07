import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { deptOf, personName } from '@/data/people'
import type { ProfileContent } from '@/types'
import { Lock } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/stores/app-store'
import {
  canEditProfile,
  changeStage,
  currentVersion,
  diffContent,
  fmtDate,
  goldenVersion,
  nextMinor, baseMajor, prodAgent } from '@/lib/domain'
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
import { DiffList } from './diff-list'
import { SideBySide } from './settings-tab'

export function ProfileEdit({ profileId }: { profileId: string }) {
  const profile = useApp((s) => s.profiles.find((p) => p.id === profileId))
  const goldens = useApp((s) => s.goldens)
  const requests = useApp((s) => s.requests)
  const agents = useApp((s) => s.agents)
  const role = useApp((s) => s.role)
  const saveDraft = useApp((s) => s.saveDraft)
  const discardDraft = useApp((s) => s.discardDraft)
  const submitProfile = useApp((s) => s.submitProfile)
  const navigate = useNavigate()

  const [content, setContent] = useState<ProfileContent | null>(() =>
    profile
      ? structuredClone(
          (profile.draft?.content ?? currentVersion(profile)?.content)!
        )
      : null
  )
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<ContentErrors>({})
  const [dirty, setDirty] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  if (!profile || !content) {
    return (
      <Page
        title='找不到這個 agent profile'
        crumbs={[{ label: 'Agent Profiles', to: '/profiles' }]}
      >
        <p className='text-muted-foreground'>請從 Agent Profiles 重新選擇。</p>
      </Page>
    )
  }

  const golden = goldens.find((g) => g.id === profile.goldenId)!
  const live = currentVersion(profile)
  const targetMajor = profile.draft?.goldenMajor ?? live?.goldenMajor ?? baseMajor(profile)
  const gv = goldenVersion(golden, targetMajor)!
  // never-published profile: compare against the golden it was forked from
  const cur = live ?? { version: `golden v${targetMajor}`, goldenMajor: targetMajor, content: gv.content }
  const dept = deptOf(profile.dept)
  const { stage, request } = changeStage(profile, requests)
  const crumbs = [
    { label: 'Agent Profiles', to: '/profiles' },
    { label: profile.label, to: `/profiles/${profile.id}` },
    { label: '編輯草稿' },
  ]
  const agentNow = prodAgent(profile, agents)
  const runs = agentNow?.version
  const upgrade = !!live && targetMajor !== live.goldenMajor
  const nextV = upgrade ? `${targetMajor}.0` : nextMinor(profile)

  if (!canEditProfile(role, profile)) {
    return (
      <Page
        title={`編輯 ${profile.label}`}
        crumbs={crumbs}
        readOnly={`這是${dept.name}的 profile，只有${dept.name}與平台管理員可以編輯。`}
      >
        <Locked
          text={`你目前的角色不能編輯${dept.name}的 profile。`}
          profileId={profile.id}
        />
      </Page>
    )
  }
  if (stage === 'in-review' || stage === 'approved') {
    return (
      <Page title={`編輯 ${profile.label}`} crumbs={crumbs}>
        <Locked
          text={
            stage === 'in-review'
              ? `${request?.proposedVersion} 正在等 ${personName(request!.approverId)} 簽核，審核期間草稿鎖定。需要修改請先撤回申請。`
              : `${request?.proposedVersion} 已核准。`
          }
          profileId={profile.id}
        />
      </Page>
    )
  }

  const changes = diffContent(cur.content, content)
  const rejection =
    stage === 'rejected' && request
      ? [...request.events].reverse().find((e) => e.type === 'rejected')
      : undefined

  const update = (c: ProfileContent) => {
    setContent(c)
    setDirty(true)
    if (Object.keys(errors).length) setErrors(validateContent(c, 'profile'))
  }
  const save = (silent = false) => {
    const r = saveDraft(profile.id, content)
    if (r.ok) {
      setDirty(false)
      if (!silent) toast.success(r.message)
    } else toast.error(r.message)
    return r.ok
  }

  return (
    <Page
      title={`編輯 ${profile.label}`}
      crumbs={crumbs}
      meta={
        <>
          <span>
            以最新核准的 {cur.version} 為基礎 · 核准後成為{' '}
            <strong className='text-foreground'>{nextV}</strong>
          </span>
          {profile.draft && (
            <span>· 草稿最後儲存 {fmtDate(profile.draft.updatedAt, true)}</span>
          )}
          {dirty && <span className='text-warning-fg'>· 有未儲存的變更</span>}
        </>
      }
    >
      <Steps steps={['編輯草稿', '預覽變更', '送簽核']} current={step} />
      <DataBlock bare skeleton='form' rows={6}>
        {live && runs && runs !== live.version && step === 0 && (
          <div className='mb-4 rounded-md border border-info-fg/40 bg-info-bg px-4 py-3 text-sm text-info-fg'>
            <p className='font-medium'>
              agent 目前執行 {runs}{agentNow?.rollout ? `（新版・藍：${agentNow.rollout.candidate}）` : ''}，不是最新核准的 {live.version}
            </p>
            <p className='mt-0.5'>
              新草稿一律從最新核准的 {live.version} 開始改，核准後成為 {nextV}。要不要讓 agent 執行，到 agent 頁切換。
            </p>
          </div>
        )}
        {rejection && step === 0 && (
          <div className='mb-4 rounded-md border border-danger-fg/40 bg-danger-bg px-4 py-3 text-sm text-danger-fg'>
            <p className='font-medium'>
              上次送審被 {personName(rejection.by)} 駁回（
              {fmtDate(rejection.at, true)}）
            </p>
            <p className='mt-0.5'>{rejection.comment}</p>
          </div>
        )}

        {step === 0 && (
          <>
            <ContentEditor
              value={content}
              onChange={update}
              golden={gv.content}
              goldenLabel={`golden v${targetMajor}`}
              mode='profile'
              errors={errors}
            />
            <div className='sticky bottom-0 mt-4 flex flex-wrap items-center justify-between gap-2 border-t bg-background/95 py-3 backdrop-blur-sm'>
              <div className='flex gap-2'>
                {profile.draft && live && (
                  <Button
                    variant='ghost'
                    className='text-danger-fg hover:text-danger-fg'
                    onClick={() => setConfirmDiscard(true)}
                  >
                    捨棄草稿
                  </Button>
                )}
              </div>
              <div className='flex gap-2'>
                <Button variant='outline' asChild>
                  <Link
                    to='/profiles/$profileId'
                    params={{ profileId: profile.id }}
                    search={{ tab: 'settings' }}
                  >
                    取消
                  </Link>
                </Button>
                <Button variant='outline' onClick={() => save()}>
                  儲存草稿
                </Button>
                <Button
                  onClick={() => {
                    const e = validateContent(content, 'profile')
                    setErrors(e)
                    if (Object.keys(e).length) {
                      toast.error('有欄位需要修正，請看標示紅字的地方。')
                      return
                    }
                    if (save(true)) setStep(1)
                  }}
                >
                  下一步：預覽變更
                </Button>
              </div>
            </div>
          </>
        )}

        {step === 1 && (
          <div className='space-y-4'>
            <section className='rounded-md border bg-card px-4 py-4'>
              <h2 className='mb-2 text-base font-semibold'>
                和{live ? '最新核准的 ' : ' '}{cur.version} 相比，改了 {changes.length} 項
              </h2>
              <DiffList items={changes} />
              <h3 className='mt-4 mb-1 text-sm font-semibold'>核准後的影響</h3>
              <ul className='list-disc space-y-1 ps-5 text-sm'>
                {live ? (
                  <>
                    <li>{nextV} 核准後立即成為最新版本，不需要再按發布。要不要讓 agent 執行，到 agent 頁切換（藍綠部署或直接切換）。</li>
                    <li>agent 執行中的 {runs ?? live.version} 與既有聊天室，在部署前都不受影響。</li>
                  </>
                ) : (
                  <li>這是第一次送審：核准後成為 {nextV}，同時建立 agent（Active）並配發 agent ID 與 endpoint。</li>
                )}
                <li>審核期間草稿鎖定；核准後草稿清空，可以馬上再新增版本。</li>
              </ul>
            </section>
            {content.agentsMd !== cur.content.agentsMd && (
              <section className='rounded-md border bg-card p-4'>
                <h2 className='mb-2 text-base font-semibold'>
                  agents.md 逐行比較（diff）
                </h2>
                <SideBySide
                  golden={cur.content.agentsMd}
                  dept={content.agentsMd}
                  goldenLabel={live ? `目前 ${cur.version}` : cur.version}
                  deptLabel='草稿'
                />
              </section>
            )}
            <div className='flex justify-end gap-2'>
              <Button variant='outline' onClick={() => setStep(0)}>
                回去修改
              </Button>
              <Button
                disabled={changes.length === 0 && !!live}
                onClick={() => setStep(2)}
              >
                {changes.length === 0 && live ? '沒有變更，無法送審' : '下一步：送簽核'}
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <SubmitPanel
            afterApprove='核准後立即成為最新版本，不需要再按發布；agent 要不要切到新版，到 agent 頁決定。'
            approverId={dept.managerId}
            what={`${profile.label} ${nextV}`}
            defaultNote={stage === 'rejected' ? (request?.note ?? '') : ''}
            onBack={() => setStep(1)}
            impact={
              <div>
                <p className='mb-1 text-sm font-medium'>{live ? '這次的變更' : `和 golden v${targetMajor} 的差異`}</p>
                {changes.length ? <DiffList items={changes} /> : <p className='text-sm text-muted-foreground'>完全沿用 golden。</p>}
              </div>
            }
            onSubmit={(note) => {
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

        <ConfirmDialog
          open={confirmDiscard}
          onOpenChange={setConfirmDiscard}
          destructive
          title='捨棄這份草稿？'
          desc={`草稿內容會刪除，不會影響已核准的 ${cur.version}。${request ? '過去的簽核紀錄會保留在版本時間軸。' : ''}`}
          confirmText='捨棄草稿'
          handleConfirm={() => {
            const r = discardDraft(profile.id)
            setConfirmDiscard(false)
            if (r.ok) {
              toast.success(r.message)
              navigate({
                to: '/profiles/$profileId',
                params: { profileId: profile.id },
                search: { tab: 'settings' },
              })
            } else toast.error(r.message)
          }}
        />
      </DataBlock>
    </Page>
  )
}

function Locked({ text, profileId }: { text: string; profileId: string }) {
  return (
    <div className='flex items-start gap-3 rounded-md border bg-card px-4 py-5'>
      <Lock
        className='mt-0.5 size-4 shrink-0 text-muted-foreground'
        aria-hidden
      />
      <div className='space-y-2'>
        <p>{text}</p>
        <Link
          to='/profiles/$profileId'
          params={{ profileId }}
          search={{ tab: 'versions' }}
          className='text-sm font-medium text-primary underline'
        >
          回到版本與簽核
        </Link>
      </div>
    </div>
  )
}
