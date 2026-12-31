import { AgentsPageShell } from "@/components/agents/agents-page-shell"
import { AssignmentDetail } from "@/components/agents/assignment-detail"

export default async function AgentAssignmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <AgentsPageShell title="Assignment" crumb="Assignment">
      <AssignmentDetail id={id} />
    </AgentsPageShell>
  )
}
