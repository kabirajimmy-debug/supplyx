import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { geocodeLocation } from "@/lib/geocoding"
import { supplierSiteSchema } from "@/lib/validations/network"

type Params = { params: Promise<{ id: string; siteId: string }> }

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id, siteId } = await params
  const data = supplierSiteSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.supplierSite.findUnique({ where: { id: siteId } })
  if (!before || before.supplierId !== id) return NextResponse.json({ error: "Site not found" }, { status: 404 })
  const moved = before.address !== (data.address || null) || before.city !== (data.city || null) || before.country !== data.country
  const geo = moved ? await geocodeLocation({ address: data.address, city: data.city, country: data.country }).catch(() => null) : null
  const site = await db.supplierSite.update({
    where: { id: siteId },
    data: {
      name: data.name,
      type: data.type,
      country: data.country,
      city: data.city || null,
      address: data.address || null,
      capacity: data.capacity || null,
      employees: data.employees ?? null,
      certifications: data.certifications || null,
      isPrimary: data.isPrimary ?? false,
      ...(moved ? { latitude: geo?.latitude ?? null, longitude: geo?.longitude ?? null, locationPrecision: geo?.precision ?? null } : {}),
    },
  })
  await invalidateTag(orgId, "supply-network")
  await logAudit({ orgId, userId: user.id, action: "update", entityType: "SupplierSite", entityId: siteId, before, after: site })
  return NextResponse.json(site)
})

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id, siteId } = await params
  const db = tenantDb(orgId)
  const before = await db.supplierSite.findUnique({ where: { id: siteId } })
  if (!before || before.supplierId !== id) return NextResponse.json({ error: "Site not found" }, { status: 404 })
  await db.supplierSite.delete({ where: { id: siteId } })
  await invalidateTag(orgId, "supply-network")
  await logAudit({ orgId, userId: user.id, action: "delete", entityType: "SupplierSite", entityId: siteId, before })
  return NextResponse.json({ ok: true })
})
