import { createFileRoute } from '@tanstack/react-router'
import { ProfileList } from '@/features/profile/list'

export const Route = createFileRoute('/_authenticated/profiles/')({
  component: ProfileList,
})
