"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/status-badge"
import { formatDate, formatMoney } from "@/lib/commerce"

interface PortalPo {
  id: string
  poNumber: string
  status: string
  currency: string
  createdAt: string
  requestedDeliveryDate: string | null
  promisedDeliveryDate: string | null
  acknowledgedAt: string | null
  acknowledgementRef: string | null
  deliveryWarehouse: { name: string; address: string | null; city: string | null; country: string | null } | null
  lines: { id: string; description: string; qty: string; uom: string | null; unitPrice: string; receivedQty: string }[]
  shippingNotices: { id: string; reference: string | null; shipDate: string | null; expectedDate: string | null; carrierName: string | null; trackingNumber: string | null; status: string; createdAt: string }[]
}
interface PortalInvoice {
  id: string
  invoiceNumber: string
  currency: string
  status: string
  dueDate: string | null
  invoiceDate: string | null
  payable: number
  outstanding: number
  po: { poNumber: string } | null
}
interface Overview {
  supplier: { name: string }
  buyer: string
  purchaseOrders: PortalPo[]
  invoices: PortalInvoice[]
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error ?? (Array.isArray(body.issues) ? body.issues[0]?.message : null) ?? "Something went wrong")
  return body as T
}

const PO_STATUS: Record<string, { label: string; tone: "info" | "warning" | "success" | "faint" }> = {
  APPROVED: { label: "New order", tone: "info" },
  SENT: { label: "Open", tone: "info" },
  PARTIALLY_RECEIVED: { label: "Partly received", tone: "warning" },
  RECEIVED: { label: "Fully received", tone: "success" },
}
const INV_STATUS: Record<string, { label: string; tone: "info" | "warning" | "success" | "danger" | "faint" }> = {
  PENDING: { label: "Under review", tone: "info" },
  MATCHED: { label: "Approved for payment", tone: "success" },
  MISMATCHED: { label: "Query raised", tone: "danger" },
  PARTIALLY_PAID: { label: "Part paid", tone: "warning" },
  PAID: { label: "Paid", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "faint" },
}

export function SupplierPortal({ token }: { token: string }) {
  const base = `/api/v1/public/supplier-portal/${encodeURIComponent(token)}`
  const { data, isLoading, error } = useQuery({ queryKey: ["portal", token], queryFn: () => call<Overview>(base), retry: false })
  const [tab, setTab] = useState<"orders" | "invoices">("orders")

  if (isLoading) return <Shell><Skeleton className="h-96 w-full" /></Shell>
  if (error || !data) return <Shell><p className="py-20 text-center text-ink-muted">{error instanceof Error ? error.message : "This link isn't valid."}</p></Shell>

  return (
    <Shell>
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Supplier portal</p>
        <h1 className="text-2xl font-bold text-ink">{data.supplier.name}</h1>
        <p className="text-sm text-ink-muted">Orders and invoices with {data.buyer}</p>
      </div>
      <div className="mb-4 inline-flex rounded-md border border-border bg-muted/40 p-0.5">
        {(["orders", "invoices"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`rounded px-4 py-1.5 text-sm font-medium ${tab === t ? "bg-background text-ink shadow-sm" : "text-ink-muted"}`}>
            {t === "orders" ? `Purchase orders (${data.purchaseOrders.length})` : `Invoices (${data.invoices.length})`}
          </button>
        ))}
      </div>
      {tab === "orders" ? (
        <div className="space-y-4">
          {data.purchaseOrders.length === 0 && <p className="rounded-xl border border-border p-8 text-center text-sm text-ink-muted">No open orders right now.</p>}
          {data.purchaseOrders.map((po) => (
            <PoCard key={po.id} po={po} base={base} token={token} />
          ))}
        </div>
      ) : (
        <Invoices data={data} base={base} token={token} />
      )}
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto min-h-screen max-w-4xl bg-background px-4 py-10">{children}</div>
}

