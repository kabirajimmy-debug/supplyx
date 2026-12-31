"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Play, Pause, PackageX, Ban, CheckCircle2 } from "lucide-react"

import {
  useWorkOrder,
  useWorkOrderStatus,
  useCompleteWorkOrder,
  useAddWorkOrderTask,
  useUpdateWorkOrderTask,
  useAddLaborEntry,
  useAssignWorkOrderCosts,
} from "@/hooks/use-maintenance"
import { useOrgUserOptions } from "@/hooks/use-technicians"
import { useVendorOptions } from "@/hooks/use-vendors"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { WORK_ORDER_STATUS_CONFIG, WORK_ORDER_PRIORITY_CONFIG } from "@/lib/status-config"
import { SparePartForm } from "@/components/maintenance/spare-part-form"
import { Plus } from "lucide-react"

function LaborSection({ workOrderId, entries, editable }: { workOrderId: string; entries: { id: string; startTime: string; endTime: string | null; hoursWorked: number | null; laborCost: string | null; technician: { name: string } }[]; editable: boolean }) {
  const { data: usersData } = useOrgUserOptions()
  const addEntry = useAddLaborEntry(workOrderId)
  const [technicianId, setTechnicianId] = useState("")
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const [hourlyRate, setHourlyRate] = useState("")

  async function handleAdd() {
    if (!technicianId || !startTime) {
      toast.error("Please select a technician and start time.")
      return
    }
    try {
      await addEntry.mutateAsync({
        technicianId,
        startTime,
        endTime: endTime || undefined,
        hourlyRate: hourlyRate ? Number(hourlyRate) : undefined,
      })
      setStartTime("")
      setEndTime("")
      setHourlyRate("")
      toast.success("Labor entry logged")
    } catch {
      toast.error("Couldn't log labor entry")
    }
  }

  const totalLaborCost = entries.reduce((sum, e) => sum + Number(e.laborCost ?? 0), 0)

  return (
    <div className="space-y-3">
      {entries.length === 0 ? (
        <p className="text-sm text-ink-faint">No labor logged yet.</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center justify-between">
              <span className="text-ink">
                {e.technician.name} — {new Date(e.startTime).toLocaleString()}
                {e.endTime && ` → ${new Date(e.endTime).toLocaleTimeString()}`}
              </span>
              <span className="tabular-nums text-ink-muted">
                {e.hoursWorked != null ? `${e.hoursWorked.toFixed(1)}h` : "in progress"} {e.laborCost && `· $${Number(e.laborCost).toFixed(2)}`}
              </span>
            </li>
          ))}
          <li className="flex items-center justify-between border-t border-border pt-1.5 font-medium">
            <span className="text-ink">Total labor cost</span>
            <span className="tabular-nums text-ink">${totalLaborCost.toFixed(2)}</span>
          </li>
        </ul>
      )}
      {editable && (
        <div className="flex flex-wrap items-end gap-2">
          <Select value={technicianId || undefined} onValueChange={(v) => v && setTechnicianId(v)}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Technician" />
            </SelectTrigger>
            <SelectContent>
              {usersData?.users.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-44" />
          <Input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-44" placeholder="End (optional)" />
          <Input type="number" step="0.01" placeholder="Rate/hr" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} className="w-24" />
          <Button type="button" size="sm" variant="outline" onClick={handleAdd} disabled={addEntry.isPending}>
            Log
          </Button>
        </div>
      )}
    </div>
  )
}

