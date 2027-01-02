import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { pendingInspections } from "@/lib/goods-in"

/** Receipts with goods waiting in quarantine for a goods-in inspection. */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  return NextResponse.json({ receipts: await pendingInspections(orgId) })
})
