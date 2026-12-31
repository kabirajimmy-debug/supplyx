"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useCreatePurchaseOrder } from "@/hooks/use-purchase-orders"

export function GeneratePoFromQuote() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const quotationId = searchParams.get("quotationId") ?? ""
  const createMutation = useCreatePurchaseOrder()
  const [done, setDone] = useState(false)

  async function handleGenerate() {
    try {
      const po = await createMutation.mutateAsync({ quotationId })
      toast.success("Purchase order generated")
      setDone(true)
      router.push(`/dashboard/procurement/purchase-orders/${(po as { id: string }).id}`)
    } catch {
      toast.error("Couldn't generate PO — please try again")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Generate purchase order</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-ink-muted">
        <p>This creates a draft Purchase Order populated from the awarded quotation&apos;s lines and pricing.</p>
        <Button onClick={handleGenerate} disabled={createMutation.isPending || done || !quotationId}>
          {createMutation.isPending ? "Generating..." : "Generate PO"}
        </Button>
      </CardContent>
    </Card>
  )
}
