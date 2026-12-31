"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus, Check, X, ArrowRightCircle, ClipboardList } from "lucide-react"

import {
  useMaintenanceRequests,
  useCreateMaintenanceRequest,
  useReviewMaintenanceRequest,
  useConvertMaintenanceRequest,
  type MaintenanceRequestListItem,
} from "@/hooks/use-maintenance-requests"
import { useEquipmentOptions } from "@/hooks/use-maintenance"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { WORK_ORDER_PRIORITY_CONFIG } from "@/lib/status-config"
import { EmptyState } from "@/components/empty-state"

const REQUEST_STATUS_CONFIG: Record<string, { label: string; tone: "faint" | "info" | "success" | "danger" | "warning" }> = {
  SUBMITTED: { label: "Submitted", tone: "faint" },
  UNDER_REVIEW: { label: "Under Review", tone: "info" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CONVERTED: { label: "Converted", tone: "success" },
}

function RequestForm({ onDone }: { onDone: () => void }) {
  const { data: equipmentData } = useEquipmentOptions()
  const createMutation = useCreateMaintenanceRequest()
  const [title, setTitle] = useState("")
  const [equipmentId, setEquipmentId] = useState("")
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState("MEDIUM")
  const [location, setLocation] = useState("")

  async function handleSubmit() {
    if (!title.trim() || !description.trim()) {
      toast.error("Please fill in a title and description.")
      return
    }
    try {
      await createMutation.mutateAsync({ title, equipmentId: equipmentId || undefined, description, priority: priority as never, location: location || undefined })
      toast.success("Request submitted")
      onDone()
    } catch {
      toast.error("Something went wrong")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">New maintenance request</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Select value={equipmentId || undefined} onValueChange={(v) => setEquipmentId(v ?? "")}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Equipment (optional)" />
          </SelectTrigger>
          <SelectContent>
            {equipmentData?.equipment.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.assetNumber ? `${e.assetNumber} — ${e.name}` : e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Textarea className="sm:col-span-2" placeholder="Describe the problem" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
        <Select value={priority} onValueChange={(v) => v && setPriority(v)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="LOW">Low</SelectItem>
            <SelectItem value="MEDIUM">Medium</SelectItem>
            <SelectItem value="HIGH">High</SelectItem>
            <SelectItem value="CRITICAL">Critical</SelectItem>
          </SelectContent>
        </Select>
        <Input placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
      </CardContent>
      <CardContent className="flex justify-end gap-2 pt-0">
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" size="sm" onClick={handleSubmit} disabled={createMutation.isPending}>
          {createMutation.isPending ? "Submitting..." : "Submit request"}
        </Button>
      </CardContent>
    </Card>
  )
}

function RequestRow({ request }: { request: MaintenanceRequestListItem }) {
  const reviewMutation = useReviewMaintenanceRequest(request.id)
  const convertMutation = useConvertMaintenanceRequest(request.id)
  const config = REQUEST_STATUS_CONFIG[request.status] ?? { label: request.status, tone: "faint" as const }
  const priorityConfig = WORK_ORDER_PRIORITY_CONFIG[request.priority] ?? { label: request.priority, tone: "faint" as const }

  async function handleReview(decision: "APPROVED" | "REJECTED") {
    try {
      await reviewMutation.mutateAsync({ decision })
      toast.success(decision === "APPROVED" ? "Request approved" : "Request rejected")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't review request")
    }
  }

  async function handleConvert() {
    try {
      await convertMutation.mutateAsync()
      toast.success("Converted to work order")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't convert request")
    }
  }

  return (
    <tr className="border-b border-border last:border-0">
      <td className="px-4 py-3">
        <p className="font-medium text-ink">{request.title}</p>
        <p className="text-xs text-ink-muted">{request.description}</p>
      </td>
      <td className="px-4 py-3 text-ink-muted">{request.equipment?.assetNumber ?? request.equipment?.name ?? "—"}</td>
      <td className="px-4 py-3 text-ink-muted">{request.requester.name}</td>
      <td className="px-4 py-3">
        <StatusBadge label={priorityConfig.label} tone={priorityConfig.tone} />
      </td>
      <td className="px-4 py-3">
        <StatusBadge label={config.label} tone={config.tone} />
      </td>
      <td className="px-4 py-3">
        {(request.status === "SUBMITTED" || request.status === "UNDER_REVIEW") && (
          <div className="flex gap-1">
            <Button size="icon-sm" variant="outline" onClick={() => handleReview("APPROVED")} disabled={reviewMutation.isPending}>
              <Check className="size-4 text-success" />
            </Button>
            <Button size="icon-sm" variant="outline" onClick={() => handleReview("REJECTED")} disabled={reviewMutation.isPending}>
              <X className="size-4 text-danger" />
            </Button>
          </div>
        )}
        {request.status === "APPROVED" && (
          <Button size="sm" variant="outline" onClick={handleConvert} disabled={convertMutation.isPending}>
            <ArrowRightCircle className="size-4" /> Convert
          </Button>
        )}
      </td>
    </tr>
  )
}

export function MaintenanceRequestsList() {
  const { data } = useMaintenanceRequests()
  const [showForm, setShowForm] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {!showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="size-4" /> New request
          </Button>
        )}
      </div>
      {showForm && <RequestForm onDone={() => setShowForm(false)} />}

      {data.requests.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No maintenance requests yet" description="Anyone can submit a request; approved ones convert into real work orders." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-3">Request</th>
                <th className="px-4 py-3">Equipment</th>
                <th className="px-4 py-3">Requester</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.requests.map((r) => (
                <RequestRow key={r.id} request={r} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
