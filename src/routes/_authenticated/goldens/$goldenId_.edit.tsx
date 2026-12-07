import { createFileRoute } from '@tanstack/react-router'
import { GoldenEdit } from '@/features/goldens/edit'

export const Route = createFileRoute('/_authenticated/goldens/$goldenId_/edit')({
  component: RouteComponent,
})

function RouteComponent() {
  const { goldenId } = Route.useParams()
  return <GoldenEdit key={goldenId} goldenId={goldenId} />
}
