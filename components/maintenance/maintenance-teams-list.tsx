"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Users, Plus } from "lucide-react"

import { useMaintenanceTeams, useCreateMaintenanceTeam, useAddTeamMember } from "@/hooks/use-technicians"
import { useTechnicians } from "@/hooks/use-technicians"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { EmptyState } from "@/components/empty-state"

function AddMemberControl({ teamId, existingIds }: { teamId: string; existingIds: string[] }) {
  const { data: techData } = useTechnicians()
  const addMember = useAddTeamMember(teamId)
  const [technicianId, setTechnicianId] = useState("")

  const available = techData.technicians.filter((t) => !existingIds.includes(t.id))

  async function handleAdd() {
    if (!technicianId) return
    try {
      await addMember.mutateAsync(technicianId)
      setTechnicianId("")
      toast.success("Member added")
    } catch {
      toast.error("Couldn't add member")
    }
  }

  if (available.length === 0) return null

  return (
    <div className="flex gap-2">
      <Select value={technicianId || undefined} onValueChange={(v) => v && setTechnicianId(v)}>
        <SelectTrigger className="w-48">
          <SelectValue placeholder="Add member" />
        </SelectTrigger>
        <SelectContent>
          {available.map((t) => (
            <SelectItem key={t.id} value={t.id}>
              {t.user.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="button" size="sm" variant="outline" onClick={handleAdd} disabled={addMember.isPending}>
        Add
      </Button>
    </div>
  )
}

function TeamForm({ onDone }: { onDone: () => void }) {
  const createMutation = useCreateMaintenanceTeam()
  const [name, setName] = useState("")
  const [specialization, setSpecialization] = useState("")

  async function handleSubmit() {
    if (!name.trim()) {
      toast.error("Please enter a team name.")
      return
    }
    try {
      await createMutation.mutateAsync({ name, specialization: specialization || undefined })
      toast.success("Team created")
      onDone()
    } catch {
      toast.error("Something went wrong")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">New team</CardTitle>
      </CardHeader>
      <CardContent className="flex gap-3">
        <Input placeholder="Team name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input placeholder="Specialization" value={specialization} onChange={(e) => setSpecialization(e.target.value)} />
      </CardContent>
      <CardContent className="flex justify-end gap-2 pt-0">
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" size="sm" onClick={handleSubmit} disabled={createMutation.isPending}>
          {createMutation.isPending ? "Saving..." : "Create team"}
        </Button>
      </CardContent>
    </Card>
  )
}

export function MaintenanceTeamsList() {
  const { data } = useMaintenanceTeams()
  const [showForm, setShowForm] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-ink">Teams</h3>
        {!showForm && (
          <Button size="sm" variant="outline" onClick={() => setShowForm(true)}>
            <Plus className="size-4" /> New team
          </Button>
        )}
      </div>
      {showForm && <TeamForm onDone={() => setShowForm(false)} />}

      {data.teams.length === 0 ? (
        <EmptyState icon={Users} title="No teams yet" description="Group technicians into specialized teams (Electrical, Mechanical, HVAC, etc.)." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.teams.map((team) => (
            <Card key={team.id}>
              <CardHeader>
                <CardTitle className="text-base">{team.name}</CardTitle>
                {team.specialization && <p className="text-xs text-ink-muted">{team.specialization}</p>}
              </CardHeader>
              <CardContent className="space-y-2">
                {team.members.length === 0 ? (
                  <p className="text-sm text-ink-faint">No members yet.</p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {team.members.map((m) => (
                      <li key={m.id} className="text-ink">
                        {m.technician.user.name}
                      </li>
                    ))}
                  </ul>
                )}
                <AddMemberControl teamId={team.id} existingIds={team.members.map((m) => m.technician.id)} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
