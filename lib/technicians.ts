import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import type { TechnicianProfileInput, MaintenanceTeamInput } from "@/lib/validations/technicians"

export async function upsertTechnicianProfile(orgId: string, actorUserId: string, data: TechnicianProfileInput) {
  const db = tenantDb(orgId)
  const profile = await db.technicianProfile.upsert({
    where: { userId: data.userId },
    update: { employeeId: data.employeeId || null, skills: data.skills, certifications: data.certifications, phone: data.phone || null },
    create: {
      orgId,
      userId: data.userId,
      employeeId: data.employeeId || null,
      skills: data.skills,
      certifications: data.certifications,
      phone: data.phone || null,
    },
  })
  await logAudit({ orgId, userId: actorUserId, action: "upsert", entityType: "TechnicianProfile", entityId: profile.id, after: profile })
  return profile
}

const OPEN_WO_STATUSES = ["DRAFT", "REQUESTED", "APPROVED", "SCHEDULED", "IN_PROGRESS", "WAITING_FOR_PARTS", "ON_HOLD"] as const

export async function getTechnicianWorkload(orgId: string, userId: string) {
  const db = tenantDb(orgId)
  const [active, completed, overdue] = await Promise.all([
    db.maintenanceWorkOrder.count({ where: { technicianId: userId, status: { in: [...OPEN_WO_STATUSES] } } }),
    db.maintenanceWorkOrder.count({ where: { technicianId: userId, status: "COMPLETED" } }),
    db.maintenanceWorkOrder.count({
      where: { technicianId: userId, status: { in: [...OPEN_WO_STATUSES] }, scheduledCompletionAt: { lt: new Date() } },
    }),
  ])
  return { activeWorkOrders: active, completedWorkOrders: completed, overdueWorkOrders: overdue }
}

export async function createMaintenanceTeam(orgId: string, userId: string, data: MaintenanceTeamInput) {
  const db = tenantDb(orgId)
  const team = await db.maintenanceTeam.create({
    data: { orgId, name: data.name, specialization: data.specialization || null, leaderId: data.leaderId || null },
  })
  await logAudit({ orgId, userId, action: "create", entityType: "MaintenanceTeam", entityId: team.id, after: team })
  return team
}

export async function addTeamMember(orgId: string, userId: string, teamId: string, technicianId: string) {
  const db = tenantDb(orgId)
  const team = await db.maintenanceTeam.findUnique({ where: { id: teamId } })
  if (!team) throw new Error("Team not found")

  const member = await db.maintenanceTeamMember.create({ data: { teamId, technicianId } })
  await logAudit({ orgId, userId, action: "add_member", entityType: "MaintenanceTeam", entityId: teamId, after: { technicianId } })
  return member
}
