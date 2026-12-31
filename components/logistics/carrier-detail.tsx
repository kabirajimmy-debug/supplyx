"use client"

import { useState } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { UserPlus, Copy, Pencil } from "lucide-react"

import { useCarrier, useInviteCarrierUser } from "@/hooks/use-carriers"
import { inviteCarrierUserSchema, type InviteCarrierUserInput } from "@/lib/validations/logistics"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { StatusBadge } from "@/components/status-badge"
import { SheetTable } from "@/components/dashboard/sheet-table"
import { CarrierDocumentsSection, CarrierRatesSection } from "@/components/logistics/carrier-form-sections"

const CARRIER_TYPE_LABELS: Record<string, string> = {
  ROAD: "Road Transporter",
  AIR: "Air Freight Carrier",
  OCEAN: "Ocean Freight Carrier",
  RAIL: "Rail Carrier",
  COURIER: "Courier / Express",
  FREIGHT_FORWARDER: "Freight Forwarder",
  THIRD_PARTY_LOGISTICS: "3PL / Logistics Provider",
  CUSTOMS_AGENT: "Customs Clearing Agent",
}

const STATUS_TONE: Record<string, "success" | "faint" | "danger"> = {
  ACTIVE: "success",
  INACTIVE: "faint",
  BLOCKED: "danger",
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-border py-2 text-sm last:border-0">
      <span className="text-ink-muted">{label}</span>
      <span className="font-medium text-ink">{value}</span>
    </div>
  )
}

