"use client"

import Link from "next/link"
import { usePriceLists, usePriceList } from "@/hooks/use-price-lists"
import { useCompanyProfile } from "@/hooks/use-organization"
import { formatDate } from "@/lib/commerce"
import { Card, CardContent } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"
import { PriceListEditor } from "@/components/sales/price-list-editor"

export function PriceListsList() {
  const { data } = usePriceLists()
  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="px-4 py-2">Price list</th>
              <th className="px-4 py-2">Currency</th>
              <th className="px-4 py-2 text-right">Prices</th>
              <th className="px-4 py-2 text-right">Customers</th>
              <th className="px-4 py-2">Valid</th>
              <th className="px-4 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.priceLists.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                  No price lists yet. Customers pay each product&apos;s standard selling price.
                </td>
              </tr>
            )}
            {data.priceLists.map((l) => (
              <tr key={l.id} className="border-b border-border/60">
                <td className="px-4 py-2">
                  <Link href={`/dashboard/sales/price-lists/${l.id}`} className="font-medium text-brand hover:underline">
                    {l.name}
                  </Link>
                </td>
                <td className="px-4 py-2 text-ink">{l.currency}</td>
                <td className="px-4 py-2 text-right text-ink">{l._count.items}</td>
                <td className="px-4 py-2 text-right text-ink">{l._count.customers}</td>
                <td className="px-4 py-2 text-ink-muted">
                  {l.validFrom || l.validTo ? `${l.validFrom ? formatDate(l.validFrom) : "…"} – ${l.validTo ? formatDate(l.validTo) : "…"}` : "Always"}
                </td>
                <td className="px-4 py-2">{l.active ? <StatusBadge label="Active" tone="success" /> : <StatusBadge label="Inactive" tone="faint" />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}

export function EditPriceList({ id }: { id: string }) {
  const { data } = usePriceList(id)
  return <PriceListEditor key={data.id} list={data} />
}

export function NewPriceList() {
  const { data: org } = useCompanyProfile()
  return <PriceListEditor defaultCurrency={org?.currency} />
}
