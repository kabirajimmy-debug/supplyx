import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { MarketplaceBrowse } from "@/components/trading-community/marketplace-browse"
import { Button } from "@/components/ui/button"

export default function TradingCommunityMarketplacePage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Product Marketplace"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Trading Community", href: "/dashboard/trading-community" },
          { label: "Product Marketplace" },
        ]}
        actions={
          <Button variant="outline" size="sm" render={<Link href="/dashboard/trading-community/listings" />} nativeButton={false}>
            My Listings
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <MarketplaceBrowse />
      </div>
    </div>
  )
}
