import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const POST = withApiErrors(async () => {
  const { orgId, user } = await requireApiSession()
  const db = tenantDb(orgId)

  await db.notification.updateMany({ where: { userId: user.id, read: false }, data: { read: true } })
  return NextResponse.json({ success: true })
})
