import { createFileRoute } from '@tanstack/react-router'
import { MyRequests } from '@/features/requests'

export const Route = createFileRoute('/_authenticated/requests/')({
  component: MyRequests,
})
