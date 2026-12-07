import { createFileRoute } from '@tanstack/react-router'
import { ProfileEdit } from '@/features/profile/edit'

export const Route = createFileRoute('/_authenticated/profiles/$profileId_/edit')({
  component: RouteComponent,
})

function RouteComponent() {
  const { profileId } = Route.useParams()
  return <ProfileEdit key={profileId} profileId={profileId} />
}
