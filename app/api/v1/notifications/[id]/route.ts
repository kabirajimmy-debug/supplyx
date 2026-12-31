import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

type Params = { params: Promise<{ id: string }> }

export const PATCH = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const notification = await db.notification.findFirst({ where: { id, userId: user.id } })
  if (!notification) return NextResponse.json({ error: "Notification not found" }, { status: 404 })

  const updated = await db.notification.update({ where: { id }, data: { read: true } })
  return NextResponse.json(updated)
})
