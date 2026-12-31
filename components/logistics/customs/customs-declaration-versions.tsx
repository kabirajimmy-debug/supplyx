"use client"

import Link from "next/link"

import { useDeclarationVersions } from "@/hooks/use-customs-declarations"
import { CUSTOMS_DECLARATION_STATUS_CONFIG } from "@/lib/status-config"
import { StatusBadge } from "@/components/status-badge"

export function CustomsDeclarationVersions({ id }: { id: string }) {
  const { data } = useDeclarationVersions(id)

  if (data.versions.length <= 1) {
    return <p className="text-sm text-ink-muted">No amendments yet.</p>
  }

  const sorted = [...data.versions].sort((a, b) => b.version - a.version)

  return (
    <div className="space-y-2">
      {sorted.map((v) => {
        const statusConfig = CUSTOMS_DECLARATION_STATUS_CONFIG[v.status] ?? { label: v.status, tone: "faint" as const }
        return (
          <Link
            key={v.id}
            href={`/dashboard/logistics/customs/declarations/${v.id}`}
            className="flex flex-col gap-1.5 rounded-xl border border-border p-3 text-sm transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-ink">Version {v.version}</span>
              {v.isCurrentVersion && <StatusBadge label="Current" tone="brand" />}
              <StatusBadge label={statusConfig.label} tone={statusConfig.tone} />
              {v.amendmentReason && <span className="text-xs text-ink-muted">{v.amendmentReason}</span>}
            </div>
            <span className="text-xs text-ink-muted">{new Date(v.createdAt).toLocaleDateString()}</span>
          </Link>
        )
      })}
    </div>
  )
}