function CostsSection({
  workOrderId,
  vendor,
  vendorCost,
  otherCost,
  partsCost,
  laborCost,
  editable,
}: {
  workOrderId: string
  vendor: { id: string; name: string } | null
  vendorCost: string | null
  otherCost: string | null
  partsCost: number
  laborCost: number
  editable: boolean
}) {
  const { data: vendorsData } = useVendorOptions()
  const assignCosts = useAssignWorkOrderCosts(workOrderId)
  const [vendorId, setVendorId] = useState(vendor?.id ?? "")
  const [vCost, setVCost] = useState(vendorCost ?? "")
  const [oCost, setOCost] = useState(otherCost ?? "")

  async function handleSave() {
    try {
      await assignCosts.mutateAsync({
        vendorId: vendorId || null,
        vendorCost: vCost ? Number(vCost) : null,
        otherCost: oCost ? Number(oCost) : null,
      })
      toast.success("Costs updated")
    } catch {
      toast.error("Couldn't update costs")
    }
  }

  const total = partsCost + laborCost + Number(vCost || 0) + Number(oCost || 0)

  return (
    <div className="space-y-3 text-sm">
      <div className="flex justify-between">
        <span className="text-ink-muted">Parts</span>
        <span className="tabular-nums text-ink">${partsCost.toFixed(2)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-ink-muted">Labor</span>
        <span className="tabular-nums text-ink">${laborCost.toFixed(2)}</span>
      </div>
      {editable ? (
        <>
          <div className="flex items-center gap-2">
            <Select value={vendorId || undefined} onValueChange={(v) => setVendorId(v ?? "")}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Vendor" />
              </SelectTrigger>
              <SelectContent>
                {vendorsData?.vendors.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input type="number" step="0.01" placeholder="Vendor cost" value={vCost} onChange={(e) => setVCost(e.target.value)} className="w-28" />
            <Input type="number" step="0.01" placeholder="Other cost" value={oCost} onChange={(e) => setOCost(e.target.value)} className="w-28" />
            <Button type="button" size="sm" variant="outline" onClick={handleSave} disabled={assignCosts.isPending}>
              Save
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="flex justify-between">
            <span className="text-ink-muted">Vendor {vendor && `(${vendor.name})`}</span>
            <span className="tabular-nums text-ink">${Number(vendorCost ?? 0).toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Other</span>
            <span className="tabular-nums text-ink">${Number(otherCost ?? 0).toFixed(2)}</span>
          </div>
        </>
      )}
      <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
        <span className="text-ink">Total</span>
        <span className="tabular-nums text-ink">${total.toFixed(2)}</span>
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border py-2 text-sm last:border-0">
      <span className="text-ink-muted">{label}</span>
      <span className="font-medium text-ink">{value ?? "—"}</span>
    </div>
  )
}

function TaskChecklist({ workOrderId, tasks, editable }: { workOrderId: string; tasks: { id: string; description: string; completed: boolean }[]; editable: boolean }) {
  const addTask = useAddWorkOrderTask(workOrderId)
  const updateTask = useUpdateWorkOrderTask(workOrderId)
  const [newTask, setNewTask] = useState("")

  async function handleAdd() {
    if (!newTask.trim()) return
    try {
      await addTask.mutateAsync(newTask)
      setNewTask("")
    } catch {
      toast.error("Couldn't add task")
    }
  }

  async function handleToggle(taskId: string, completed: boolean) {
    try {
      await updateTask.mutateAsync({ taskId, completed })
    } catch {
      toast.error("Couldn't update task")
    }
  }

  return (
    <div className="space-y-2">
      {tasks.length === 0 ? (
        <p className="text-sm text-ink-faint">No checklist items yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-2 text-sm">
              <Checkbox checked={t.completed} disabled={!editable || updateTask.isPending} onCheckedChange={(v) => handleToggle(t.id, !!v)} />
              <span className={t.completed ? "text-ink-faint line-through" : "text-ink"}>{t.description}</span>
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <div className="flex gap-2 pt-1">
          <Input placeholder="Add a task" value={newTask} onChange={(e) => setNewTask(e.target.value)} className="h-8 text-sm" />
          <Button type="button" size="icon-sm" variant="outline" onClick={handleAdd} disabled={addTask.isPending}>
            <Plus className="size-4" />
          </Button>
        </div>
      )}
    </div>
  )
}

const OPEN_STATUSES = ["DRAFT", "REQUESTED", "APPROVED", "SCHEDULED", "IN_PROGRESS", "WAITING_FOR_PARTS", "ON_HOLD"]

export function WorkOrderDetail({ id }: { id: string }) {
  const { data: wo } = useWorkOrder(id)
  const statusMutation = useWorkOrderStatus(id)
  const completeMutation = useCompleteWorkOrder(id)
  const [showComplete, setShowComplete] = useState(false)
  const [resolutionNotes, setResolutionNotes] = useState("")
  const [actualHours, setActualHours] = useState("")

  const config = WORK_ORDER_STATUS_CONFIG[wo.status] ?? { label: wo.status, tone: "faint" as const }
  const priorityConfig = WORK_ORDER_PRIORITY_CONFIG[wo.priority] ?? { label: wo.priority, tone: "faint" as const }
  const isOpen = OPEN_STATUSES.includes(wo.status)
  const partsCost = wo.partsUsed.reduce((sum, p) => sum + Number(p.qtyUsed) * Number(p.product.cost ?? 0), 0)
  const laborCost = wo.laborEntries.reduce((sum, e) => sum + Number(e.laborCost ?? 0), 0)

  async function handleTransition(status: string) {
    try {
      await statusMutation.mutateAsync(status)
      toast.success("Status updated")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update status")
    }
  }

  async function handleComplete() {
    try {
      await completeMutation.mutateAsync({
        resolutionNotes: resolutionNotes || undefined,
        actualHours: actualHours ? Number(actualHours) : undefined,
      })
      toast.success("Work order completed")
      setShowComplete(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't complete work order")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{wo.workOrderNumber ?? `Work order`}{wo.title && ` — ${wo.title}`}</h2>
            <StatusBadge label={config.label} tone={config.tone} />
            <StatusBadge label={priorityConfig.label} tone={priorityConfig.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            <Link href={`/dashboard/maintenance/equipment/${wo.equipment.id}`} className="hover:underline">
              {wo.equipment.assetNumber ?? wo.equipment.name}
            </Link>
            {wo.technician && ` · ${wo.technician.name}`}
          </p>
        </div>
        {isOpen && (
          <div className="flex flex-wrap gap-2">
            {wo.status !== "IN_PROGRESS" && (
              <Button size="sm" variant="outline" onClick={() => handleTransition("IN_PROGRESS")} disabled={statusMutation.isPending}>
                <Play className="size-4" /> Start
              </Button>
            )}
            {wo.status !== "ON_HOLD" && (
              <Button size="sm" variant="outline" onClick={() => handleTransition("ON_HOLD")} disabled={statusMutation.isPending}>
                <Pause className="size-4" /> Hold
              </Button>
            )}
            {wo.status !== "WAITING_FOR_PARTS" && (
              <Button size="sm" variant="outline" onClick={() => handleTransition("WAITING_FOR_PARTS")} disabled={statusMutation.isPending}>
                <PackageX className="size-4" /> Waiting for parts
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setShowComplete((v) => !v)}>
              <CheckCircle2 className="size-4" /> Complete
            </Button>
            <Button size="sm" variant="destructive" onClick={() => handleTransition("CANCELLED")} disabled={statusMutation.isPending}>
              <Ban className="size-4" /> Cancel
            </Button>
          </div>
        )}
      </div>

      {showComplete && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Complete work order</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <label className="text-xs font-medium text-ink-muted">Resolution notes (diagnosis, actions taken, findings)</label>
              <Textarea rows={3} value={resolutionNotes} onChange={(e) => setResolutionNotes(e.target.value)} />
            </div>
            <div className="w-40">
              <label className="text-xs font-medium text-ink-muted">Actual hours spent</label>
              <Input type="number" step="0.5" value={actualHours} onChange={(e) => setActualHours(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setShowComplete(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleComplete} disabled={completeMutation.isPending}>
                {completeMutation.isPending ? "Completing..." : "Mark completed"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoRow label="Type" value={wo.type === "PM" ? "Preventive" : "Corrective"} />
            <InfoRow label="Description" value={wo.description} />
            <InfoRow label="Requested" value={wo.requestedAt && new Date(wo.requestedAt).toLocaleDateString()} />
            <InfoRow label="Scheduled start" value={wo.scheduledAt && new Date(wo.scheduledAt).toLocaleDateString()} />
            <InfoRow label="Scheduled completion" value={wo.scheduledCompletionAt && new Date(wo.scheduledCompletionAt).toLocaleDateString()} />
            <InfoRow label="Started" value={wo.startedAt && new Date(wo.startedAt).toLocaleString()} />
            <InfoRow label="Completed" value={wo.completedAt && new Date(wo.completedAt).toLocaleString()} />
            <InfoRow label="Estimated hours" value={wo.estimatedHours} />
            <InfoRow label="Actual hours" value={wo.actualHours} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resolution notes</CardTitle>
          </CardHeader>
          <CardContent>
            {wo.resolutionNotes ? (
              <p className="whitespace-pre-wrap text-sm text-ink">{wo.resolutionNotes}</p>
            ) : (
              <p className="text-sm text-ink-faint">No resolution notes yet — added when the work order is completed.</p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Task checklist</CardTitle>
          </CardHeader>
          <CardContent>
            <TaskChecklist workOrderId={id} tasks={wo.tasks} editable={isOpen} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Labor</CardTitle>
          </CardHeader>
          <CardContent>
            <LaborSection workOrderId={id} entries={wo.laborEntries} editable={isOpen} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Costs</CardTitle>
          </CardHeader>
          <CardContent>
            <CostsSection
              workOrderId={id}
              vendor={wo.vendor}
              vendorCost={wo.vendorCost}
              otherCost={wo.otherCost}
              partsCost={partsCost}
              laborCost={laborCost}
              editable={isOpen}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Spare parts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {isOpen && <SparePartForm workOrderId={id} />}
            {wo.partsUsed.length === 0 ? (
              <p className="text-sm text-ink-faint">No parts consumed yet.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {wo.partsUsed.map((p) => (
                  <li key={p.id} className="flex items-center justify-between">
                    <span className="text-ink">
                      {p.product.name} <span className="text-ink-faint">({p.product.sku})</span>
                    </span>
                    <span className="tabular-nums text-ink-muted">
                      {Number(p.qtyUsed)} &times; ${Number(p.product.cost ?? 0).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
