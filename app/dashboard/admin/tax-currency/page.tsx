import { PageHeader } from "@/components/dashboard/page-header"
import { ExchangeRatesPanel, TaxRatesPanel } from "@/components/admin/tax-currency-settings"

export default function TaxCurrencyPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Tax & Currency"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Administration" }, { label: "Tax & Currency" }]}
      />
      <div className="space-y-6 p-4 md:p-6">
        <TaxRatesPanel />
        <ExchangeRatesPanel />
      </div>
    </div>
  )
}
