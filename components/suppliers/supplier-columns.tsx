"use client"

import type { ColumnDef } from "@tanstack/react-table"
import Link from "next/link"

import { SortableColumn } from "@/components/column-helpers"
import { StatusBadge } from "@/components/status-badge"
import { SUPPLIER_STATUS_CONFIG } from "@/lib/status-config"
import type { SupplierListItem } from "@/hooks/use-suppliers"

export const supplierColumns: ColumnDef<SupplierListItem>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <SortableColumn column={column} title="Supplier" />,
    cell: ({ row }) => (
      <Link href={`/dashboard/suppliers/${row.original.id}`} className="font-medium text-ink hover:text-brand">
        {row.original.name}
      </Link>
    ),
  },
  {
    accessorKey: "country",
    header: "Country",
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const config = SUPPLIER_STATUS_CONFIG[row.original.status] ?? { label: row.original.status, tone: "faint" as const }
      return <StatusBadge label={config.label} tone={config.tone} />
    },
  },
  {
    id: "contacts",
    header: "Primary contact",
    cell: ({ row }) => {
      const primary = row.original.contacts.find((c) => c.isPrimary) ?? row.original.contacts[0]
      return <span className="text-ink-muted">{primary?.name ?? "—"}</span>
    },
  },
  {
    accessorKey: "qualityScore",
    header: ({ column }) => <SortableColumn column={column} title="Quality" />,
    cell: ({ row }) => <span>{row.original.qualityScore}</span>,
  },
  {
    accessorKey: "deliveryScore",
    header: ({ column }) => <SortableColumn column={column} title="Delivery" />,
    cell: ({ row }) => <span>{row.original.deliveryScore}</span>,
  },
  {
    id: "products",
    header: "Products",
    cell: ({ row }) => <span className="text-ink-muted">{row.original._count.products}</span>,
  },
]
