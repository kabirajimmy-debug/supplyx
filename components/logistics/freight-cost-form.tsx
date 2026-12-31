"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAddFreightCost } from "@/hooks/use-shipments"

const COST_TYPES = [
  "freight",
  "fuel_surcharge",
  "insurance",
  "duty",
  "tax",
  "port_charges",
  "handling",
  "storage",
  "demurrage",
  "detention",
  "last_mile",
  "other",
] as const

export function FreightCostForm({ shipmentId }: { shipmentId: string }) {
  const [type, setType] = useState<(typeof COST_TYPES)[number]>("freight")
  const [amount, setAmount] = useState("")
  const addCost = useAddFreightCost(shipmentId)

  async function handleAdd() {
    const value = Number(amount)
    if (!amount || Number.isNaN(value)) {
      toast.error("Enter a valid amount")
      return
    }
    try {
      await addCost.mutateAsync({ type, amount: value, currency: "USD" })
      setAmount("")
      toast.success("Cost added")
    } catch {
      toast.error("Couldn't add cost")
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={type} onValueChange={(v) => v && setType(v as (typeof COST_TYPES)[number])}>
        <SelectTrigger className="w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {COST_TYPES.map((t) => (
            <SelectItem key={t} value={t} className="capitalize">
              {t.replaceAll("_", " ")}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input type="number" step="0.01" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-32" />
      <Button type="button" size="sm" variant="outline" onClick={handleAdd} disabled={addCost.isPending}>
        <Plus className="size-4" /> Add cost
      </Button>
    </div>
  )
}
