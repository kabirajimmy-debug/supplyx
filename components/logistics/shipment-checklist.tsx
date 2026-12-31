import { CheckCircle2, Circle, CircleDot } from "lucide-react"
import { SHIPMENT_STATUS_PIPELINE } from "@/lib/providers/carrier-provider"
import { SHIPMENT_STATUS_CONFIG } from "@/lib/status-config"
import { cn } from "@/lib/utils"

interface MilestoneRecord {
  status: string
  location: string | null
  createdAt: string
  recordedBy?: { name: string } | null
}

/** Every stage in the pipeline, not just the ones reached yet — done/current/pending, matching each stage to its real milestone record where one exists. */
export function ShipmentChecklist({ status, milestones }: { status: string; milestones: MilestoneRecord[] }) {
  const currentIndex = SHIPMENT_STATUS_PIPELINE.indexOf(status as (typeof SHIPMENT_STATUS_PIPELINE)[number])
  const byStatus = new Map(milestones.map((m) => [m.status, m]))

  return (
    <ul className="space-y-0">
      {SHIPMENT_STATUS_PIPELINE.map((stage, i) => {
        const record = byStatus.get(stage)
        const isDone = i < currentIndex || (i === currentIndex && !!record)
        const isCurrent = i === currentIndex
        const label = SHIPMENT_STATUS_CONFIG[stage]?.label ?? stage.replaceAll("_", " ")

        return (
          <li key={stage} className="flex gap-3">
            <div className="flex flex-col items-center">
              {isDone ? (
                <CheckCircle2 className="size-5 text-success" />
              ) : isCurrent ? (
                <CircleDot className="size-5 text-warning" />
              ) : (
                <Circle className="size-5 text-ink-faint" />
              )}
              {i < SHIPMENT_STATUS_PIPELINE.length - 1 && (
                <div className={cn("my-0.5 h-6 w-0.5", isDone ? "bg-success" : "bg-border")} />
              )}
            </div>
            <div className="pb-4">
              <p className={cn("text-sm font-medium", isDone ? "text-ink" : isCurrent ? "text-warning" : "text-ink-faint")}>{label}</p>
              {record?.location && <p className="text-xs text-ink-muted">{record.location}</p>}
              {record && (
                <p className="text-xs text-ink-faint">
                  {new Date(record.createdAt).toLocaleString()}
                  {record.recordedBy && ` · ${record.recordedBy.name}`}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
