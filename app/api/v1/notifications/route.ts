import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withApiErrors(async () => {
  const { orgId, user } = await requireApiSession()
  const db = tenantDb(orgId)

  const [notifications, unreadCount] = await Promise.all([
    db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    db.notification.count({ where: { userId: user.id, read: false } }),
  ])

  return NextResponse.json({ notifications, unreadCount })
})