function PoCard({ po, base, token }: { po: PortalPo; base: string; token: string }) {
  const qc = useQueryClient()
  const [mode, setMode] = useState<"" | "ack" | "asn">("")
  const [promised, setPromised] = useState(po.promisedDeliveryDate?.slice(0, 10) ?? "")
  const [ref, setRef] = useState(po.acknowledgementRef ?? "")
  const [asn, setAsn] = useState({ reference: "", shipDate: new Date().toISOString().slice(0, 10), expectedDate: "", carrierName: "", trackingNumber: "", notes: "" })
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(po.lines.map((l) => [l.id, String(Math.max(0, Number(l.qty) - Number(l.receivedQty)))])))
  const send = useMutation({ mutationFn: (body: object) => call(base, { method: "POST", body: JSON.stringify(body) }), onSuccess: () => qc.invalidateQueries({ queryKey: ["portal", token] }) })
  const open = ["APPROVED", "SENT", "PARTIALLY_RECEIVED"].includes(po.status)
  const s = PO_STATUS[po.status] ?? { label: po.status, tone: "faint" as const }
  const total = po.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitPrice), 0)

  async function submit(body: object, ok: string) {
    try {
      await send.mutateAsync(body)
      toast.success(ok)
      setMode("")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send")
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-ink">{po.poNumber}</h2>
            <StatusBadge label={s.label} tone={s.tone} />
            {po.acknowledgedAt && <StatusBadge label="Confirmed" tone="success" />}
          </div>
          <p className="text-sm text-ink-muted">
            Ordered {formatDate(po.createdAt)} · {formatMoney(total, po.currency)}
            {po.requestedDeliveryDate && ` · needed by ${formatDate(po.requestedDeliveryDate)}`}
            {po.promisedDeliveryDate && ` · you promised ${formatDate(po.promisedDeliveryDate)}`}
          </p>
          {po.deliveryWarehouse && (
            <p className="text-xs text-ink-faint">
              Deliver to {po.deliveryWarehouse.name}
              {[po.deliveryWarehouse.address, po.deliveryWarehouse.city, po.deliveryWarehouse.country].filter(Boolean).length > 0 && `, ${[po.deliveryWarehouse.address, po.deliveryWarehouse.city, po.deliveryWarehouse.country].filter(Boolean).join(", ")}`}
            </p>
          )}
        </div>
        {open && (
          <div className="flex gap-2">
            <Button size="sm" variant={po.acknowledgedAt ? "outline" : "default"} onClick={() => setMode(mode === "ack" ? "" : "ack")}>
              {po.acknowledgedAt ? "Update confirmation" : "Confirm order"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMode(mode === "asn" ? "" : "asn")}>
              Notify shipment
            </Button>
          </div>
        )}
      </div>

      <table className="mt-4 w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-ink-muted">
          <tr>
            <th className="py-1">Item</th>
            <th className="py-1 text-right">Ordered</th>
            <th className="py-1 text-right">Received</th>
            <th className="py-1 text-right">Price</th>
            {mode === "asn" && <th className="w-28 py-1 text-right">Shipping now</th>}
          </tr>
        </thead>
        <tbody>
          {po.lines.map((l) => (
            <tr key={l.id} className="border-t border-border/60">
              <td className="py-1.5 text-ink">{l.description}</td>
              <td className="py-1.5 text-right tabular-nums text-ink">
                {Number(l.qty)} {l.uom ?? ""}
              </td>
              <td className="py-1.5 text-right tabular-nums text-ink-muted">{Number(l.receivedQty)}</td>
              <td className="py-1.5 text-right tabular-nums text-ink">{formatMoney(l.unitPrice, po.currency)}</td>
              {mode === "asn" && (
                <td className="py-1.5 text-right">
                  <Input aria-label={`Quantity of ${l.description} shipped`} type="number" min="0" step="any" value={qty[l.id] ?? ""} onChange={(e) => setQty((x) => ({ ...x, [l.id]: e.target.value }))} className="ml-auto w-24 text-right" />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {mode === "ack" && (
        <div className="mt-4 grid items-end gap-3 rounded-xl bg-muted/50 p-3 sm:grid-cols-[1fr_1fr_auto]">
          <div className="space-y-1.5">
            <Label htmlFor={`p-${po.id}`}>We will deliver by</Label>
            <Input id={`p-${po.id}`} type="date" value={promised} onChange={(e) => setPromised(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`r-${po.id}`}>Your order reference</Label>
            <Input id={`r-${po.id}`} value={ref} onChange={(e) => setRef(e.target.value)} />
          </div>
          <Button size="sm" disabled={send.isPending || !promised} onClick={() => submit({ action: "acknowledge", poId: po.id, promisedDeliveryDate: promised, reference: ref }, "Order confirmed")}>
            Confirm
          </Button>
        </div>
      )}
      {mode === "asn" && (
        <div className="mt-4 grid gap-3 rounded-xl bg-muted/50 p-3 sm:grid-cols-3">
          {(
            [
              ["reference", "Your delivery note no.", "text"],
              ["shipDate", "Shipped on", "date"],
              ["expectedDate", "Expected arrival", "date"],
              ["carrierName", "Carrier / driver", "text"],
              ["trackingNumber", "Tracking / vehicle no.", "text"],
              ["notes", "Notes", "text"],
            ] as const
          ).map(([k, label, type]) => (
            <div key={k} className="space-y-1.5">
              <Label htmlFor={`${k}-${po.id}`}>{label}</Label>
              <Input id={`${k}-${po.id}`} type={type} value={asn[k]} onChange={(e) => setAsn((x) => ({ ...x, [k]: e.target.value }))} />
            </div>
          ))}
          <div className="sm:col-span-3">
            <Button
              size="sm"
              disabled={send.isPending}
              onClick={() => submit({ action: "asn", poId: po.id, ...asn, lines: po.lines.map((l) => ({ poLineId: l.id, qty: Number(qty[l.id] || 0) })) }, "Shipment notice sent")}
            >
              Send shipment notice
            </Button>
          </div>
        </div>
      )}
      {po.shippingNotices.length > 0 && (
        <div className="mt-3 space-y-1 text-xs text-ink-muted">
          {po.shippingNotices.map((n) => (
            <p key={n.id}>
              Shipment {n.reference ?? ""} sent {formatDate(n.shipDate ?? n.createdAt)}
              {n.expectedDate && `, arriving ${formatDate(n.expectedDate)}`}
              {n.trackingNumber && ` · ${n.trackingNumber}`}
              {n.status === "RECEIVED" && " · received"}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

function Invoices({ data, base, token }: { data: Overview; base: string; token: string }) {
  const qc = useQueryClient()
  const [show, setShow] = useState(false)
  const [f, setF] = useState({ poId: "", invoiceNumber: "", invoiceDate: new Date().toISOString().slice(0, 10), dueDate: "", amount: "", taxAmount: "", currency: data.purchaseOrders[0]?.currency ?? "USD", notes: "" })
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      let fileUrl: string | null = null
      if (file) {
        const p = await call<{ uploadUrl: string; publicUrl: string }>(`${base}/presign`, { method: "POST", body: JSON.stringify({ fileName: file.name, contentType: file.type || "application/pdf", fileSize: file.size }) })
        const put = await fetch(p.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type || "application/pdf" } })
        if (!put.ok) throw new Error("The file didn't upload. Try again or submit without it.")
        fileUrl = p.publicUrl
      }
      await call(base, {
        method: "POST",
        body: JSON.stringify({ action: "invoice", ...f, poId: f.poId || null, amount: Number(f.amount), taxAmount: f.taxAmount ? Number(f.taxAmount) : null, fileUrl, fileName: file?.name ?? null }),
      })
      toast.success("Invoice submitted")
      setShow(false)
      setFile(null)
      qc.invalidateQueries({ queryKey: ["portal", token] })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't submit")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {!show && <Button onClick={() => setShow(true)}>Submit an invoice</Button>}
      {show && (
        <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="inv-po">For order</Label>
            <select id="inv-po" value={f.poId} onChange={(e) => setF((x) => ({ ...x, poId: e.target.value, currency: data.purchaseOrders.find((p) => p.id === e.target.value)?.currency ?? x.currency }))} className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm">
              <option value="">No specific order</option>
              {data.purchaseOrders.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.poNumber}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-no">Invoice number</Label>
            <Input id="inv-no" value={f.invoiceNumber} onChange={(e) => setF((x) => ({ ...x, invoiceNumber: e.target.value }))} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-date">Invoice date</Label>
            <Input id="inv-date" type="date" value={f.invoiceDate} onChange={(e) => setF((x) => ({ ...x, invoiceDate: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-amt">Total amount (incl. tax)</Label>
            <Input id="inv-amt" type="number" step="0.01" min="0" value={f.amount} onChange={(e) => setF((x) => ({ ...x, amount: e.target.value }))} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-tax">Of which tax</Label>
            <Input id="inv-tax" type="number" step="0.01" min="0" value={f.taxAmount} onChange={(e) => setF((x) => ({ ...x, taxAmount: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-cur">Currency</Label>
            <Input id="inv-cur" maxLength={3} value={f.currency} onChange={(e) => setF((x) => ({ ...x, currency: e.target.value.toUpperCase() }))} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-due">Due date</Label>
            <Input id="inv-due" type="date" value={f.dueDate} onChange={(e) => setF((x) => ({ ...x, dueDate: e.target.value }))} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="inv-file">Invoice PDF</Label>
            <Input id="inv-file" type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
          <div className="flex gap-2 sm:col-span-3">
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? "Submitting..." : "Submit invoice"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setShow(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="px-4 py-2">Invoice</th>
              <th className="px-4 py-2">Order</th>
              <th className="px-4 py-2">Due</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2 text-right">Amount</th>
              <th className="px-4 py-2 text-right">Still to pay</th>
            </tr>
          </thead>
          <tbody>
            {data.invoices.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                  No invoices yet.
                </td>
              </tr>
            )}
            {data.invoices.map((i) => {
              const s = INV_STATUS[i.status] ?? { label: i.status, tone: "faint" as const }
              return (
                <tr key={i.id} className="border-b border-border/60">
                  <td className="px-4 py-2 font-medium text-ink">{i.invoiceNumber}</td>
                  <td className="px-4 py-2 text-ink-muted">{i.po?.poNumber ?? "—"}</td>
                  <td className="px-4 py-2 text-ink-muted">{i.dueDate ? formatDate(i.dueDate) : "—"}</td>
                  <td className="px-4 py-2">
                    <StatusBadge label={s.label} tone={s.tone} />
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-ink">{formatMoney(i.payable, i.currency)}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-ink">{formatMoney(i.outstanding, i.currency)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
