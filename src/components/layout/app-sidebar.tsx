import { Link, useLocation } from '@tanstack/react-router'
import { deptOf, personName } from '@/data/people'
import { needsAction, roleInfo } from '@/lib/domain'
import { useApp } from '@/stores/app-store'
import { useLayout } from '@/context/layout-provider'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import { SidebarDemo } from '@/components/agp/demo-controls'
import { sidebarData } from './data/sidebar-data'

function useMyActionCount() {
  const role = useApp((s) => s.role)
  const requests = useApp((s) => s.requests)
  const me = roleInfo(role).userId
  // things that need *me*: approved (press publish) or rejected (fix and resubmit)
  return requests.filter((r) => r.submittedBy === me && needsAction(r, requests)).length
}

export function AppSidebar() {
  const { collapsible, variant } = useLayout()
  const pathname = useLocation({ select: (l) => l.pathname })
  const role = useApp((s) => s.role)
  const info = roleInfo(role)
  const actionCount = useMyActionCount()

  const isActive = (url: string) => (url === '/' ? pathname === '/' : pathname === url || pathname.startsWith(`${url}/`))

  return (
    <Sidebar collapsible={collapsible} variant={variant}>
      <SidebarHeader>
        <Link to='/' className='flex h-10 items-center gap-2 rounded-md px-2 text-sidebar-foreground group-data-[collapsible=icon]:px-0'>
          <LogoMark />
          <span className='text-base font-semibold group-data-[collapsible=icon]:hidden'>agpgui</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {sidebarData.navGroups.map((g) => (
          <SidebarGroup key={g.title}>
            <SidebarGroupLabel className='text-sidebar-muted'>{g.title}</SidebarGroupLabel>
            <SidebarMenu>
              {g.items.map((item) => {
                const url = item.url as string
                return (
                  <SidebarMenuItem key={url}>
                    <SidebarMenuButton asChild isActive={isActive(url)} tooltip={item.title}>
                      <Link to={url}>
                        {item.icon && <item.icon aria-hidden />}
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    {url === '/requests' && actionCount > 0 && (
                      <SidebarMenuBadge
                        aria-label={`${actionCount} 件需要你處理`}
                        className='rounded-sm bg-sidebar-primary text-sidebar-primary-foreground tabular-nums'
                      >
                        {actionCount}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarDemo name={personName(info.userId)} sub={info.dept ? `${deptOf(info.dept).name} · seed user` : '平台管理員'} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

function LogoMark() {
  // golden → fork: one trunk, two branches
  return (
    <svg viewBox='0 0 24 24' className='size-6 shrink-0 text-sidebar-primary' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' aria-hidden>
      <circle cx='6' cy='5' r='2.2' />
      <path d='M6 7.5v9' />
      <path d='M6 11c0 3 3 3.5 6 3.5h2' />
      <circle cx='17' cy='14.5' r='2.2' />
      <circle cx='6' cy='19' r='2.2' />
    </svg>
  )
}
