"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus } from "lucide-react"

import { useWorkCenters, useCreateWorkCenter, type WorkCenter } from "@/hooks/use-manufacturing"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"

export function WorkCentersManagement() {
  const { data } = useWorkCenters()
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [laborRate, setLaborRate] = useState("")
  const [machineRate, setMachineRate] = useState("")
  const createMutation = useCreateWorkCenter()

  async function handleAdd() {
    if (!name) {
      toast.error("Name is required")
      return
    }
    try {
      await createMutation.mutateAsync({
        name,
        description: description || undefined,
        laborRatePerHour: laborRate ? Number(laborRate) : undefined,
        machineRatePerHour: machineRate ? Number(machineRate) : undefined,
      })
      setName("")
      setDescription("")
      setLaborRate("")
      setMachineRate("")
      toast.success("Work center added")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't add work center")
    }
  }

  const columns: SheetColumn<WorkCenter>[] = [
    { key: "name", label: "Name" },
    { key: "description", label: "Description", render: (w) => w.description ?? "—" },
    { key: "laborRatePerHour", label: "Labor rate/hr", align: "right", render: (w) => w.laborRatePerHour ?? "—" },
    { key: "machineRatePerHour", label: "Machine rate/hr", align: "right", render: (w) => w.machineRatePerHour ?? "—" },
  ]

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        A physical or logical production resource (a machine, line, or station) — routings reference these to describe where each
        operation happens.
      </p>
      {data.workCenters.length === 0 ? (
        <p className="text-sm text-ink-faint">No work centers yet.</p>
      ) : (
        <SheetTable columns={columns} rows={data.workCenters} getRowKey={(w) => w.id} />
      )}
      <div className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-5">
        <Input placeholder="Name (e.g. Cutting Line A)" value={name} onChange={(e) => setName(e.target.value)} className="sm:col-span-2" />
        <Input placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <Input type="number" step="0.01" placeholder="Labor rate/hr" value={laborRate} onChange={(e) => setLaborRate(e.target.value)} />
        <Input type="number" step="0.01" placeholder="Machine rate/hr" value={machineRate} onChange={(e) => setMachineRate(e.target.value)} />
        <Button type="button" onClick={handleAdd} disabled={createMutation.isPending} className="sm:col-span-5">
          <Plus className="size-4" /> Add work center
        </Button>
      </div>
    </div>
  )
}
