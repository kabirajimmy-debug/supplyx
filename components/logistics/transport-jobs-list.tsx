"use client"

import { useState } from "react"
import Link from "next/link"
import { Plus, Truck } from "lucide-react"

import { useTransportJobs } from "@/hooks/use-transport"
import { TransportJobWizard } from "@/components/logistics/transport-job-wizard"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"

const JOB_STATUS_TONE: Record<string, "faint" | "info" | "success" | "warning"> = {
  OPEN: "faint",
  QUOTED: "info",
  BOOKED: "success",
  IN_PROGRESS: "warning",
  COMPLETED: "success",
  CANCELLED: "faint",
}

export function TransportJobsList() {
  const { data } = useTransportJobs()
  const [showForm, setShowForm] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {!showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="size-4" /> Post transport job
          </Button>
        )}
      </div>
      {showForm && <TransportJobWizard onDone={() => setShowForm(false)} />}

      {data.jobs.length === 0 ? (
        <EmptyState icon={Truck} title="No transport jobs yet" description="Post a job and registered carriers can submit competing quotes." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-3">Job</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Required by</th>
                <th className="px-4 py-3">Quotes</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.jobs.map((j) => (
                <tr key={j.id} className="border-b border-border last:border-0 hover:bg-muted">
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/logistics/transport/${j.id}`} className="font-medium text-ink hover:underline">
                      {j.jobNumber ?? "Transport job"}
                    </Link>
                    <p className="text-xs text-ink-muted">{j.cargoDescription}</p>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{j.originLocation} &rarr; {j.destLocation}</td>
                  <td className="px-4 py-3 text-ink-muted">{j.requiredByDate ? new Date(j.requiredByDate).toLocaleDateString() : "—"}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-muted">{j.quotes.length}</td>
                  <td className="px-4 py-3">
                    <StatusBadge label={j.status.replaceAll("_", " ")} tone={JOB_STATUS_TONE[j.status] ?? "faint"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
