import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { newPortalToken } from "@/lib/supplier-portal"

type Params = { params: Promise<{ id: string }> }

const portalUrl = (request: NextRequest, token: string) => `${process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin}/supplier/${token}`

export const GET = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const s = await tenantDb(orgId).supplier.findUnique({ where: { id }, select: { portalToken: true, portalEnabledAt: true } })
  if (!s) return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
  return NextResponse.json({ enabled: !!s.portalToken, enabledAt: s.portalEnabledAt, url: s.portalToken ? portalUrl(request, s.portalToken) : null })
})

/** enable (or rotate: issues a new link and the old one stops working) / revoke. */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const { action } = z.object({ action: z.enum(["enable", "revoke"]) }).parse(await request.json())
  const db = tenantDb(orgId)
  const s = await db.supplier.findUnique({ where: { id }, select: { id: true } })
  if (!s) return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
  const token = action === "enable" ? newPortalToken() : null
  await db.supplier.update({ where: { id }, data: { portalToken: token, portalEnabledAt: token ? new Date() : null } })
  await logAudit({ orgId, userId: user.id, action: action === "enable" ? "portal_link_issued" : "portal_link_revoked", entityType: "Supplier", entityId: id })
  return NextResponse.json({ enabled: !!token, url: token ? portalUrl(request, token) : null })
})
