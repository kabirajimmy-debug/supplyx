import { AgentsPageShell } from "@/components/agents/agents-page-shell"
import { ReportsList } from "@/components/agents/reports-list"

export default function AgentReportsPage() {
  return (
    <AgentsPageShell title="Agent Reports" crumb="Reports">
      <ReportsList />
    </AgentsPageShell>
  )
}
