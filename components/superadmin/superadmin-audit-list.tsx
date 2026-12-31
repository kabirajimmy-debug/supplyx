"use client"

import { ScrollText } from "lucide-react"

import { useSuperAdminAudit } from "@/hooks/use-superadmin-audit"
import { EmptyState } from "@/components/empty-state"

export function SuperAdminAuditList() {
  const { data } = useSuperAdminAudit()

  if (data.logs.length === 0) {
    return <EmptyState icon={ScrollText} title="No platform activity yet" description="Actions across every organisation will show up here as they happen." />
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Timestamp</th>
            <th className="px-4 py-3">Organisation</th>
            <th className="px-4 py-3">Actor</th>
            <th className="px-4 py-3">Action</th>
          </tr>
        </thead>
        <tbody>
          {data.logs.map((entry) => (
            <tr key={entry.id} className="border-b border-border last:border-0">
              <td className="px-4 py-3 whitespace-nowrap text-ink-muted tabular-nums">{new Date(entry.createdAt).toLocaleString()}</td>
              <td className="px-4 py-3 font-medium text-ink">{entry.orgName}</td>
              <td className="px-4 py-3 text-ink-muted">{entry.userName}</td>
              <td className="px-4 py-3 text-ink">
                {entry.action.replaceAll("_", " ")} {entry.entityType.toLowerCase()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
