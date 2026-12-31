"use client"

import { useState } from "react"
import { toast } from "sonner"

import { useSubmitPublicSustainabilityResponse, usePublicSustainabilityUpload } from "@/hooks/use-public-sustainability"
import { SustainabilityFieldsForm } from "@/components/sustainability/sustainability-fields-form"
import { EvidenceUploadList } from "@/components/sustainability/evidence-upload-list"
import { Button } from "@/components/ui/button"
import { EMPTY_SUSTAINABILITY_DRAFT, dataToDraft, draftToInput, type SustainabilityFormDraft } from "@/lib/validations/sustainability"
import type { PublicSustainabilityRequest } from "@/hooks/use-public-sustainability"

export function PublicSustainabilityForm({ token, request }: { token: string; request: PublicSustainabilityRequest }) {
  const [draft, setDraft] = useState<SustainabilityFormDraft>(() =>
    request.status === "SUBMITTED" ? dataToDraft(request) : EMPTY_SUSTAINABILITY_DRAFT
  )
  const [submitted, setSubmitted] = useState(false)
  const submitMutation = useSubmitPublicSustainabilityResponse(token)
  const uploadMutation = usePublicSustainabilityUpload(token)

  async function handleSubmit() {
    try {
      await submitMutation.mutateAsync(draftToInput(draft))
      setSubmitted(true)
      toast.success("Sustainability information submitted")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't submit")
    }
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-success/30 bg-success-tint p-4 text-sm text-success">
        Thank you — your sustainability information has been submitted to {request.org.name}. You can revisit this
        link any time to update it.
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <SustainabilityFieldsForm draft={draft} onChange={setDraft} />

      <div className="space-y-2 rounded-2xl border border-border bg-card p-6">
        <h3 className="text-base font-semibold">Evidence</h3>
        <EvidenceUploadList
          evidenceUrls={draft.evidenceUrls}
          onChange={(evidenceUrls) => setDraft((d) => ({ ...d, evidenceUrls }))}
          upload={(file) => uploadMutation.mutateAsync(file)}
        />
      </div>

      <Button onClick={handleSubmit} disabled={submitMutation.isPending} className="w-full">
        {submitMutation.isPending ? "Submitting..." : "Submit"}
      </Button>
    </div>
  )
}
