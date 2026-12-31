import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

export interface ActivityEntry {
  id: string
  actorName: string | null
  action: string
  entityType: string
  createdAt: Date
}

/**
 * "Global Supply Chain Activity" — the live audit-log feed, timestamp-first
 * per the control-tower brief. Same real AuditLog data the old inline
 * "Recent activity" card used, just pulled out as its own reusable component.
 */
export function ActivityFeed({ entries }: { entries: ActivityEntry[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Global Supply Chain Activity</CardTitle>
        <CardDescription>Live from the audit trail — every mutation in this app is logged here.</CardDescription>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-faint">
            No activity yet. Actions across every module will show up here as they happen.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="w-36 shrink-0 tabular-nums text-xs text-ink-muted">{entry.createdAt.toLocaleString()}</span>
                <span className="min-w-0 truncate text-ink">
                  <span className="font-medium">{entry.actorName ?? "System"}</span> {entry.action} {entry.entityType.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
