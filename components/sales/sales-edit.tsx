"use client"

import { useCustomer, useSalesInvoice, useSalesOrder } from "@/hooks/use-sales"
import { CustomerForm } from "@/components/sales/customer-form"
import { SalesOrderForm } from "@/components/sales/sales-order-form"
import { SalesInvoiceForm } from "@/components/sales/sales-invoice-form"

export function CustomerEdit({ id }: { id: string }) {
  const { data } = useCustomer(id)
  return <CustomerForm customer={data} />
}

export function SalesOrderEdit({ id }: { id: string }) {
  const { data } = useSalesOrder(id)
  if (!["DRAFT", "CONFIRMED"].includes(data.status)) return <p className="text-sm text-ink-muted">A shipped, invoiced or cancelled order can&apos;t be edited.</p>
  return <SalesOrderForm order={data} />
}

export function SalesInvoiceEdit({ id }: { id: string }) {
  const { data } = useSalesInvoice(id)
  if (data.status !== "DRAFT") return <p className="text-sm text-ink-muted">Issued invoices can&apos;t be edited. Issue a credit note instead.</p>
  return <SalesInvoiceForm invoice={data} />
}
