"use client"

import { useState } from "react"
import Link from "next/link"
import { Loader2, ShoppingBag } from "lucide-react"

import { useMarketplaceBrowse } from "@/hooks/use-trading-community"
import { EmptyState } from "@/components/empty-state"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"

export function MarketplaceBrowse() {
  const [q, setQ] = useState("")
  const { data, isLoading, isFetching } = useMarketplaceBrowse(q.trim() || undefined)
  const listings = data?.listings ?? []

  return (
    <div className="space-y-4">
      <div className="relative w-full max-w-sm">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products, SKUs..." />
        {isFetching && <Loader2 className="absolute right-2 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink-faint" />}
      </div>

      {isLoading ? (
        <p className="text-sm text-ink-faint">Loading marketplace...</p>
      ) : listings.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No listings found"
          description="No published products match this search yet. Try a different term, or check back as more companies publish to the marketplace."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => (
            <Link key={listing.id} href={`/dashboard/trading-community/marketplace/${listing.id}`}>
              <Card className="h-full transition-colors hover:border-brand">
                <CardContent className="space-y-2 p-4">
                  <p className="font-medium text-ink">{listing.product.name}</p>
                  <p className="text-xs text-ink-faint">{listing.product.sku}</p>
                  <p className="text-sm text-ink-muted">
                    {listing.org.name}
                    {listing.org.country ? ` · ${listing.org.country}` : ""}
                  </p>
                  {(listing.priceMin || listing.priceMax) && (
                    <p className="text-sm font-medium text-ink">
                      {listing.currency ?? ""} {listing.priceMin ?? "?"}–{listing.priceMax ?? "?"}
                    </p>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
