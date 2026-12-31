import { AgentsPageShell } from "@/components/agents/agents-page-shell"
import { AssignmentsList } from "@/components/agents/assignments-list"
import { NewAssignmentDialog } from "@/components/agents/new-assignment-dialog"

export default function AgentAssignmentsPage() {
  return (
    <AgentsPageShell title="Assignments" crumb="Assignments" actions={<NewAssignmentDialog />}>
      <AssignmentsList />
    </AgentsPageShell>
  )
}
