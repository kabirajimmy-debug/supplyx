"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Truck } from "lucide-react"

import {
  useCarrierPortalTransportJobs,
  useSubmitTransportQuote,
  useRecordTransportJobPod,
  type ProofOfDeliveryPayload,
} from "@/hooks/use-carrier-portal"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"
import { ProofOfDeliveryForm } from "@/components/carrier-portal/proof-of-delivery-form"

function QuoteForm({ jobId, existingQuote }: { jobId: string; existingQuote?: { price: string; currency: string; etaDays: number | null } }) {
  const submitMutation = useSubmitTransportQuote(jobId)
  const [price, setPrice] = useState(existingQuote?.price ?? "")
  const [etaDays, setEtaDays] = useState(existingQuote?.etaDays?.toString() ?? "")

  async function handleSubmit() {
    if (!price || Number(price) < 0) {
      toast.error("Please enter a valid price.")
      return
    }
    try {
      await submitMutation.mutateAsync({ price: Number(price), currency: "USD", etaDays: etaDays ? Number(etaDays) : undefined })
      toast.success(existingQuote ? "Quote updated" : "Quote submitted")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't submit quote")
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Input type="number" step="0.01" placeholder="Price (USD)" value={price} onChange={(e) => setPrice(e.target.value)} className="w-32" />
      <Input type="number" placeholder="ETA (days)" value={etaDays} onChange={(e) => setEtaDays(e.target.value)} className="w-28" />
      <Button size="sm" onClick={handleSubmit} disabled={submitMutation.isPending}>
        {existingQuote ? "Update quote" : "Submit quote"}
      </Button>
    </div>
  )
}

function BookedJobPod({ job }: { job: ReturnType<typeof useCarrierPortalTransportJobs>["data"]["jobs"][number] }) {
  const podMutation = useRecordTransportJobPod(job.id)

  async function handleRecordPod(data: ProofOfDeliveryPayload) {
    try {
      await podMutation.mutateAsync(data)
      toast.success("Proof of delivery recorded — job marked completed")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't record proof of delivery")
    }
  }

  if (job.proofOfDelivery) {
    return <p className="text-sm text-success">Delivered — proof of delivery on file.</p>
  }
  return <ProofOfDeliveryForm entityType="TransportJob" entityId={job.id} onSubmit={handleRecordPod} isPending={podMutation.isPending} />
}

export function CarrierTransportJobs() {
  const { data } = useCarrierPortalTransportJobs()

  if (data.jobs.length === 0) {
    return <EmptyState icon={Truck} title="No open jobs right now" description="New transport jobs posted by this org will appear here for you to quote on." />
  }

  return (
    <div className="space-y-4">
      {data.jobs.map((job) => {
        const myQuote = job.quotes[0]
        const isBookedToMe = job.status === "BOOKED" && myQuote?.status === "ACCEPTED"
        return (
          <Card key={job.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">{job.jobNumber ?? "Transport job"}</CardTitle>
                <p className="text-sm text-ink-muted">
                  {job.cargoDescription} {job.weightTonnes && `· ${job.weightTonnes}t`} · {job.originLocation} &rarr; {job.destLocation}
                </p>
                {job.requiredByDate && <p className="text-xs text-ink-faint">Required by {new Date(job.requiredByDate).toLocaleDateString()}</p>}
              </div>
              {myQuote && <StatusBadge label={`Your quote: ${myQuote.status}`} tone={myQuote.status === "ACCEPTED" ? "success" : "info"} />}
            </CardHeader>
            <CardContent>{isBookedToMe ? <BookedJobPod job={job} /> : <QuoteForm jobId={job.id} existingQuote={myQuote} />}</CardContent>
          </Card>
        )
      })}
    </div>
  )
}
