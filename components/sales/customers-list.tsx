"use client"

import Link from "next/link"
import { Users } from "lucide-react"

import { useCustomers } from "@/hooks/use-sales"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { paymentTermsLabel } from "@/lib/commerce"

const STATUS: Record<string, { label: string; tone: "success" | "warning" | "faint" }> = {
  ACTIVE: { label: "Active", tone: "success" },
  ON_HOLD: { label: "On hold", tone: "warning" },
  INACTIVE: { label: "Inactive", tone: "faint" },
}

export function CustomersList() {
  const { data } = useCustomers()
  if (data.customers.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No customers yet"
        description="Add the companies you sell to, with their tax IDs, terms and credit limits."
        action={
          <Button render={<Link href="/dashboard/sales/customers/new" />} nativeButton={false}>
            New customer
          </Button>
        }
      />
    )
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Customer</th>
            <th className="px-4 py-3">Country</th>
            <th className="px-4 py-3">Tax ID</th>
            <th className="px-4 py-3">Terms</th>
            <th className="px-4 py-3 text-right">Credit limit</th>
            <th className="px-4 py-3 text-right">Orders</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {data.customers.map((c) => {
            const s = STATUS[c.status] ?? STATUS.ACTIVE
            return (
              <tr key={c.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link href={`/dashboard/sales/customers/${c.id}`} className="font-medium text-ink hover:text-brand">
                    {c.name}
                  </Link>
                  {c.code && <span className="block text-xs text-ink-faint">{c.code}</span>}
                </td>
                <td className="px-4 py-3 text-ink-muted">{[c.city, c.country].filter(Boolean).join(", ")}</td>
                <td className="px-4 py-3 text-ink-muted">{c.taxId ?? "—"}</td>
                <td className="px-4 py-3 text-ink-muted">{paymentTermsLabel(c.paymentTerms) ?? "—"}</td>
                <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{c.creditLimit ? Number(c.creditLimit).toLocaleString() : "—"}</td>
                <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{c._count?.salesOrders ?? 0}</td>
                <td className="px-4 py-3">
                  <StatusBadge label={s.label} tone={s.tone} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
