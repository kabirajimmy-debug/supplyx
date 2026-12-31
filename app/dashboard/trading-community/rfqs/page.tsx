import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { CommunityRfqsBrowse } from "@/components/trading-community/community-rfqs-browse"
import { Button } from "@/components/ui/button"

export default function TradingCommunityRfqsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Community RFQs"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Trading Community", href: "/dashboard/trading-community" },
          { label: "Community RFQs" },
        ]}
        actions={
          <Button variant="outline" size="sm" render={<Link href="/dashboard/trading-community/quotations" />} nativeButton={false}>
            My Quotations
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <CommunityRfqsBrowse />
      </div>
    </div>
  )
}
