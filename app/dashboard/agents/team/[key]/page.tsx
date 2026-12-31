import { AgentsPageShell } from "@/components/agents/agents-page-shell"
import { AgentProfile } from "@/components/agents/agent-profile"

export default async function AgentProfilePage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  return (
    <AgentsPageShell title="Agent profile" crumb="Agent profile">
      <AgentProfile agentKey={key} />
    </AgentsPageShell>
  )
}
