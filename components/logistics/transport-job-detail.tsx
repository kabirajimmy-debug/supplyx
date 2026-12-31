"use client"

import { Suspense, useState } from "react"
import { toast } from "sonner"
import { Trophy, Star, Copy, Mail, Upload, Trash2, Sparkles } from "lucide-react"

import {
  useTransportJob,
  useAcceptTransportQuote,
  useAcceptPublicTransportQuote,
  useTransportJobMatches,
  useAddTransportJobDocument,
  useDeleteTransportJobDocument,
} from "@/hooks/use-transport"
import { useFileUpload } from "@/hooks/use-file-upload"
import { TRANSPORT_JOB_DOCUMENT_TYPES } from "@/lib/validations/transport"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/status-badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorBoundary } from "@/components/error-boundary"

const JOB_STATUS_TONE: Record<string, "faint" | "info" | "success" | "warning"> = {
  OPEN: "faint",
  QUOTED: "info",
  BOOKED: "success",
  IN_PROGRESS: "warning",
  COMPLETED: "success",
  CANCELLED: "faint",
}

const DOC_TYPE_LABELS: Record<string, string> = {
  commercial_invoice: "Commercial Invoice",
  packing_list: "Packing List",
  bill_of_lading: "Bill of Lading",
  purchase_order: "Purchase Order",
  customs_documents: "Customs Documents",
  certificate_of_origin: "Certificate of Origin",
  insurance_documents: "Insurance Documents",
  cargo_photo: "Cargo Photo",
  other: "Other",
}

function ShareLinkCard({ id, jobNumber }: { id: string; jobNumber: string | null }) {
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/transport/jobs/${id}` : ""
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Shareable link</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2">
        <Input readOnly value={shareUrl} className="flex-1 min-w-64" />
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            navigator.clipboard.writeText(shareUrl)
            toast.success("Link copied")
          }}
        >
          <Copy className="size-4" /> Copy link
        </Button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`Transport request: ${shareUrl}`)}`} target="_blank" rel="noopener noreferrer" className="text-sm text-brand hover:underline">
          Share via WhatsApp
        </a>
        <a href={`mailto:?subject=${encodeURIComponent(`Transport request ${jobNumber ?? ""}`)}&body=${encodeURIComponent(shareUrl)}`} className="flex items-center gap-1 text-sm text-brand hover:underline">
          <Mail className="size-4" /> Email
        </a>
      </CardContent>
    </Card>
  )
}

