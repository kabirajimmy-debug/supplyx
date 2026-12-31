"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Copy, ExternalLink } from "lucide-react"

import { useOwnSustainabilityProfile, useUpdateSustainabilityProfile } from "@/hooks/use-sustainability"
import { useFileUpload } from "@/hooks/use-file-upload"
import { SustainabilityFieldsForm } from "@/components/sustainability/sustainability-fields-form"
import { EvidenceUploadList } from "@/components/sustainability/evidence-upload-list"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EMPTY_SUSTAINABILITY_DRAFT, dataToDraft, draftToInput, type SustainabilityFormDraft } from "@/lib/validations/sustainability"

export function SustainabilityProfileForm() {
  const { data: profile, isLoading } = useOwnSustainabilityProfile()
  const updateMutation = useUpdateSustainabilityProfile()
  const { upload } = useFileUpload()

  const [draft, setDraft] = useState<SustainabilityFormDraft>(EMPTY_SUSTAINABILITY_DRAFT)
  const [isPublished, setIsPublished] = useState(false)
  const [loadedFromProfile, setLoadedFromProfile] = useState(false)

  // Load real saved data into the editable draft once, the first time it arrives.
  if (profile && !loadedFromProfile) {
    setDraft(dataToDraft(profile))
    setIsPublished(profile.isPublished)
    setLoadedFromProfile(true)
  }

  async function handleSubmit() {
    try {
      await updateMutation.mutateAsync({ ...draftToInput(draft), isPublished })
      toast.success("Sustainability profile saved")
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  async function handleCopyPublicLink() {
    if (!profile) return
    const url = `${window.location.origin}/sustainability/company/${profile.orgId}`
    try {
      await navigator.clipboard.writeText(url)
      toast.success("Public link copied — anyone with it can view this published profile")
    } catch {
      toast.error("Couldn't copy the link")
    }
  }

  if (isLoading) return null

  return (
    <div className="space-y-6">
      <Card className="border-info/30 bg-info-tint/40">
        <CardContent className="p-4 text-sm text-info">
          This is your organization&apos;s own sustainability record — filled in by you, shown exactly as labeled
          (self-declared vs. third-party verified), never upgraded to sound more certain than it is. It&apos;s
          invisible to everyone — buyers who have you as a supplier, and anyone with the public link — until you
          publish it below.
        </CardContent>
      </Card>

      <SustainabilityFieldsForm draft={draft} onChange={setDraft} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Evidence</CardTitle>
        </CardHeader>
        <CardContent>
          <EvidenceUploadList
            evidenceUrls={draft.evidenceUrls}
            onChange={(evidenceUrls) => setDraft((d) => ({ ...d, evidenceUrls }))}
            upload={(file) => upload(file, "OrganizationSustainabilityProfile", "self")}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex items-center gap-3">
            <Checkbox checked={isPublished} onCheckedChange={(c) => setIsPublished(!!c)} />
            <div>
              <p className="text-sm font-medium text-ink">Publish this profile</p>
              <p className="text-xs text-ink-muted">
                Off by default. Once on: buyers who have you as a Trading Community supplier can see it, and a public
                link becomes viewable by anyone you share it with.
              </p>
            </div>
          </div>
          {profile?.isPublished && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 p-3">
              <span className="text-xs text-ink-muted">Public link:</span>
              <code className="flex-1 truncate text-xs text-ink">/sustainability/company/{profile.orgId}</code>
              <Button type="button" size="sm" variant="outline" onClick={handleCopyPublicLink}>
                <Copy className="size-3.5" /> Copy
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                render={<a href={`/sustainability/company/${profile.orgId}`} target="_blank" rel="noreferrer" />}
                nativeButton={false}
              >
                <ExternalLink className="size-3.5" /> Open
              </Button>
            </div>
          )}
          {isPublished && !profile?.isPublished && (
            <p className="text-xs text-ink-faint">Save changes to generate the public link.</p>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSubmit} disabled={updateMutation.isPending}>
          {updateMutation.isPending ? "Saving..." : "Save changes"}
        </Button>
      </div>
    </div>
  )
}
