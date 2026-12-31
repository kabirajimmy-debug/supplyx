"use client"

import Link from "next/link"
import { Building2 } from "lucide-react"

import { useMarketplaceListing } from "@/hooks/use-trading-community"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export function MarketplaceListingView({ id }: { id: string }) {
  const { data: listing } = useMarketplaceListing(id)

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{listing.product.name}</CardTitle>
          <p className="text-sm text-ink-faint">{listing.product.sku}</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {listing.product.description && <p className="text-sm text-ink-muted">{listing.product.description}</p>}
          <div className="grid gap-3 sm:grid-cols-2 text-sm">
            {(listing.priceMin || listing.priceMax) && (
              <div>
                <p className="text-ink-faint">Price range</p>
                <p className="font-medium text-ink">
                  {listing.currency ?? ""} {listing.priceMin ?? "?"}–{listing.priceMax ?? "?"}
                </p>
              </div>
            )}
            {listing.availableQty && (
              <div>
                <p className="text-ink-faint">Available quantity</p>
                <p className="font-medium text-ink">
                  {listing.availableQty} {listing.product.uom}
                </p>
              </div>
            )}
            {listing.product.hsCode && (
              <div>
                <p className="text-ink-faint">HS code</p>
                <p className="font-medium text-ink">{listing.product.hsCode}</p>
              </div>
            )}
            {listing.product.countryOfOrigin && (
              <div>
                <p className="text-ink-faint">Country of origin</p>
                <p className="font-medium text-ink">{listing.product.countryOfOrigin}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base inline-flex items-center gap-2">
            <Building2 className="size-4" /> Supplied by
          </CardTitle>
          <Button variant="outline" size="sm" render={<Link href={`/dashboard/trading-community/directory/${listing.orgId}`} />} nativeButton={false}>
            View company profile
          </Button>
        </CardHeader>
        <CardContent>
          <p className="font-medium text-ink">{listing.org.name}</p>
          {listing.org.country && <p className="text-sm text-ink-muted">{listing.org.country}</p>}
        </CardContent>
      </Card>
    </div>
  )
}