function MatchedTransporters({ jobId }: { jobId: string }) {
  const { data } = useTransportJobMatches(jobId)
  if (data.matches.length === 0) {
    return <p className="text-sm text-ink-faint">No active carriers on file to match against yet.</p>
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Transporter</th>
            <th className="px-4 py-3">Match</th>
            <th className="px-4 py-3">Vehicle types</th>
            <th className="px-4 py-3">Rating</th>
            <th className="px-4 py-3">Why</th>
          </tr>
        </thead>
        <tbody>
          {data.matches.map((m) => (
            <tr key={m.carrierId} className="border-b border-border last:border-0">
              <td className="px-4 py-3 font-medium text-ink">{m.carrierName}</td>
              <td className="px-4 py-3 tabular-nums text-ink">{m.matchPercent}%</td>
              <td className="px-4 py-3 text-ink-muted">{m.vehicleTypes.join(", ") || "—"}</td>
              <td className="px-4 py-3 text-ink-muted">
                {m.rating != null ? (
                  <span className="flex items-center gap-1">
                    <Star className="size-3.5 fill-warning text-warning" /> {m.rating.toFixed(1)}
                  </span>
                ) : (
                  "—"
                )}
              </td>
              <td className="px-4 py-3 text-xs text-ink-faint">{m.reasons.join(" · ") || "General match"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DocumentsSection({ jobId, documents }: { jobId: string; documents: { id: string; type: string; fileUrl: string; fileName: string }[] }) {
  const [docType, setDocType] = useState<(typeof TRANSPORT_JOB_DOCUMENT_TYPES)[number]>("commercial_invoice")
  const { upload, isUploading } = useFileUpload()
  const addMutation = useAddTransportJobDocument(jobId)
  const deleteMutation = useDeleteTransportJobDocument(jobId)

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { fileUrl, fileName } = await upload(file, "TransportJob", jobId)
      await addMutation.mutateAsync({ type: docType, fileUrl, fileName })
      toast.success("Document uploaded")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed")
    } finally {
      e.target.value = ""
    }
  }

  return (
    <div className="space-y-3">
      {documents.length === 0 ? (
        <p className="text-sm text-ink-faint">No documents attached yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {documents.map((d) => (
            <li key={d.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
              <a href={d.fileUrl} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">
                {DOC_TYPE_LABELS[d.type] ?? d.type} — {d.fileName}
              </a>
              <Button size="icon-sm" variant="ghost" onClick={() => deleteMutation.mutate(d.id)} disabled={deleteMutation.isPending}>
                <Trash2 className="size-4 text-danger" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={docType} onValueChange={(v) => v && setDocType(v as (typeof TRANSPORT_JOB_DOCUMENT_TYPES)[number])}>
          <SelectTrigger className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TRANSPORT_JOB_DOCUMENT_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {DOC_TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <input type="file" className="hidden" id={`doc-input-${jobId}`} onChange={handleFileSelected} />
        <Button type="button" variant="outline" disabled={isUploading} onClick={() => document.getElementById(`doc-input-${jobId}`)?.click()}>
          <Upload className="size-4" /> {isUploading ? "Uploading..." : "Attach file"}
        </Button>
      </div>
    </div>
  )
}

export function TransportJobDetail({ id }: { id: string }) {
  const { data: job } = useTransportJob(id)
  const acceptMutation = useAcceptTransportQuote(id)
  const acceptPublicMutation = useAcceptPublicTransportQuote(id)

  const submittedQuotes = job.quotes.filter((q) => q.status !== "REJECTED")
  const submittedPublicQuotes = job.publicQuotes.filter((q) => q.status !== "REJECTED")
  const allPrices = [...submittedQuotes.map((q) => Number(q.price)), ...submittedPublicQuotes.map((q) => Number(q.price))]
  const lowestPrice = allPrices.length > 0 ? Math.min(...allPrices) : null

  async function handleAccept(quoteId: string) {
    try {
      await acceptMutation.mutateAsync(quoteId)
      toast.success("Quote accepted — job booked")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't accept quote")
    }
  }

  async function handleAcceptPublic(quoteId: string) {
    try {
      const result = await acceptPublicMutation.mutateAsync(quoteId)
      if (result.notified) {
        toast.success("Quote accepted — carrier added, job booked, and the transporter has been emailed")
      } else if (result.hasContactEmail) {
        toast.warning("Quote accepted and job booked — but the notification email couldn't be sent. Contact the transporter directly.")
      } else {
        toast.success("Quote accepted — carrier added and job booked. No email was on file, so contact the transporter by phone to confirm.")
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't accept quote")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{job.jobNumber ?? "Transport job"}</h2>
            <StatusBadge label={job.status.replaceAll("_", " ")} tone={JOB_STATUS_TONE[job.status] ?? "faint"} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {job.cargoDescription} {job.weightTonnes && `· ${job.weightTonnes}t`} · {job.originLocation} &rarr; {job.destLocation}
          </p>
          {job.requiredByDate && <p className="text-xs text-ink-faint">Required by {new Date(job.requiredByDate).toLocaleDateString()}</p>}
        </div>
      </div>

      <ShareLinkCard id={id} jobNumber={job.jobNumber} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Shipment & requirements</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
          <p><span className="text-ink-muted">Shipment type:</span> {job.shipmentType?.replaceAll("_", " ") ?? "—"}</p>
          <p><span className="text-ink-muted">Vehicle type:</span> {job.vehicleType?.replaceAll("_", " ") ?? "Any suitable"}</p>
          <p><span className="text-ink-muted">Capacity required:</span> {job.vehicleCapacityTonnes ? `${job.vehicleCapacityTonnes}t` : "—"}</p>
          <p><span className="text-ink-muted">Pickup:</span> {job.pickupDate ? new Date(job.pickupDate).toLocaleDateString() : "—"} {job.pickupWindow}</p>
          <p><span className="text-ink-muted">Delivery:</span> {job.deliveryDate ? new Date(job.deliveryDate).toLocaleDateString() : "—"} {job.deliveryWindow}</p>
          <p><span className="text-ink-muted">Pricing mode:</span> {job.pricingMode.replaceAll("_", " ")} ({job.currency})</p>
          {job.refrigerationRequired && <p className="text-warning">Refrigeration required {job.temperatureRangeC && `(${job.temperatureRangeC})`}</p>}
          {job.dangerousGoods && <p className="text-warning">Dangerous goods</p>}
          {job.insuranceRequired && <p className="text-ink-muted">Insurance required</p>}
          {job.specialInstructions && <p className="sm:col-span-3"><span className="text-ink-muted">Special instructions:</span> {job.specialInstructions}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-brand" /> Matched transporters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ErrorBoundary>
            <Suspense fallback={<Skeleton className="h-24 w-full" />}>
              <MatchedTransporters jobId={id} />
            </Suspense>
          </ErrorBoundary>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quotes ({submittedQuotes.length + submittedPublicQuotes.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {submittedQuotes.length === 0 && submittedPublicQuotes.length === 0 ? (
            <p className="p-4 text-sm text-ink-faint">No quotes submitted yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Transporter</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">ETA</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {submittedQuotes
                  .sort((a, b) => Number(a.price) - Number(b.price))
                  .map((q) => (
                    <tr key={q.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-ink">{q.carrier.name}</span>
                          {Number(q.price) === lowestPrice && job.status !== "BOOKED" && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
                              <Trophy className="size-3.5" /> Lowest
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">Registered carrier</td>
                      <td className="px-4 py-3 tabular-nums font-medium text-ink">{q.currency} {Number(q.price).toFixed(2)}</td>
                      <td className="px-4 py-3 text-ink-muted">{q.etaDays ? `${q.etaDays} day(s)` : "—"}</td>
                      <td className="px-4 py-3">
                        <StatusBadge label={q.status} tone={q.status === "ACCEPTED" ? "success" : "faint"} />
                      </td>
                      <td className="px-4 py-3">
                        {job.status !== "BOOKED" && q.status === "SUBMITTED" && (
                          <Button size="sm" variant="outline" onClick={() => handleAccept(q.id)} disabled={acceptMutation.isPending}>
                            Book
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                {submittedPublicQuotes
                  .sort((a, b) => Number(a.price) - Number(b.price))
                  .map((q) => (
                    <tr key={q.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-ink">{q.companyName}</span>
                          {Number(q.price) === lowestPrice && job.status !== "BOOKED" && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
                              <Trophy className="size-3.5" /> Lowest
                            </span>
                          )}
                        </div>
                        {q.contactPhone && <p className="text-xs text-ink-faint">{q.contactPhone}</p>}
                      </td>
                      <td className="px-4 py-3 text-ink-muted">Public link (unverified)</td>
                      <td className="px-4 py-3 tabular-nums font-medium text-ink">{q.currency} {Number(q.price).toFixed(2)}</td>
                      <td className="px-4 py-3 text-ink-muted">{q.etaDays ? `${q.etaDays} day(s)` : "—"}</td>
                      <td className="px-4 py-3">
                        <StatusBadge label={q.status} tone={q.status === "ACCEPTED" ? "success" : "faint"} />
                      </td>
                      <td className="px-4 py-3">
                        {job.status !== "BOOKED" && q.status === "SUBMITTED" && (
                          <Button size="sm" variant="outline" onClick={() => handleAcceptPublic(q.id)} disabled={acceptPublicMutation.isPending}>
                            Book
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Documents</CardTitle>
        </CardHeader>
        <CardContent>
          <DocumentsSection jobId={id} documents={job.documents} />
        </CardContent>
      </Card>
    </div>
  )
}
