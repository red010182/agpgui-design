import { createFileRoute } from '@tanstack/react-router'
import { ChatroomDetail } from '@/features/chatroom'

export const Route = createFileRoute('/_authenticated/chatrooms/$chatroomId')({
  validateSearch: (s: Record<string, unknown>): { run?: number } => ({ run: Number(s.run) > 0 ? Number(s.run) : undefined }),
  component: RouteComponent,
})

function RouteComponent() {
  const { chatroomId } = Route.useParams()
  const { run } = Route.useSearch()
  return <ChatroomDetail chatroomId={chatroomId} run={run} />
}
