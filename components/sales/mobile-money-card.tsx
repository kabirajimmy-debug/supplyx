"use client"

import { useState } from "react"
import { toast } from "sonner"
import { RefreshCw, Smartphone } from "lucide-react"

import { useInvoiceMobileMoney, useRefreshMobileMoney, useRequestMobileMoney, type MobileMoneyProvider } from "@/hooks/use-connectors"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/status-badge"
import { formatDate, formatMoney } from "@/lib/commerce"

const LABEL: Record<MobileMoneyProvider, string> = { MTN_MOMO: "MTN MoMo", AIRTEL_MONEY: "Airtel Money" }
const TONE = { PENDING: "warning", SUCCESSFUL: "success", FAILED: "danger" } as const

/** Ask the customer to approve a payment on their phone; the payment is recorded once the provider confirms it. */
export function MobileMoneyCard({ invoiceId, outstanding, currency, defaultPhone, canRequest }: { invoiceId: string; outstanding: number; currency: string; defaultPhone?: string | null; canRequest: boolean }) {
  const { data } = useInvoiceMobileMoney(invoiceId)
  const request = useRequestMobileMoney(invoiceId)
  const refresh = useRefreshMobileMoney(invoiceId)
  const providers = data?.providers ?? []
  const [provider, setProvider] = useState<MobileMoneyProvider | "">("")
  const [msisdn, setMsisdn] = useState(defaultPhone ?? "")
  const [amount, setAmount] = useState(String(outstanding))
  const chosen = provider || providers[0]?.provider || ""
  const sandbox = providers.find((p) => p.provider === chosen)?.environment === "SANDBOX"

  if (!data || (!providers.length && !data.requests.length)) return null

  async function send() {
    if (!chosen) return
    try {
      await request.mutateAsync({ provider: chosen, msisdn, amount: Number(amount) })
      toast.success("Request sent. The customer approves it on their phone with their PIN.")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send the request")
    }
  }
  async function check(id: string) {
    try {
      const r = await refresh.mutateAsync(id)
      if (!r) return
      if (r.status === "SUCCESSFUL") toast.success(r.paymentId ? "Paid — payment recorded" : "Successful (sandbox: no payment recorded)")
      else if (r.status === "FAILED") toast.error(r.reason ?? "The payment failed")
      else toast.info("Still waiting for the customer")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't check the status")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Smartphone className="size-4" /> Mobile money
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {canRequest && providers.length > 0 && outstanding > 0 && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Provider</Label>
                <select className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm" value={chosen} onChange={(e) => setProvider(e.target.value as MobileMoneyProvider)}>
                  {providers.map((p) => (
                    <option key={p.provider} value={p.provider}>
                      {LABEL[p.provider]}
                      {p.environment === "SANDBOX" ? " (sandbox)" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Customer phone</Label>
                <Input inputMode="tel" placeholder="0772 123456" value={msisdn} onChange={(e) => setMsisdn(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Amount ({currency})</Label>
                <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
            </div>
            {sandbox && <p className="text-xs text-amber">Sandbox: goes to a test wallet; nothing is recorded on this invoice.</p>}
            <Button size="sm" onClick={send} disabled={request.isPending || !msisdn.trim() || !(Number(amount) > 0)}>
              {request.isPending ? "Sending..." : "Request payment"}
            </Button>
          </div>
        )}
        {data.requests.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border text-sm">
            {data.requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                <StatusBadge label={r.status} tone={TONE[r.status as keyof typeof TONE] ?? "faint"} />
                <span className="font-medium text-ink">{formatMoney(r.amount, r.currency)}</span>
                <span className="text-ink-muted">
                  {LABEL[r.provider]} · {r.msisdn} · {formatDate(r.createdAt)}
                  {r.requestedByName ? ` · ${r.requestedByName}` : ""}
                </span>
                {r.reason && <span className="text-xs text-ink-muted">{r.reason}</span>}
                {r.status === "PENDING" && (
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={() => check(r.id)} disabled={refresh.isPending}>
                    <RefreshCw className="size-3.5" /> Check status
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
