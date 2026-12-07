import { createFileRoute } from '@tanstack/react-router'
import { ForkWizard } from '@/features/goldens/fork'

export const Route = createFileRoute('/_authenticated/goldens/$goldenId_/fork')({
  component: RouteComponent,
})

function RouteComponent() {
  const { goldenId } = Route.useParams()
  return <ForkWizard key={goldenId} goldenId={goldenId} />
}
