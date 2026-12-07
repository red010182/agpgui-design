import { Bot, FileClock, GitFork, Layers, LayoutDashboard } from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  navGroups: [
    {
      title: '工作',
      items: [
        { title: '總覽', url: '/', icon: LayoutDashboard },
        { title: 'Agents', url: '/agents', icon: Bot },
        { title: 'Agent Profiles', url: '/profiles', icon: GitFork },
        { title: '我的申請', url: '/requests', icon: FileClock },
      ],
    },
    {
      title: '管理',
      items: [
        { title: 'Golden Profiles', url: '/goldens', icon: Layers },
      ],
    },
  ],
}
