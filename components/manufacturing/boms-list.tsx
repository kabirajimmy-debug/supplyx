"use client"

import Link from "next/link"
import { Layers } from "lucide-react"

import { useBoms } from "@/hooks/use-manufacturing"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"

export function BomsList() {
  const { data } = useBoms()

  if (data.boms.length === 0) {
    return (
      <EmptyState
        icon={Layers}
        title="No BOMs yet"
        description="Define a bill of materials before creating production orders."
        action={
          <Button render={<Link href="/dashboard/manufacturing/boms/new" />} nativeButton={false}>
            New BOM
          </Button>
        }
      />
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data.boms.map((bom) => (
        <div key={bom.id} className="space-y-2 rounded-2xl border border-border bg-card p-4">
          <p className="font-semibold text-ink">
            {bom.product.name} <span className="text-xs font-normal text-ink-faint">v{bom.version}</span>
          </p>
          <ul className="space-y-1 text-sm text-ink-muted">
            {bom.components.map((c) => (
              <li key={c.id}>
                {c.qtyPer} {c.uom} × {c.componentProduct.name} ({c.componentProduct.sku})
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
