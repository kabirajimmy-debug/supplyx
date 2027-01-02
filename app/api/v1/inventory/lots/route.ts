import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { lotReport } from "@/lib/lots"

/** Lots and expiry dates on hand. ?withinDays=30 limits to lots expiring within that many days (expired included). */
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const q = request.nextUrl.searchParams
  const within = q.get("withinDays")
  return NextResponse.json(await lotReport(orgId, { warehouseId: q.get("warehouseId") || undefined, withinDays: within ? Number(within) : undefined }))
})
