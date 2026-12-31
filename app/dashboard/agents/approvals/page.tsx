import { AgentsPageShell } from "@/components/agents/agents-page-shell"
import { ApprovalsQueue } from "@/components/agents/approvals-queue"

export default function AgentApprovalsPage() {
  return (
    <AgentsPageShell title="Approvals" description="Actions your agents have requested — nothing runs until a person approves it." crumb="Approvals">
      <ApprovalsQueue />
    </AgentsPageShell>
  )
}
