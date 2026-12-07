import { createFileRoute } from '@tanstack/react-router'
import { UpgradeWizard } from '@/features/profile/upgrade'

export const Route = createFileRoute('/_authenticated/profiles/$profileId_/upgrade')({
  component: RouteComponent,
})

function RouteComponent() {
  const { profileId } = Route.useParams()
  return <UpgradeWizard key={profileId} profileId={profileId} />
}
