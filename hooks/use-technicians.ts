"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { TechnicianProfileInput, MaintenanceTeamInput } from "@/lib/validations/technicians"

export interface TechnicianListItem {
  id: string
  userId: string
  employeeId: string | null
  skills: string[]
  certifications: string[]
  phone: string | null
  user: { id: string; name: string; email: string; status: string }
  workload: { activeWorkOrders: number; completedWorkOrders: number; overdueWorkOrders: number }
}

export function useTechnicians() {
  return useSuspenseQuery({ queryKey: ["technicians"], queryFn: () => apiFetch<{ technicians: TechnicianListItem[] }>("/api/v1/technicians") })
}

export function useCreateTechnicianProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: TechnicianProfileInput) => apiFetch("/api/v1/technicians", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["technicians"] }),
  })
}

export interface OrgUserOption {
  id: string
  name: string
  email: string
}

export function useOrgUserOptions() {
  return useQuery({ queryKey: ["admin-users", "options"], queryFn: () => apiFetch<{ users: OrgUserOption[] }>("/api/v1/admin/users") })
}

export interface MaintenanceTeamListItem {
  id: string
  name: string
  specialization: string | null
  leader: { name: string } | null
  members: { id: string; technician: { id: string; user: { name: string } } }[]
}

export function useMaintenanceTeams() {
  return useSuspenseQuery({ queryKey: ["maintenance-teams"], queryFn: () => apiFetch<{ teams: MaintenanceTeamListItem[] }>("/api/v1/maintenance-teams") })
}

export function useCreateMaintenanceTeam() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: MaintenanceTeamInput) => apiFetch("/api/v1/maintenance-teams", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["maintenance-teams"] }),
  })
}

export function useAddTeamMember(teamId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (technicianId: string) =>
      apiFetch(`/api/v1/maintenance-teams/${teamId}/members`, { method: "POST", body: JSON.stringify({ technicianId }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["maintenance-teams"] }),
  })
}
