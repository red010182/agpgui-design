import type { Department, DeptId, Person, RoleId } from '@/types'

// All names are synthetic demo data.
export const people: Person[] = [
  { id: 'u-admin', name: '陳柏翰', title: '平台管理員' },
  { id: 'u-admin-mgr', name: '周振宇', title: 'AI 平台部 主管' },
  { id: 'u-a', name: '王怡君', title: '品質工程部 seed user' },
  { id: 'u-a-mgr', name: '劉建志', title: '品質工程部 經理' },
  { id: 'u-b', name: '張家豪', title: '製造部 seed user' },
  { id: 'u-b-mgr', name: '黃美玲', title: '製造部 經理' },
  { id: 'u-c', name: '許文傑', title: '產品工程部 seed user' },
  { id: 'u-c-mgr', name: '吳宗翰', title: '產品工程部 經理' },
  { id: 'u-d', name: '蔡佩珊', title: '研發一部 seed user' },
  { id: 'u-d-mgr', name: '鄭國明', title: '研發一部 經理' },
]

export const departments: Department[] = [
  { id: 'A', name: '品質工程部', seedUserId: 'u-a', managerId: 'u-a-mgr' },
  { id: 'B', name: '製造部', seedUserId: 'u-b', managerId: 'u-b-mgr' },
  { id: 'C', name: '產品工程部', seedUserId: 'u-c', managerId: 'u-c-mgr' },
  { id: 'D', name: '研發一部', seedUserId: 'u-d', managerId: 'u-d-mgr' },
]

export const PLATFORM_ADMIN_ID = 'u-admin'
export const PLATFORM_ADMIN_MANAGER_ID = 'u-admin-mgr'

export const roles: {
  id: RoleId
  label: string
  userId: string
  dept?: DeptId
}[] = [
  { id: 'admin', label: '平台管理員', userId: 'u-admin' },
  { id: 'seed-A', label: '部門 A seed user', userId: 'u-a', dept: 'A' },
  { id: 'seed-B', label: '部門 B seed user', userId: 'u-b', dept: 'B' },
]

/** Fixed "now" so relative times in the demo are stable. */
export const NOW = new Date('2026-12-04T15:00:00+08:00')

export const APPROVAL_SYSTEM_URL = 'https://signoff.example.internal/requests'

export function personName(id: string) {
  return people.find((p) => p.id === id)?.name ?? id
}

export function person(id: string) {
  return people.find((p) => p.id === id)
}

export function deptOf(id: DeptId) {
  return departments.find((d) => d.id === id)!
}
