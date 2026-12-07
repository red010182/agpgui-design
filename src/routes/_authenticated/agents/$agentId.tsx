import { createFileRoute } from '@tanstack/react-router'
import { AgentDetail } from '@/features/agents'

export const Route = createFileRoute('/_authenticated/agents/$agentId')({
  component: RouteComponent,
})

function RouteComponent() {
  const { agentId } = Route.useParams()
  return <AgentDetail agentId={agentId} />
}
