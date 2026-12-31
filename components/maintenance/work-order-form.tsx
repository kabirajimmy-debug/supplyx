"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { Sparkles } from "lucide-react"

import { workOrderSchema, type WorkOrderInput } from "@/lib/validations/maintenance"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { useCreateWorkOrder, useEquipmentOptions } from "@/hooks/use-maintenance"
import { useMaintenanceGuidance } from "@/hooks/use-ai"

function numberField(field: { value: number | undefined; onChange: (v: number | undefined) => void }) {
  return {
    value: field.value ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value)),
  }
}

export function WorkOrderForm() {
  const { data: equipmentData } = useEquipmentOptions()
  const createMutation = useCreateWorkOrder()
  const guidanceMutation = useMaintenanceGuidance()

  const form = useForm<WorkOrderInput>({
    resolver: zodResolver(workOrderSchema),
    // Validate on touch (blur) or submit attempt — never eagerly on mount,
    // which is what previously made "Please select equipment." appear
    // before the user had done anything.
    mode: "onTouched",
    defaultValues: {
      equipmentId: "",
      title: "",
      type: "CM",
      priority: "MEDIUM",
      description: "",
      scheduledAt: "",
      scheduledCompletionAt: "",
      estimatedHours: undefined,
      technicianId: "",
    },
  })

  const type = form.watch("type")
  const equipmentId = form.watch("equipmentId")
  const description = form.watch("description") ?? ""

  async function handleGetGuidance() {
    if (!equipmentId || !description.trim()) return
    try {
      await guidanceMutation.mutateAsync({ equipmentId, description })
    } catch (error) {
      const message = error instanceof Error ? error.message : ""
      toast.error(message.includes("503") ? "AI guidance isn't configured yet." : "Couldn't get guidance — please try again.")
    }
  }

  async function onSubmit(data: WorkOrderInput) {
    try {
      await createMutation.mutateAsync(data)
      toast.success("Work order created")
      form.reset()
      guidanceMutation.reset()
    } catch {
      toast.error("Something went wrong")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-5">
          <FormField
            control={form.control}
            name="equipmentId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Equipment</FormLabel>
                <Select value={field.value || "__none"} onValueChange={(v) => v && v !== "__none" && field.onChange(v)}>
                  <FormControl>
                    <SelectTrigger className="w-full" onBlur={field.onBlur}>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="__none" disabled>
                      Select
                    </SelectItem>
                    {equipmentData?.equipment.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.assetNumber ? `${e.assetNumber} — ${e.name}` : e.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Title</FormLabel>
                <FormControl>
                  <Input placeholder="Unusual noise" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="CM">Corrective (ad hoc)</SelectItem>
                    <SelectItem value="PM">Preventive (recurring)</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Priority</FormLabel>
                <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                    <SelectItem value="CRITICAL">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="scheduledAt"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Scheduled start</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="scheduledCompletionAt"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Scheduled completion</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="estimatedHours"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Estimated hours</FormLabel>
                <FormControl>
                  <Input type="number" step="0.5" {...numberField(field)} />
                </FormControl>
              </FormItem>
            )}
          />
          {type === "PM" ? (
            <FormField
              control={form.control}
              name="recurrenceDays"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Every N days</FormLabel>
                  <FormControl>
                    <Input type="number" {...numberField(field)} />
                  </FormControl>
                </FormItem>
              )}
            />
          ) : (
            <div />
          )}
        </div>
        {type === "CM" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleGetGuidance}
            disabled={!equipmentId || !description.trim() || guidanceMutation.isPending}
          >
            <Sparkles className="size-4" /> {guidanceMutation.isPending ? "Thinking..." : "Get AI guidance"}
          </Button>
        )}
        {guidanceMutation.data && (
          <div className="space-y-2 rounded-xl bg-muted p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-ink">Possible causes</span>
              <StatusBadge
                label={`${guidanceMutation.data.guidance.severity} severity`}
                tone={
                  guidanceMutation.data.guidance.severity === "CRITICAL"
                    ? "danger"
                    : guidanceMutation.data.guidance.severity === "HIGH"
                      ? "warning"
                      : "info"
                }
              />
            </div>
            <ul className="list-inside list-disc space-y-0.5 text-ink-muted">
              {guidanceMutation.data.guidance.possibleCauses.map((cause, i) => (
                <li key={i}>{cause}</li>
              ))}
            </ul>
            <p className="font-semibold text-ink">Recommended actions</p>
            <ul className="list-inside list-decimal space-y-0.5 text-ink-muted">
              {guidanceMutation.data.guidance.recommendedActions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
            {guidanceMutation.data.guidance.safetyPrecautions.length > 0 && (
              <>
                <p className="font-semibold text-ink">Safety precautions</p>
                <ul className="list-inside list-disc space-y-0.5 text-ink-muted">
                  {guidanceMutation.data.guidance.safetyPrecautions.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </>
            )}
            {guidanceMutation.data.guidance.recommendedSpareParts.length > 0 && (
              <p>
                <span className="font-semibold text-ink">Likely spare parts: </span>
                <span className="text-ink-muted">{guidanceMutation.data.guidance.recommendedSpareParts.join(", ")}</span>
              </p>
            )}
            {guidanceMutation.data.guidance.shouldMarkCritical && (
              <p className="font-medium text-danger">Suggests marking this work order CRITICAL priority.</p>
            )}
            <p className="text-xs text-ink-faint">AI-suggested — verify before acting on it.</p>
          </div>
        )}
        <div>
          <Button type="submit" size="sm" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Saving..." : "Create work order"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
