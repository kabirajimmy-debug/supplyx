import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"
import { prisma } from "@/lib/prisma"

/** Sustainable Sourcing Agent — reports only ESG data suppliers actually submitted or published (lib/sustainability.ts's two capture paths). */
export function buildSustainabilityAgentTools(db: TenantDb) {
  return {
    getEsgCoverage: tool({
      description:
        "For each active supplier: whether any ESG data is on record, its source (supplier's own published platform profile, or a " +
        "questionnaire they submitted to this org), self-declared vs third-party verified, key figures, and pending questionnaires.",
      inputSchema: z.object({ limit: z.number().int().positive().max(100).default(50) }),
      execute: async ({ limit }) => {
        const suppliers = await db.supplier.findMany({
          where: { status: "ACTIVE" },
          take: limit,
          select: {
            id: true,
            name: true,
            country: true,
            linkedOrgId: true,
            sustainabilityRequests: { orderBy: { sentAt: "desc" }, take: 1 },
          },
        })

        // Linked platform orgs' own profiles are only ever read when published — same rule as getPublishedSustainabilityProfile().
        const linkedIds = suppliers.map((s) => s.linkedOrgId).filter((id): id is string => !!id)
        const profiles = linkedIds.length
          ? await prisma.organizationSustainabilityProfile.findMany({ where: { orgId: { in: linkedIds }, isPublished: true } })
          : []
        const profileByOrg = new Map(profiles.map((p) => [p.orgId, p]))

        return {
          suppliers: suppliers.map((s) => {
            const latest = s.sustainabilityRequests[0]
            const data = s.linkedOrgId ? profileByOrg.get(s.linkedOrgId) : latest?.status === "SUBMITTED" ? latest : undefined
            return {
              supplierId: s.id,
              name: s.name,
              country: s.country,
              source: s.linkedOrgId ? "published_platform_profile" : "questionnaire",
              hasData: !!data,
              questionnairePending: !s.linkedOrgId && latest?.status === "SENT",
              verificationStatus: data?.verificationStatus ?? null,
              renewableEnergyPercent: data?.renewableEnergyPercent != null ? Number(data.renewableEnergyPercent) : null,
              wasteRecycledPercent: data?.wasteRecycledPercent != null ? Number(data.wasteRecycledPercent) : null,
              hasHumanRightsPolicy: data?.hasHumanRightsPolicy ?? null,
              childLaborPolicyInPlace: data?.childLaborPolicyInPlace ?? null,
              hasAntiCorruptionPolicy: data?.hasAntiCorruptionPolicy ?? null,
              certifications: data ? [...data.environmentalCertifications, ...data.socialCertifications, ...data.governanceCertifications] : [],
            }
          }),
        }
      },
    }),
  }
}
