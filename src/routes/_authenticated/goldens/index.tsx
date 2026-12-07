import { createFileRoute } from '@tanstack/react-router'
import { GoldenList } from '@/features/goldens/list'

export const Route = createFileRoute('/_authenticated/goldens/')({
  component: GoldenList,
})
