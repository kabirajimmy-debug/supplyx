import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"
import { logAudit } from "@/lib/audit"

const updateSchema = z.object({
  verificationStatus: z.enum(["PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED", "SUSPENDED"]),
})

// Mirrors the existing Organization approve/suspend pattern in
// /superadmin/organizations/[id] — a status transition, nothing else.
export const PATCH = withSuperAdminApiErrors(async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const { user } = await requireSuperAdminSession()
  const { id } = await context.params
  const { verificationStatus } = updateSchema.parse(await request.json())

  const before = await prisma.tradingProfile.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Trading profile not found" }, { status: 404 })

  const profile = await prisma.tradingProfile.update({
    where: { id },
    data: { verificationStatus, verifiedAt: verificationStatus === "VERIFIED" ? new Date() : before.verifiedAt },
  })

  await logAudit({
    orgId: profile.orgId,
    userId: user.id,
    action: "superadmin_update_verification",
    entityType: "TradingProfile",
    entityId: id,
    before,
    after: profile,
  })

  return NextResponse.json(profile)
})
