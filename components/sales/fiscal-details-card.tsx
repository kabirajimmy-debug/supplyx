"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Pencil, ShieldCheck } from "lucide-react"

import { useRecordFiscalDetails, type SalesInvoiceDetail } from "@/hooks/use-sales"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/status-badge"
import { DetailGrid } from "@/components/forms/detail-grid"

function toLocalInput(iso: string | null) {
  if (!iso) return ""
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/**
 * URA EFRIS fiscal details for a sales invoice / credit note. The invoice is
 * fiscalised in EFRIS (portal or fiscal device); the FDN, verification code,
 * device number and QR text are then recorded here so the PDF matches the
 * e-invoice URA issued.
 */
export function FiscalDetailsCard({ inv }: { inv: SalesInvoiceDetail }) {
  const save = useRecordFiscalDetails(inv.id)
  const fiscalised = !!inv.fiscalDocumentNumber
  const [editing, setEditing] = useState(!fiscalised)
  const [fdn, setFdn] = useState(inv.fiscalDocumentNumber ?? "")
  const [code, setCode] = useState(inv.fiscalVerificationCode ?? "")
  const [device, setDevice] = useState(inv.fiscalDeviceNumber ?? "")
  const [issuedAt, setIssuedAt] = useState(toLocalInput(inv.fiscalIssuedAt))
  const [qr, setQr] = useState(inv.fiscalQrCode ?? "")
  const [mode, setMode] = useState<"Online" | "Offline">(inv.fiscalMode === "Offline" ? "Offline" : "Online")

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await save.mutateAsync({
        fiscalDocumentNumber: fdn,
        fiscalVerificationCode: code || undefined,
        fiscalDeviceNumber: device || undefined,
        fiscalIssuedAt: issuedAt ? new Date(issuedAt).toISOString() : undefined,
        fiscalQrCode: qr || undefined,
        fiscalMode: mode,
      })
      toast.success("Fiscal details saved")
      setEditing(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save")
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="size-4 text-ink-muted" /> URA EFRIS fiscalisation
          {fiscalised ? <StatusBadge label="Fiscalised" tone="success" /> : <StatusBadge label="Not fiscalised" tone="warning" />}
        </CardTitle>
        {fiscalised && !editing && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="size-4" /> Edit
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {!editing ? (
          <DetailGrid
            items={[
              { label: "Fiscal Document Number", value: inv.fiscalDocumentNumber },
              { label: "Verification code", value: inv.fiscalVerificationCode },
              { label: "Device number", value: inv.fiscalDeviceNumber },
              { label: "Issued", value: inv.fiscalIssuedAt ? new Date(inv.fiscalIssuedAt).toLocaleString("en-GB") : null },
              { label: "Mode", value: inv.fiscalMode },
              { label: "QR code", value: inv.fiscalQrCode ? "Recorded" : "Not recorded" },
            ]}
          />
        ) : (
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
            <p className="text-xs text-ink-faint sm:col-span-2">
              Fiscalise this {inv.type === "CREDIT_NOTE" ? "credit note" : "invoice"} in EFRIS (portal or fiscal device), then copy the details from the
              e-invoice URA issues. The PDF then prints them in the URA layout with the QR code.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="fdn">Fiscal Document Number (FDN)</Label>
              <Input id="fdn" value={fdn} onChange={(e) => setFdn(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vcode">Verification code</Label>
              <Input id="vcode" value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="device">Device number</Label>
              <Input id="device" value={device} onChange={(e) => setDevice(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="issued">Issued date &amp; time (as on the e-invoice)</Label>
              <Input id="issued" type="datetime-local" step="1" value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mode">Mode</Label>
              <select
                id="mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as "Online" | "Offline")}
                className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
              >
                <option value="Online">Online</option>
                <option value="Offline">Offline</option>
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="qr">QR code content</Label>
              <Textarea id="qr" rows={2} value={qr} onChange={(e) => setQr(e.target.value)} placeholder="Scan the QR on the URA e-invoice and paste the text/link it contains" />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" size="sm" disabled={save.isPending || !fdn.trim()}>
                Save fiscal details
              </Button>
              {fiscalised && (
                <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
