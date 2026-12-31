import { cn } from "@/lib/utils"

export type StatusTone = "success" | "warning" | "danger" | "info" | "faint" | "brand" | "special" | "maroon"

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "bg-success-tint text-success",
  warning: "bg-warning-tint text-warning",
  danger: "bg-danger-tint text-danger",
  info: "bg-info-tint text-info",
  faint: "bg-muted text-ink-faint",
  brand: "bg-brand text-white",
  special: "bg-special-tint text-special",
  maroon: "bg-maroon-tint text-maroon",
}

export function StatusBadge({ label, tone, className }: { label: string; tone: StatusTone; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
    >
      {label}
    </span>
  )
}
