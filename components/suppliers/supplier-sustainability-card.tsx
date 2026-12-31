"use client"

import { toast } from "sonner"
import { Leaf, Send, Copy } from "lucide-react"

import { useSupplierSustainability, useSendSustainabilityRequest, type SustainabilityData } from "@/hooks/use-sustainability"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge, type StatusTone } from "@/components/status-badge"

function questionnaireUrl(publicToken: string) {
  return `${window.location.origin}/sustainability/${publicToken}`
}

async function copyLink(publicToken: string) {
  try {
    await navigator.clipboard.writeText(questionnaireUrl(publicToken))
    toast.success("Link copied — share it however works best (email, WhatsApp, etc.)")
  } catch {
    toast.error("Couldn't copy the link")
  }
}

const VERIFICATION_TONE: Record<string, StatusTone> = {
  SELF_DECLARED: "faint",
  THIRD_PARTY_VERIFIED: "success",
}

function EsgSummary({ data }: { data: SustainabilityData }) {
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center justify-between">
        <span className="text-ink-muted">Verification</span>
        <StatusBadge label={data.verificationStatus === "THIRD_PARTY_VERIFIED" ? "Third-party verified" : "Self-declared"} tone={VERIFICATION_TONE[data.verificationStatus]} />
      </div>
      {data.renewableEnergyPercent && (
        <div className="flex items-center justify-between">
          <span className="text-ink-muted">Renewable energy</span>
          <span className="font-medium text-ink">{data.renewableEnergyPercent}%</span>
        </div>
      )}
      {data.wasteRecycledPercent && (
        <div className="flex items-center justify-between">
          <span className="text-ink-muted">Waste recycled</span>
          <span className="font-medium text-ink">{data.wasteRecycledPercent}%</span>
        </div>
      )}
      <div className="flex items-center justify-between">
        <span className="text-ink-muted">Human rights policy</span>
        <span className="font-medium text-ink">{data.hasHumanRightsPolicy ? "Yes" : "Not reported"}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-ink-muted">Anti-corruption policy</span>
        <span className="font-medium text-ink">{data.hasAntiCorruptionPolicy ? "Yes" : "Not reported"}</span>
      </div>
      {data.evidenceUrls.length > 0 && (
        <p className="text-xs text-ink-faint">{data.evidenceUrls.length} evidence document(s) attached.</p>
      )}
    </div>
  )
}

export function SupplierSustainabilityCard({ supplierId }: { supplierId: string }) {
  const { data, isLoading } = useSupplierSustainability(supplierId)
  const sendMutation = useSendSustainabilityRequest(supplierId)

  async function handleSend() {
    try {
      const request = await sendMutation.mutateAsync()
      toast.success("Sustainability data request sent", {
        action: { label: "Copy link", onClick: () => copyLink(request.publicToken) },
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send request")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Leaf className="size-4 text-success" /> Sustainability
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-ink-faint">Loading...</p>
        ) : !data ? (
          <p className="text-sm text-ink-faint">Couldn&apos;t load sustainability data.</p>
        ) : data.source === "linked_organization" ? (
          data.profile ? (
            <EsgSummary data={data.profile} />
          ) : (
            <p className="text-sm text-ink-faint">
              This supplier is a real platform organization but hasn&apos;t published a sustainability profile yet.
            </p>
          )
        ) : data.requests.length === 0 ? (
          <div className="space-y-3">
            <p className="text-sm text-ink-faint">No sustainability data requested from this supplier yet.</p>
            <Button size="sm" onClick={handleSend} disabled={sendMutation.isPending}>
              <Send className="size-4" /> {sendMutation.isPending ? "Sending..." : "Request ESG data"}
            </Button>
          </div>
        ) : data.requests[0].status === "SUBMITTED" ? (
          <div className="space-y-3">
            <EsgSummary data={data.requests[0]} />
            <p className="text-xs text-ink-faint">
              Submitted {new Date(data.requests[0].submittedAt!).toLocaleDateString()} via questionnaire.
            </p>
            <Button size="sm" variant="outline" onClick={handleSend} disabled={sendMutation.isPending}>
              <Send className="size-4" /> Request updated data
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-ink-faint">
              Request sent {new Date(data.requests[0].sentAt).toLocaleDateString()} — awaiting their response. If they
              didn&apos;t get the email, copy the link and share it directly.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => copyLink(data.requests[0].publicToken)}>
                <Copy className="size-4" /> Copy link
              </Button>
              <Button size="sm" variant="outline" onClick={handleSend} disabled={sendMutation.isPending}>
                <Send className="size-4" /> Resend request
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
