import { AgentsPageShell } from "@/components/agents/agents-page-shell"
import { SourcingMap } from "@/components/agents/sourcing-map"

export default function GlobalSourcingMapPage() {
  return (
    <AgentsPageShell
      title="Global Sourcing Map"
      description="Suppliers discovered by your agents, with sources — verified, unverified and approximate locations clearly marked."
      crumb="Global Sourcing Map"
    >
      <SourcingMap />
    </AgentsPageShell>
  )
}
