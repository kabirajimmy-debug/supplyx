"use client"

import { useState } from "react"
import { toast } from "sonner"
import { UserPlus } from "lucide-react"

import { useTechnicians, useCreateTechnicianProfile, useOrgUserOptions } from "@/hooks/use-technicians"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"

function TechnicianForm({ onDone }: { onDone: () => void }) {
  const { data: usersData } = useOrgUserOptions()
  const createMutation = useCreateTechnicianProfile()
  const [userId, setUserId] = useState("")
  const [employeeId, setEmployeeId] = useState("")
  const [skills, setSkills] = useState("")
  const [phone, setPhone] = useState("")

  async function handleSubmit() {
    if (!userId) {
      toast.error("Please select a user.")
      return
    }
    try {
      await createMutation.mutateAsync({
        userId,
        employeeId: employeeId || undefined,
        skills: skills ? skills.split(",").map((s) => s.trim()).filter(Boolean) : [],
        certifications: [],
        phone: phone || undefined,
      })
      toast.success("Technician profile created")
      onDone()
    } catch {
      toast.error("Something went wrong")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">New technician</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-4">
        <Select value={userId || undefined} onValueChange={(v) => v && setUserId(v)}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select user" />
          </SelectTrigger>
          <SelectContent>
            {usersData?.users.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.name} ({u.email})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input placeholder="Employee ID" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} />
        <Input placeholder="Skills (comma-separated)" value={skills} onChange={(e) => setSkills(e.target.value)} />
        <Input placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </CardContent>
      <CardContent className="flex justify-end gap-2 pt-0">
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" size="sm" onClick={handleSubmit} disabled={createMutation.isPending}>
          {createMutation.isPending ? "Saving..." : "Add technician"}
        </Button>
      </CardContent>
    </Card>
  )
}

export function TechniciansList() {
  const { data } = useTechnicians()
  const [showForm, setShowForm] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {!showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <UserPlus className="size-4" /> Add technician
          </Button>
        )}
      </div>
      {showForm && <TechnicianForm onDone={() => setShowForm(false)} />}

      {data.technicians.length === 0 ? (
        <EmptyState icon={UserPlus} title="No technicians yet" description="Add a technician profile for an existing user to track their maintenance workload." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Skills</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3">Overdue</th>
                <th className="px-4 py-3">Completed</th>
              </tr>
            </thead>
            <tbody>
              {data.technicians.map((t) => (
                <tr key={t.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{t.user.name}</p>
                    <p className="text-xs text-ink-muted">{t.user.email}</p>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{t.skills.join(", ") || "—"}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-muted">{t.workload.activeWorkOrders}</td>
                  <td className="px-4 py-3">
                    {t.workload.overdueWorkOrders > 0 ? (
                      <StatusBadge label={String(t.workload.overdueWorkOrders)} tone="danger" />
                    ) : (
                      <span className="text-ink-faint">0</span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-ink-muted">{t.workload.completedWorkOrders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
