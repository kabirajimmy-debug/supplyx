"use client"

import type { ColumnDef } from "@tanstack/react-table"
import Link from "next/link"

import { StatusBadge } from "@/components/status-badge"
import type { DirectoryProfile } from "@/hooks/use-trading-community"

const VERIFICATION_TONE = {
  PENDING: "faint",
  UNDER_REVIEW: "info",
  VERIFIED: "success",
  REJECTED: "danger",
  SUSPENDED: "danger",
} as const

const COMPANY_TYPE_LABELS: Record<string, string> = {
  manufacturer: "Manufacturer",
  supplier: "Supplier",
  distributor: "Distributor",
  buyer: "Buyer",
  logistics: "Logistics provider",
  customs: "Customs broker",
  service: "Service provider",
}

export const directoryColumns: ColumnDef<DirectoryProfile>[] = [
  {
    accessorKey: "displayName",
    header: "Company",
    cell: ({ row }) => (
      <Link href={`/dashboard/trading-community/directory/${row.original.orgId}`} className="font-medium text-ink hover:text-brand">
        {row.original.displayName}
      </Link>
    ),
  },
  {
    accessorKey: "companyType",
    header: "Type",
    cell: ({ row }) => COMPANY_TYPE_LABELS[row.original.companyType] ?? row.original.companyType,
  },
  {
    id: "country",
    header: "Country",
    cell: ({ row }) => row.original.org.country ?? "—",
  },
  {
    id: "countriesServed",
    header: "Countries served",
    cell: ({ row }) => (
      <span className="text-ink-muted">
        {row.original.countriesServed.length > 0 ? row.original.countriesServed.slice(0, 3).join(", ") : "—"}
        {row.original.countriesServed.length > 3 ? ` +${row.original.countriesServed.length - 3}` : ""}
      </span>
    ),
  },
  {
    accessorKey: "verificationStatus",
    header: "Verification",
    cell: ({ row }) => <StatusBadge label={row.original.verificationStatus} tone={VERIFICATION_TONE[row.original.verificationStatus]} />,
  },
]
