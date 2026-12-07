import { createFileRoute } from '@tanstack/react-router'
import { AgentList } from '@/features/agents'

export const Route = createFileRoute('/_authenticated/agents/')({
  component: AgentList,
})
