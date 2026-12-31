"use client"

import Link from "next/link"
import { Warehouse } from "lucide-react"

import { useWarehouses } from "@/hooks/use-warehouses"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"

export function WarehousesList() {
  const { data } = useWarehouses()

  if (data.warehouses.length === 0) {
    return (
      <EmptyState
        icon={Warehouse}
        title="No warehouses yet"
        description="Create a warehouse to start receiving and tracking inventory."
        action={
          <Button render={<Link href="/dashboard/warehouses/new" />} nativeButton={false}>
            New warehouse
          </Button>
        }
      />
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data.warehouses.map((w) => (
        <Link key={w.id} href={`/dashboard/warehouses/${w.id}`} className="block">
          <div className="space-y-2 rounded-2xl border border-border bg-card p-4 transition-shadow hover:shadow-md">
            <p className="font-semibold text-ink">{w.name}</p>
            <p className="text-sm text-ink-muted">{w.address ?? w.country ?? "No address on file"}</p>
            <p className="text-xs text-ink-faint">{w.zones.length} zone(s), {w.zones.reduce((n, z) => n + z.bins.length, 0)} bin(s)</p>
          </div>
        </Link>
      ))}
    </div>
  )
}
