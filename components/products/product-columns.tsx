"use client"

import type { ColumnDef } from "@tanstack/react-table"
import Link from "next/link"

import { SortableColumn } from "@/components/column-helpers"
import { StatusBadge } from "@/components/status-badge"
import { PRODUCT_STATUS_CONFIG } from "@/lib/status-config"
import type { ProductListItem } from "@/hooks/use-products"

export const productColumns: ColumnDef<ProductListItem>[] = [
  {
    accessorKey: "sku",
    header: ({ column }) => <SortableColumn column={column} title="SKU" />,
    cell: ({ row }) => (
      <Link href={`/dashboard/products/${row.original.id}`} className="font-medium text-ink hover:text-brand">
        {row.original.sku}
      </Link>
    ),
  },
  {
    accessorKey: "name",
    header: "Name",
  },
  {
    id: "category",
    header: "Category",
    cell: ({ row }) => <span className="text-ink-muted">{row.original.category?.name ?? "—"}</span>,
  },
  {
    id: "supplier",
    header: "Supplier",
    cell: ({ row }) => <span className="text-ink-muted">{row.original.supplier?.name ?? "—"}</span>,
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const config = PRODUCT_STATUS_CONFIG[row.original.status] ?? { label: row.original.status, tone: "faint" as const }
      return <StatusBadge label={config.label} tone={config.tone} />
    },
  },
  {
    accessorKey: "sellingPrice",
    header: ({ column }) => <SortableColumn column={column} title="Price" />,
    cell: ({ row }) => (
      <span className="tabular-nums">{row.original.sellingPrice ? Number(row.original.sellingPrice).toFixed(2) : "—"}</span>
    ),
  },
]
