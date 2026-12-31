import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { generateDueWorkOrders } from "@/lib/maintenance-plans"

/**
 * Vercel Cron hits this on a schedule (see vercel.json) to auto-generate due
 * preventive-maintenance work orders across every org — no user session
 * exists here, so it iterates organizations directly via the raw client and
 * scopes each generation call by that org's own id. Guarded by CRON_SECRET,
 * which Vercel sends as `Authorization: Bearer <CRON_SECRET>` automatically
 * once that env var is set on the project; until it's set and deployed,
 * this route simply never fires — no fake scheduling is simulated locally.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const orgs = await prisma.organization.findMany({ select: { id: true } })
  const results: { orgId: string; createdCount: number }[] = []

  for (const org of orgs) {
    try {
      const created = await generateDueWorkOrders(org.id, null)
      if (created.length > 0) results.push({ orgId: org.id, createdCount: created.length })
    } catch (error) {
      console.error(`PM generation failed for org ${org.id}:`, error)
    }
  }

  return NextResponse.json({ orgsProcessed: orgs.length, results })
}
