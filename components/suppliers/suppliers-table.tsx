"use client"

import Link from "next/link"
import { Truck } from "lucide-react"

import { useSuppliers } from "@/hooks/use-suppliers"
import { DataTable } from "@/components/data-table"
import { supplierColumns } from "@/components/suppliers/supplier-columns"
import { EmptyState } from "@/components/empty-state"
import { ExportButtons } from "@/components/export-buttons"
import { Button } from "@/components/ui/button"

export function SuppliersTable() {
  const { data } = useSuppliers({ pageSize: 200 })

  if (data.suppliers.length === 0) {
    return (
      <EmptyState
        icon={Truck}
        title="No suppliers yet"
        description="Add your first supplier to start tracking sourcing, onboarding, and performance."
        action={
          <Button render={<Link href="/dashboard/suppliers/new" />} nativeButton={false}>
            Add supplier
          </Button>
        }
      />
    )
  }

  const exportRows = data.suppliers.map((s) => ({
    Name: s.name,
    Country: s.country,
    Status: s.status,
    Quality: s.qualityScore,
    Delivery: s.deliveryScore,
    Risk: s.riskScore,
  }))

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <ExportButtons
          title="Suppliers"
          filename="suppliers"
          rows={exportRows}
          columns={[
            { key: "Name", label: "Name" },
            { key: "Country", label: "Country" },
            { key: "Status", label: "Status" },
            { key: "Quality", label: "Quality" },
            { key: "Delivery", label: "Delivery" },
            { key: "Risk", label: "Risk" },
          ]}
        />
      </div>
      <DataTable columns={supplierColumns} data={data.suppliers} searchPlaceholder="Search suppliers..." />
    </div>
  )
}
