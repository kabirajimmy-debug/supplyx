import { generateObject } from "ai"
import { z } from "zod"
import { tenantDb } from "@/lib/tenant-db"
import { getAiModel } from "@/lib/ai/client"
import { logAiSuggestion } from "@/lib/ai/log"

const guidanceSchema = z.object({
  possibleCauses: z.array(z.string()).describe("1-4 possible root causes, most likely first, given the equipment's history and the reported issue"),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).describe("How urgently this needs attention"),
  recommendedActions: z.array(z.string()).describe("2-5 concrete diagnostic/repair steps, ordered"),
  safetyPrecautions: z.array(z.string()).describe("Safety steps a technician should take before/during the repair — empty array if genuinely none apply"),
  recommendedSpareParts: z.array(z.string()).describe("Likely spare parts needed, by name — empty array if none obviously needed"),
  shouldMarkCritical: z.boolean().describe("Whether this work order should be flagged CRITICAL priority"),
})

export type MaintenanceGuidance = z.infer<typeof guidanceSchema>

/** Suggests a likely cause and repair steps for a new work order, grounded in that equipment's own real history. Throws if AI isn't configured — callers must check isAiConfigured() first. */
export async function generateMaintenanceGuidance(
  orgId: string,
  userId: string | null,
  equipmentId: string,
  description: string
): Promise<MaintenanceGuidance> {
  const db = tenantDb(orgId)
  const equipment = await db.equipment.findUnique({ where: { id: equipmentId } })
  if (!equipment) throw new Error("Equipment not found")

  const pastOrders = await db.maintenanceWorkOrder.findMany({
    where: { equipmentId, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    take: 10,
    select: { type: true, description: true, completedAt: true },
  })

  const history = pastOrders.length
    ? pastOrders.map((o) => `- [${o.type}] ${o.description ?? "(no description)"} (completed ${o.completedAt?.toISOString().slice(0, 10)})`).join("\n")
    : "No completed work order history for this equipment yet."

  const { object } = await generateObject({
    model: getAiModel("extraction"),
    schema: guidanceSchema,
    system:
      "You are a maintenance advisor. Given a piece of equipment's real work order history and a newly reported " +
      "issue, suggest possible causes, severity, concrete next steps, safety precautions, and likely spare parts. " +
      "Ground your answer in the history provided where relevant; don't invent equipment specs or history not given. " +
      "This is a recommendation for a human technician to review, not an instruction that executes automatically.",
    prompt: `Equipment: ${equipment.name}${equipment.location ? ` (${equipment.location})` : ""}\nPast work orders:\n${history}\n\nNew issue reported: ${description}`,
  })

  await logAiSuggestion({
    orgId,
    userId,
    type: "maintenance_guidance",
    entityType: "Equipment",
    entityId: equipmentId,
    input: { description },
    output: object,
  })

  return object
}
