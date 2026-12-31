"use client"

import Link from "next/link"
import { toast } from "sonner"
import { Plus, Trash2, Route } from "lucide-react"

import { useRoutings, useDeleteRouting, type RoutingListItem } from "@/hooks/use-manufacturing"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/empty-state"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"

export function RoutingsList() {
  const { data } = useRoutings()
  const deleteMutation = useDeleteRouting()

  async function handleDelete(id: string) {
    try {
      await deleteMutation.mutateAsync(id)
      toast.success("Routing removed")
    } catch {
      toast.error("Couldn't remove routing — it may be in use by a production order")
    }
  }

  if (data.routings.length === 0) {
    return (
      <EmptyState
        icon={Route}
        title="No routings yet"
        description="A routing lists the operations (and work centers) needed to build a product — production orders can generate their operation list from one automatically."
        action={
          <Button render={<Link href="/dashboard/manufacturing/routings/new" />} nativeButton={false}>
            <Plus className="size-4" /> New routing
          </Button>
        }
      />
    )
  }

  const columns: SheetColumn<RoutingListItem>[] = [
    { key: "name", label: "Routing" },
    { key: "product", label: "Product", render: (r) => `${r.product.sku} — ${r.product.name}` },
    { key: "steps", label: "Steps", render: (r) => r.steps.map((s) => s.workCenter.name).join(" → ") },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <Button size="icon-sm" variant="ghost" onClick={() => handleDelete(r.id)} disabled={deleteMutation.isPending}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button render={<Link href="/dashboard/manufacturing/routings/new" />} nativeButton={false}>
          <Plus className="size-4" /> New routing
        </Button>
      </div>
      <SheetTable columns={columns} rows={data.routings} getRowKey={(r) => r.id} />
    </div>
  )
}
