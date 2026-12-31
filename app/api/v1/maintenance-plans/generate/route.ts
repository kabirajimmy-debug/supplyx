import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { generateDueWorkOrders } from "@/lib/maintenance-plans"

/** Manual "Run PM generation now" trigger for staff — the automatic side is app/api/cron/generate-pm-work-orders. */
export const POST = withApiErrors(async () => {
  const { orgId, user } = await requireApiSession()
  const createdWorkOrderIds = await generateDueWorkOrders(orgId, user.id)
  return NextResponse.json({ createdWorkOrderIds, count: createdWorkOrderIds.length })
})
