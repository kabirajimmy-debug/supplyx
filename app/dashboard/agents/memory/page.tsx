import { AgentsPageShell } from "@/components/agents/agents-page-shell"
import { MemoryManager } from "@/components/agents/memory-manager"

export default function AgentMemoryPage() {
  return (
    <AgentsPageShell title="Agent Memory" crumb="Memory">
      <MemoryManager />
    </AgentsPageShell>
  )
}
