"use client"

import { useState } from "react"
import { toast } from "sonner"

import { useCreateEquipmentInspection } from "@/hooks/use-equipment-inspections"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export function EquipmentInspectionForm({ equipmentId, onDone }: { equipmentId: string; onDone: () => void }) {
  const createMutation = useCreateEquipmentInspection()
  const [condition, setCondition] = useState("GOOD")
  const [notes, setNotes] = useState("")

  async function handleSubmit() {
    try {
      const result = await createMutation.mutateAsync({ equipmentId, condition: condition as never, notes: notes || undefined })
      toast.success(result.generatedWorkOrderId ? "Inspection recorded — a critical work order was auto-created" : "Inspection recorded")
      onDone()
    } catch {
      toast.error("Something went wrong")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Record inspection</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Select value={condition} onValueChange={(v) => v && setCondition(v)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="EXCELLENT">Excellent</SelectItem>
            <SelectItem value="GOOD">Good</SelectItem>
            <SelectItem value="FAIR">Fair</SelectItem>
            <SelectItem value="POOR">Poor</SelectItem>
            <SelectItem value="CRITICAL">Critical — will auto-open a work order</SelectItem>
          </SelectContent>
        </Select>
        <Textarea placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
      </CardContent>
      <CardContent className="flex justify-end gap-2 pt-0">
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" size="sm" onClick={handleSubmit} disabled={createMutation.isPending}>
          {createMutation.isPending ? "Saving..." : "Save inspection"}
        </Button>
      </CardContent>
    </Card>
  )
}
