import { createFileRoute } from '@tanstack/react-router'
import { GoldenDetail } from '@/features/goldens/detail'

export const Route = createFileRoute('/_authenticated/goldens/$goldenId')({
  component: RouteComponent,
})

function RouteComponent() {
  const { goldenId } = Route.useParams()
  return <GoldenDetail goldenId={goldenId} />
}
