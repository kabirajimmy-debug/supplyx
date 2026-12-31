import { notFound } from "next/navigation"

import { getPublicTransportJob } from "@/lib/transport"
import { PublicTransportQuoteForm } from "@/components/logistics/public-transport-quote-form"
import { StatusBadge } from "@/components/status-badge"

const STATUS_LABELS: Record<string, { label: string; tone: "faint" | "info" | "success" | "warning" }> = {
  OPEN: { label: "Open for Transporter Bids", tone: "success" },
  QUOTED: { label: "Open for Transporter Bids", tone: "success" },
  BOOKED: { label: "Booked", tone: "info" },
  IN_PROGRESS: { label: "In Progress", tone: "warning" },
  COMPLETED: { label: "Completed", tone: "faint" },
  CANCELLED: { label: "Cancelled", tone: "faint" },
}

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

export default async function PublicTransportJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const job = await getPublicTransportJob(id)
  if (!job) notFound()

  const canQuote = job.status === "OPEN" || job.status === "QUOTED"
  const statusConfig = STATUS_LABELS[job.status] ?? { label: job.status, tone: "faint" as const }

  return (
    <div className="mx-auto min-h-screen max-w-3xl bg-background px-4 py-10 text-ink">
      <div className="mb-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">🚛 Transport Request</p>
        <h1 className="mt-1 text-2xl font-bold">{job.jobNumber ?? "Transport Job"}</h1>
        <p className="text-sm text-ink-muted">Posted by {job.postedBy}</p>
        <div className="mt-2 flex justify-center">
          <StatusBadge label={statusConfig.label} tone={statusConfig.tone} />
        </div>
      </div>

      <div className="space-y-6 rounded-2xl border border-border bg-card p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Route</p>
          <p className="mt-1 text-lg font-medium">
            📍 {[job.originCity, job.originCountry].filter(Boolean).join(", ") || "Origin TBD"}
            <span className="mx-2 text-ink-faint">&darr;</span>
            📍 {[job.destCity, job.destCountry].filter(Boolean).join(", ") || "Destination TBD"}
          </p>
          {job.originArea && <p className="text-sm text-ink-muted">Pickup area: {job.originArea}</p>}
          {job.destArea && <p className="text-sm text-ink-muted">Delivery area: {job.destArea}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Cargo</p>
            <p className="mt-1">{job.cargoDescription}</p>
            {job.cargoCategory && <p className="text-sm text-ink-muted">{job.cargoCategory}</p>}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Weight</p>
            <p className="mt-1">{job.weightTonnes ? `${job.weightTonnes} Tonnes` : "Not specified"}</p>
            {job.numberOfPackages && <p className="text-sm text-ink-muted">{job.numberOfPackages} package(s)</p>}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Transport required</p>
            <p className="mt-1">{job.vehicleType ? VEHICLE_TYPE_LABELS[job.vehicleType] : "Any suitable vehicle"}</p>
            {job.numberOfVehiclesRequired && <p className="text-sm text-ink-muted">{job.numberOfVehiclesRequired} vehicle(s)</p>}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Pricing</p>
            <p className="mt-1">
              {job.pricingMode === "FIXED_PRICE"
                ? `${job.currency} ${job.budgetAmount ?? "—"}`
                : job.pricingMode === "NEGOTIABLE"
                  ? "Negotiable"
                  : "Request Quotes"}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Pickup</p>
            <p className="mt-1">{job.pickupDate ? new Date(job.pickupDate).toLocaleDateString() : "Flexible"} {job.pickupWindow}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Delivery</p>
            <p className="mt-1">{job.deliveryDate ? new Date(job.deliveryDate).toLocaleDateString() : "Flexible"} {job.deliveryWindow}</p>
          </div>
        </div>

        {(job.refrigerationRequired || job.dangerousGoods || job.liftGateRequired || job.craneRequired || job.specialHandlingRequired || job.escortRequired || job.insuranceRequired) && (
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Special requirements</p>
            <div className="flex flex-wrap gap-2">
              {job.refrigerationRequired && <StatusBadge label={`Refrigeration${job.temperatureRangeC ? ` (${job.temperatureRangeC})` : ""}`} tone="warning" />}
              {job.dangerousGoods && <StatusBadge label="Dangerous goods" tone="danger" />}
              {job.liftGateRequired && <StatusBadge label="Lift gate" tone="faint" />}
              {job.craneRequired && <StatusBadge label="Crane" tone="faint" />}
              {job.specialHandlingRequired && <StatusBadge label="Special handling" tone="faint" />}
              {job.escortRequired && <StatusBadge label="Escort" tone="faint" />}
              {job.insuranceRequired && <StatusBadge label="Insurance required" tone="faint" />}
            </div>
          </div>
        )}

        {job.specialInstructions && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Additional instructions</p>
            <p className="mt-1 text-sm">{job.specialInstructions}</p>
          </div>
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-3 text-base font-semibold">Submit a quote</h2>
        {canQuote ? (
          <PublicTransportQuoteForm jobId={job.id} currency={job.currency} />
        ) : (
          <p className="text-sm text-ink-muted">This job is no longer accepting quotes.</p>
        )}
      </div>
    </div>
  )
}
