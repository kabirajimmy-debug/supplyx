"use client"

import type { ColumnDef } from "@tanstack/react-table"
import Link from "next/link"

import { SortableColumn } from "@/components/column-helpers"
import { StatusBadge } from "@/components/status-badge"
import { ORGANIZATION_STATUS_CONFIG } from "@/lib/status-config"
import type { SuperAdminOrgListItem } from "@/hooks/use-superadmin-organizations"

export const superAdminOrgColumns: ColumnDef<SuperAdminOrgListItem>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <SortableColumn column={column} title="Organisation" />,
    cell: ({ row }) => (
      <Link href={`/superadmin/organizations/${row.original.id}`} className="font-medium text-ink hover:text-brand">
        {row.original.name}
      </Link>
    ),
  },
  {
    accessorKey: "tenantCode",
    header: "Tenant ID",
    cell: ({ row }) => <span className="font-mono text-xs text-ink-muted">{row.original.tenantCode}</span>,
  },
  {
    accessorKey: "country",
    header: "Country",
    cell: ({ row }) => row.original.country ?? "—",
  },
  {
    id: "plan",
    header: "Plan",
    cell: ({ row }) => row.original.plan?.name ?? "—",
  },
  {
    accessorKey: "userCount",
    header: ({ column }) => <SortableColumn column={column} title="Users" />,
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const config = ORGANIZATION_STATUS_CONFIG[row.original.status] ?? { label: row.original.status, tone: "faint" as const }
      return <StatusBadge label={config.label} tone={config.tone} />
    },
  },
  {
    accessorKey: "createdAt",
    header: ({ column }) => <SortableColumn column={column} title="Created" />,
    cell: ({ row }) => new Date(row.original.createdAt).toLocaleDateString(),
  },
  {
    accessorKey: "lastActivity",
    header: "Last activity",
    cell: ({ row }) => (row.original.lastActivity ? new Date(row.original.lastActivity).toLocaleDateString() : "—"),
  },
]
