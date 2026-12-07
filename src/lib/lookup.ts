import type { SignoffRequest } from '@/types'
import { deptOf } from '@/data/people'
import { useApp } from '@/stores/app-store'

/** Human title of what a request changes, plus where it lives in the app. */
export function requestTarget(req: SignoffRequest): { name: string; dept: string; link?: { to: string; params?: Record<string, string>; search?: Record<string, string> } } {
  const s = useApp.getState()
  if (req.targetType === 'golden') {
    const g = s.goldens.find((x) => x.id === req.targetId)
    if (g) return { name: `golden ${g.name}`, dept: '平台', link: { to: '/goldens/$goldenId', params: { goldenId: g.id } } }
    const pc = s.pendingCreates.find((x) => x.id === req.targetId)
    return { name: `golden ${pc ? pc.name : '（新建）'}`, dept: '平台', link: { to: '/goldens' } }
  }
  const p = s.profiles.find((x) => x.id === req.targetId)
  if (p) return { name: p.label, dept: deptOf(p.dept).name, link: { to: '/profiles/$profileId', params: { profileId: p.id }, search: { tab: 'versions' } } }
  return { name: req.targetId, dept: '' }
}

export const kindLabel: Record<SignoffRequest['kind'], string> = {
  'golden-create': '建立 golden',
  'golden-major': '發布 golden 新版',
  'profile-fork': '首次發布（fork）',
  'profile-minor': '發布新版本',
  'profile-upgrade': '升級到 golden 新版',
}
