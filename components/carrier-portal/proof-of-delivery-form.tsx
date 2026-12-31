"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { MapPin, Camera } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { SignaturePad } from "@/components/logistics/signature-pad"
import { useCarrierFileUpload } from "@/hooks/use-carrier-file-upload"
import { getCurrentPosition } from "@/lib/use-geolocation"
import type { ProofOfDeliveryPayload } from "@/hooks/use-carrier-portal"

export function ProofOfDeliveryForm({
  entityType,
  entityId,
  onSubmit,
  isPending,
}: {
  entityType: string
  entityId: string
  onSubmit: (data: ProofOfDeliveryPayload) => Promise<void>
  isPending: boolean
}) {
  const [signature, setSignature] = useState<string | null>(null)
  const [signedByName, setSignedByName] = useState("")
  const [quantityDelivered, setQuantityDelivered] = useState("")
  const [damageNotes, setDamageNotes] = useState("")
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null)
  const [gpsPending, setGpsPending] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { upload, isUploading } = useCarrierFileUpload()

  async function handleCaptureLocation() {
    setGpsPending(true)
    try {
      const pos = await getCurrentPosition()
      setGps(pos)
      toast.success("Location captured")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't get location")
    } finally {
      setGpsPending(false)
    }
  }

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { fileUrl } = await upload(file, entityType, entityId)
      setPhotoUrl(fileUrl)
      toast.success("Photo attached")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Photo upload failed")
    }
  }

  async function handleSubmit() {
    if (!signature) {
      toast.error("Please capture a signature.")
      return
    }
    await onSubmit({
      signatureDataUrl: signature,
      signedByName: signedByName || undefined,
      photoUrl: photoUrl || undefined,
      gpsLat: gps?.lat,
      gpsLng: gps?.lng,
      quantityDelivered: quantityDelivered || undefined,
      damageNotes: damageNotes || undefined,
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Capture proof of delivery</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <SignaturePad onChange={setSignature} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="Received by (name)" value={signedByName} onChange={(e) => setSignedByName(e.target.value)} />
          <Input placeholder="Quantity delivered" value={quantityDelivered} onChange={(e) => setQuantityDelivered(e.target.value)} />
        </div>
        <Textarea placeholder="Damage notes (if any)" value={damageNotes} onChange={(e) => setDamageNotes(e.target.value)} rows={2} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleCaptureLocation} disabled={gpsPending}>
            <MapPin className="size-4" /> {gps ? `Location: ${gps.lat.toFixed(4)}, ${gps.lng.toFixed(4)}` : "Capture my location"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
            <Camera className="size-4" /> {photoUrl ? "Photo attached" : isUploading ? "Uploading..." : "Attach photo"}
          </Button>
          <input ref={fileInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoSelected} />
        </div>
        <Button type="button" onClick={handleSubmit} disabled={isPending || !signature}>
          {isPending ? "Saving..." : "Confirm delivery"}
        </Button>
      </CardContent>
    </Card>
  )
}
