"use client"

import { useSupplierInvoice } from "@/hooks/use-finance"
import { SupplierInvoiceForm } from "@/components/finance/supplier-invoice-form"

export function SupplierInvoiceEdit({ id }: { id: string }) {
  const { data: invoice } = useSupplierInvoice(id)
  if (invoice.payments.length > 0 || !["PENDING", "MATCHED", "MISMATCHED"].includes(invoice.status)) {
    return <p className="text-sm text-ink-muted">This invoice has payments or is cancelled, so it can no longer be edited.</p>
  }
  return <SupplierInvoiceForm invoice={invoice} />
}
