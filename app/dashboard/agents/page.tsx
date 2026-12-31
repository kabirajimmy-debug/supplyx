import { AgentsPageShell } from "@/components/agents/agents-page-shell"
import { CommandCentre } from "@/components/agents/command-centre"
import { NewAssignmentDialog } from "@/components/agents/new-assignment-dialog"

export default function AgentCommandCentrePage() {
  return (
    <AgentsPageShell
      title="SupplyX AI Agent Command Centre"
      description="Your workforce of specialised supply-chain agents — assign work, review findings, approve actions."
      actions={<NewAssignmentDialog />}
    >
      <CommandCentre />
    </AgentsPageShell>
  )
}
