import { Waypoints } from "lucide-react"
import { cn } from "@/lib/utils"

export function BrandMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <div
      className={cn("flex shrink-0 items-center justify-center rounded-xl bg-brand text-white", className)}
      style={{ width: size, height: size }}
    >
      <Waypoints className="size-[55%]" strokeWidth={2} />
    </div>
  )
}
