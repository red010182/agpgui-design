import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'

export function TopBar() {
  return (
    <header className='sticky top-0 z-40 flex h-12 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur-sm supports-[backdrop-filter]:bg-background/85'>
      <SidebarTrigger variant='ghost' aria-label='收合側欄' />
      <Separator orientation='vertical' className='h-5' />
      <Search className='sm:w-56 lg:w-72' />
      <div className='ms-auto flex items-center gap-2'>
        <ThemeSwitch />
      </div>
    </header>
  )
}
