import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { deptOf, departments } from '@/data/people'
import type { DeptId } from '@/types'
import { toast } from 'sonner'
import { useApp } from '@/stores/app-store'
import { isAdmin, latestMajor, roleInfo } from '@/lib/domain'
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
import { DataBlock } from '@/components/agp/data-block'
import { Page } from '@/components/agp/page'

export function ForkWizard({ goldenId }: { goldenId: string }) {
  const golden = useApp((s) => s.goldens.find((g) => g.id === goldenId))
  const profiles = useApp((s) => s.profiles)
  const role = useApp((s) => s.role)
  const createFork = useApp((s) => s.createFork)
  const navigate = useNavigate()
  const info = roleInfo(role)
  const [dept, setDept] = useState<DeptId | ''>(info.dept ?? '')
  const [label, setLabel] = useState('')
  const [touched, setTouched] = useState(false)

  if (!golden) {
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
  const crumbs = [
    { label: 'Golden Profiles', to: '/goldens' },
    { label: golden.name, to: `/goldens/${golden.id}` },
    { label: '建立部門 profile' },
  ]
  const usedNames = profiles.filter((p) => p.dept === dept).map((p) => p.label)
  const err = {
    dept: !dept ? '請選擇部門。' : '',
    label: !label.trim()
      ? '請輸入名稱。'
      : usedNames.includes(label.trim())
        ? '這個部門已有同名的 profile。'
        : '',
  }
  const invalid = Object.values(err).some(Boolean)

  return (
    <Page
      title={`從 golden ${golden.name} v${latest} 建立部門 profile`}
      crumbs={crumbs}
      meta={
        <span>
          先建立草稿 profile（還不會有 agent）。之後可以調整設定、起 dev agent 試跑、送部門主管簽核；第一次核准並發布為 {latest}.0 時才建立 agent（Active）。
        </span>
      }
    >
      <DataBlock bare skeleton='form' rows={6}>
        {(
          <form
            className='max-w-xl space-y-4 rounded-md border bg-card px-4 py-4'
            onSubmit={(e) => {
              e.preventDefault()
              setTouched(true)
              if (invalid || !dept) return
              const r = createFork({ goldenId: golden.id, dept, label: label.trim() })
              if (!r.ok || !r.id) return toast.error(r.message)
              toast.success(r.message)
              navigate({ to: '/profiles/$profileId/edit', params: { profileId: r.id } })
            }}
          >
            <div className='space-y-1'>
              <Label htmlFor='f-dept'>部門</Label>
              {isAdmin(role) ? (
                <Select
                  value={dept}
                  onValueChange={(v) => setDept(v as DeptId)}
                >
                  <SelectTrigger
                    id='f-dept'
                    className='w-full'
                    aria-invalid={touched && !!err.dept}
                  >
                    <SelectValue placeholder='選擇部門' />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p
                  id='f-dept'
                  className='rounded-md border bg-subtle px-3 py-2'
                >
                  {deptOf(info.dept!).name}
                  <span className='ms-2 text-xs text-muted-foreground'>
                    只能為自己的部門建立
                  </span>
                </p>
              )}
              {touched && err.dept && (
                <p className='text-sm text-danger-fg'>{err.dept}</p>
              )}
            </div>
            <div className='space-y-1'>
              <Label htmlFor='f-label'>部門內的名稱</Label>
              <Input
                id='f-label'
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                aria-invalid={touched && !!err.label}
                placeholder='例如：客訴週報'
              />
              {touched && err.label ? (
                <p className='text-sm text-danger-fg'>{err.label}</p>
              ) : (
                <p className='text-xs text-muted-foreground'>
                  用來區分部門內的用途。Agent 名稱仍是「{golden.name}」，由
                  golden 決定。
                </p>
              )}
            </div>
            <div className='flex justify-end gap-2'>
              <Button variant='outline' asChild>
                <Link to='/goldens/$goldenId' params={{ goldenId: golden.id }}>
                  取消
                </Link>
              </Button>
              <Button type='submit'>建立草稿並開始調整</Button>
            </div>
          </form>
        )}

      </DataBlock>
    </Page>
  )
}