export function CarrierDetail({ id }: { id: string }) {
  const { data: carrier } = useCarrier(id)
  const [showInvite, setShowInvite] = useState(false)
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null)
  const inviteMutation = useInviteCarrierUser(id)

  const form = useForm<InviteCarrierUserInput>({
    resolver: zodResolver(inviteCarrierUserSchema),
    defaultValues: { name: "", email: "" },
  })

  async function onSubmit(data: InviteCarrierUserInput) {
    try {
      const result = await inviteMutation.mutateAsync(data)
      setLastInviteUrl(result.inviteUrl)
      form.reset()
      setShowInvite(false)
      toast.success(result.emailSent ? "Invite sent" : "Invite created — email delivery isn't configured, so share the link below directly")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't invite this user")
    }
  }

  function copyInviteUrl() {
    if (!lastInviteUrl) return
    navigator.clipboard.writeText(lastInviteUrl)
    toast.success("Invite link copied")
  }

  const perf = carrier.performance

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{carrier.name}</h2>
            <StatusBadge label={carrier.status} tone={STATUS_TONE[carrier.status] ?? "faint"} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {carrier.carrierCode && `${carrier.carrierCode} · `}
            {carrier.carrierType ? `${CARRIER_TYPE_LABELS[carrier.carrierType] ?? carrier.carrierType} · ` : ""}
            {carrier.scacCode ? `SCAC ${carrier.scacCode} · ` : ""}
            {carrier.contactEmail ?? carrier.contactName ?? "No contact on file"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" render={<Link href={`/dashboard/logistics/carriers/${id}/edit`} />} nativeButton={false}>
            <Pencil className="size-4" /> Edit
          </Button>
          {!showInvite && (
            <Button size="sm" variant="outline" onClick={() => setShowInvite(true)}>
              <UserPlus className="size-4" /> Invite portal user
            </Button>
          )}
        </div>
      </div>

      {showInvite && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invite a carrier portal user</CardTitle>
            <CardDescription>They&apos;ll be able to log in and see only shipments assigned to {carrier.name}.</CardDescription>
          </CardHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)}>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
              <CardContent className="flex justify-end gap-2 pt-0">
                <Button type="button" variant="outline" onClick={() => setShowInvite(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={inviteMutation.isPending}>
                  {inviteMutation.isPending ? "Sending..." : "Send invite"}
                </Button>
              </CardContent>
            </form>
          </Form>
        </Card>
      )}

      {lastInviteUrl && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted p-3 text-xs">
          <span className="truncate text-ink-muted">{lastInviteUrl}</span>
          <Button type="button" size="sm" variant="outline" onClick={copyInviteUrl}>
            <Copy className="size-3.5" /> Copy
          </Button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Address & location</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoRow label="Country" value={carrier.country ?? "—"} />
            <InfoRow label="City" value={carrier.city ?? "—"} />
            <InfoRow label="Physical address" value={carrier.physicalAddress ?? "—"} />
            <InfoRow label="Operating regions" value={carrier.operatingRegions.join(", ") || "—"} />
            <InfoRow label="GPS" value={carrier.latitude && carrier.longitude ? `${carrier.latitude}, ${carrier.longitude}` : "—"} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Capabilities & fleet</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoRow label="Transport modes" value={carrier.transportModes.join(", ") || "—"} />
            <InfoRow label="Vehicle types" value={carrier.vehicleTypes.join(", ") || "—"} />
            <InfoRow label="Number of vehicles" value={carrier.numberOfVehicles?.toString() ?? "—"} />
            <InfoRow label="Max capacity" value={carrier.maxCapacityTonnes ? `${carrier.maxCapacityTonnes} t` : "—"} />
            <InfoRow label="Cargo types accepted" value={carrier.cargoTypesAccepted.join(", ") || "—"} />
            <InfoRow
              label="Special handling"
              value={
                [
                  carrier.dangerousGoods && "Dangerous goods",
                  carrier.refrigerated && "Refrigerated",
                  carrier.oversizedCargo && "Oversized cargo",
                  carrier.crossBorder && "Cross-border",
                  carrier.gpsTrackingCapability && "GPS tracking",
                ]
                  .filter(Boolean)
                  .join(", ") || "None"
              }
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contacts</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          {carrier.contacts.length === 0 ? (
            <p className="text-sm text-ink-faint">No additional contacts on file.</p>
          ) : (
            <SheetTable
              columns={[
                { key: "name", label: "Name" },
                { key: "title", label: "Title", render: (c) => c.title ?? "—" },
                { key: "email", label: "Email", render: (c) => c.email ?? "—" },
                { key: "phone", label: "Phone", render: (c) => c.phone ?? "—" },
                {
                  key: "flags",
                  label: "Flags",
                  render: (c) => [c.isPrimary && "Primary", c.isEmergency && "Emergency"].filter(Boolean).join(", ") || "—",
                },
              ]}
              rows={carrier.contacts}
              getRowKey={(c) => c.id}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Documents & compliance</CardTitle>
        </CardHeader>
        <CardContent>
          <CarrierDocumentsSection carrierId={id} documents={carrier.documents} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Rate card</CardTitle>
        </CardHeader>
        <CardContent>
          <CarrierRatesSection carrierId={id} rates={carrier.rates} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Performance</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Total shipments</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{perf.totalShipments}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Delivered</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{perf.deliveredShipments}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">On-time delivery</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{perf.onTimePercent != null ? `${perf.onTimePercent}%` : "—"}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Avg. transit time</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{perf.avgTransitDays != null ? `${perf.avgTransitDays}d` : "—"}</p>
          </div>
          {carrier.rating != null && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Manual rating</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{carrier.rating.toFixed(1)} / 5</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Portal users</CardTitle>
        </CardHeader>
        <CardContent>
          {carrier.users.length === 0 ? (
            <p className="py-4 text-sm text-ink-faint">No portal users invited yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {carrier.users.map((u) => (
                <li key={u.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-ink">{u.name}</p>
                    <p className="text-xs text-ink-muted">{u.email}</p>
                  </div>
                  <StatusBadge label={u.status} tone={u.status === "active" ? "success" : "warning"} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent shipments</CardTitle>
        </CardHeader>
        <CardContent>
          {carrier.shipments.length === 0 ? (
            <p className="py-4 text-sm text-ink-faint">No shipments assigned to this carrier yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {carrier.shipments.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-ink">
                    {s.po?.poNumber ?? `#${s.id.slice(-6)}`} · {s.originPort} &rarr; {s.destPort}
                  </span>
                  <StatusBadge label={s.status} tone="faint" />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
