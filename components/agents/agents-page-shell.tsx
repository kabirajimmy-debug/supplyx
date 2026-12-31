import { Suspense, type ReactNode } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { AgentsSubnav } from "@/components/agents/agent-ui"

export function AgentsPageShell({
  title,
  description,
  crumb,
  actions,
  children,
}: {
  title: string
  description?: string
  crumb?: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title={title}
        description={description}
        actions={actions}
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "AI Agents", href: "/dashboard/agents" }, ...(crumb ? [{ label: crumb }] : [])]}
      />
      <AgentsSubnav />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>{children}</Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
