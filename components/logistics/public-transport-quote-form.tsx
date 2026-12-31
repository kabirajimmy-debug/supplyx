"use client"

import { useState } from "react"
import { toast } from "sonner"

import { TRANSPORT_VEHICLE_TYPES } from "@/lib/validations/transport"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const VEHICLE_TYPE_LABELS: Record<string, string> = {
  PICKUP_TRUCK: "Pickup truck",
  SMALL_TRUCK: "Small truck",
  BOX_TRUCK: "Box truck",
  FLATBED: "Flatbed",
  LOWBED: "Lowbed",
  TIPPER: "Tipper",
  REFRIGERATED_TRUCK: "Refrigerated truck",
  CONTAINER_TRUCK: "Container truck",
  TANKER: "Tanker",
  MOTORCYCLE: "Motorcycle",
  VAN: "Van",
  AIR_CARGO: "Air cargo",
  SEA_FREIGHT: "Sea freight",
  ANY_SUITABLE: "Any suitable vehicle",
}

export function PublicTransportQuoteForm({ jobId, currency }: { jobId: string; currency: string }) {
  const [companyName, setCompanyName] = useState("")
  const [contactName, setContactName] = useState("")
  const [contactPhone, setContactPhone] = useState("")
  const [contactEmail, setContactEmail] = useState("")
  const [vehicleType, setVehicleType] = useState<(typeof TRANSPORT_VEHICLE_TYPES)[number] | "">("")
  const [price, setPrice] = useState("")
  const [etaDays, setEtaDays] = useState("")
  const [notes, setNotes] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  async function handleSubmit() {
    if (!companyName.trim() || !price) {
      toast.error("Company name and price are required")
      return
    }
    setIsSubmitting(true)
    try {
      const res = await fetch(`/api/v1/public/transport-jobs/${jobId}/quotes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName,
          contactName: contactName || undefined,
          contactPhone: contactPhone || undefined,
          contactEmail: contactEmail || undefined,
          vehicleType: vehicleType || undefined,
          price: Number(price),
          currency,
          etaDays: etaDays ? Number(etaDays) : undefined,
          notes: notes || undefined,
        }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: "Couldn't submit quote" }))
        throw new Error(body.error ?? "Couldn't submit quote")
      }
      setSubmitted(true)
      toast.success("Quote submitted")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't submit quote")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-success/30 bg-success-tint p-4 text-sm text-success">
        Your quote has been submitted. The shipper will contact you if selected.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input placeholder="Transport company name *" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
        <Input placeholder="Contact person" value={contactName} onChange={(e) => setContactName(e.target.value)} />
        <Input placeholder="Phone number" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
        <Input placeholder="Email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
        <Select value={vehicleType || "__none"} onValueChange={(v) => setVehicleType(v === "__none" ? "" : (v as typeof vehicleType))}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">Available vehicle</SelectItem>
            {TRANSPORT_VEHICLE_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {VEHICLE_TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input type="number" step="0.01" placeholder={`Price (${currency}) *`} value={price} onChange={(e) => setPrice(e.target.value)} />
        <Input type="number" placeholder="Estimated transit time (days)" value={etaDays} onChange={(e) => setEtaDays(e.target.value)} />
      </div>
      <textarea
        placeholder="Notes (optional)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        className="min-h-20 w-full rounded-lg border border-input bg-transparent p-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <Button type="button" onClick={handleSubmit} disabled={isSubmitting} className="w-full">
        {isSubmitting ? "Submitting..." : "Submit quote"}
      </Button>
    </div>
  )
}
