import { createFileRoute } from '@tanstack/react-router'
import { GoldenCreate } from '@/features/goldens/create'

export const Route = createFileRoute('/_authenticated/goldens/new')({
  component: GoldenCreate,
})
