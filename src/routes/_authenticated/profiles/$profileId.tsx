import { createFileRoute, redirect } from '@tanstack/react-router'
import { useApp } from '@/stores/app-store'
import { type ProfileTab, ProfileDetail } from '@/features/profile'

const valid: ProfileTab[] = ['settings', 'agent', 'versions', 'tests']

export const Route = createFileRoute('/_authenticated/profiles/$profileId')({
  validateSearch: (s: Record<string, unknown>): { tab?: ProfileTab | 'runs' } => ({
    tab: s.tab === 'runs' ? 'runs' : valid.includes(s.tab as ProfileTab) ? (s.tab as ProfileTab) : undefined,
  }),
  // the old 執行 tab moved to the agent page
  beforeLoad: ({ params, search }) => {
    if (search.tab !== 'runs') return
    const agent = useApp.getState().agents.find((a) => a.profileId === params.profileId && a.kind === 'prod')
    if (agent) throw redirect({ to: '/agents/$agentId', params: { agentId: agent.id } })
    throw redirect({ to: '/profiles/$profileId', params, search: {} })
  },
  component: ProfilePage,
})

function ProfilePage() {
  const { profileId } = Route.useParams()
  const { tab } = Route.useSearch()
  return <ProfileDetail profileId={profileId} tab={tab === 'runs' ? undefined : tab} />
}
