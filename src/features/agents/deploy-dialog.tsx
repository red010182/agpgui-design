import { useState } from 'react'
import { toast } from 'sonner'
import type { Agent, AgentProfile } from '@/types'
import { diffContent, keepLine } from '@/lib/domain'
import { cn } from '@/lib/utils'
import { useApp } from '@/stores/app-store'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { DiffList } from '@/features/profile/diff-list'

/**
 * Agent-side version change: run another approved version of the profile.
 * Rollback is this dialog with an older version. Nothing here creates a profile version or needs signoff.
 */
export function DeployDialog({
  agent,
  profile,
  initial,
  onClose,
}: {
  agent: Agent
  profile: AgentProfile
  initial?: string
  onClose: () => void
}) {
  const deploy = useApp((s) => s.deploy)
  const chatrooms = useApp((s) => s.chatrooms)
  const ro = agent.rollout
  const running = profile.versions.find((v) => v.version === agent.version)!
  const choices = profile.versions.filter((v) => v.version !== agent.version && v.version !== ro?.candidate && v.goldenMajor >= running.goldenMajor)
  const [version, setVersion] = useState(initial ?? choices.at(-1)?.version ?? '')
  const target = profile.versions.find((v) => v.version === version)
  const older = target ? profile.versions.indexOf(target) < profile.versions.indexOf(running) : false
  const [mode, setMode] = useState<'bluegreen' | 'switch'>(ro ? 'bluegreen' : older ? 'switch' : 'bluegreen')
  const [reason, setReason] = useState('')
  const onRunning = chatrooms.filter((c) => c.agentId === agent.id && c.version === running.version).length
  const verb = older ? '回滾' : '部署'

  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      className='sm:max-w-lg'
      disabled={!target}
      title={target ? `${verb} ${target.version} 到 agent ${agent.agentId}？` : '切換 agent 執行的版本'}
      desc={
        <div className='space-y-3 text-foreground'>
          {!initial && (
            <div className='space-y-1'>
              <Label htmlFor='dp-version'>要執行的版本（只能選已核准的版本）</Label>
              <Select value={version} onValueChange={setVersion}>
                <SelectTrigger id='dp-version' className='w-full min-w-0 [&>span]:truncate'>
                  <SelectValue placeholder='選擇版本' />
                </SelectTrigger>
                <SelectContent>
                  {[...choices].reverse().map((v) => (
                    <SelectItem key={v.version} value={v.version}>
                      {v.version} · {v.summary.length > 26 ? `${v.summary.slice(0, 26)}…` : v.summary}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <fieldset className='space-y-2'>
            <legend className='mb-1 text-sm font-medium'>怎麼切換</legend>
            {(
              [
                [
                  'bluegreen',
                  ro ? `取代新版（藍）的 ${ro.candidate}` : '藍綠部署',
                  ro
                    ? `${version} 放到新版（藍），流量歸零重新開始；線上（綠）維持 ${ro.stable}。`
                    : `${version} 先放到新版（藍），不接流量；線上（綠）維持 ${running.version}，確認後再切流量。`,
                ],
                ['switch', '直接切換', `新聊天室立刻改用 ${version}。${older ? '回滾通常選這個。' : ''}`],
              ] as const
            ).map(([id, label, help]) => {
              const off = id === 'switch' && !!ro
              return (
                <label
                  key={id}
                  className={cn(
                    'flex items-start gap-2 rounded-md border px-3 py-2',
                    off ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
                    mode === id && !off && 'border-primary bg-primary/5'
                  )}
                >
                  <input type='radio' name='deploy-mode' className='mt-1' disabled={off} checked={mode === id} onChange={() => setMode(id)} />
                  <span>
                    <span className='block text-sm font-medium'>{label}</span>
                    <span className='block text-xs text-muted-foreground'>{off ? '藍綠部署進行中，不能直接切換。' : help}</span>
                  </span>
                </label>
              )
            })}
          </fieldset>
          <ul className='list-disc space-y-1 ps-5 text-sm'>
            <li>
              只改 agent 執行的版本：<strong>profile 不會產生新版本</strong>，版本號都不變，不需要簽核。
            </li>
            <li>{keepLine(onRunning, running.version)}</li>
          </ul>
          {target && (
            <div>
              <p className='mb-1 text-sm font-medium'>和 agent 目前執行的 {running.version} 相比</p>
              <DiffList items={diffContent(running.content, target.content)} />
            </div>
          )}
          <div className='space-y-1'>
            <Label htmlFor='dp-reason'>原因（會記錄在 agent 的部署紀錄）</Label>
            <Textarea
              id='dp-reason'
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={older ? `例如：${running.version} 上線後回覆格式錯誤` : '例如：新版測試通過'}
            />
          </div>
        </div>
      }
      confirmText={target ? `${verb} ${target.version}` : '確認'}
      handleConfirm={() => {
        const r = deploy(agent.id, version, mode, reason.trim() || undefined)
        onClose()
        if (r.ok) toast.success(r.message)
        else toast.error(r.message)
      }}
    />
  )
}
