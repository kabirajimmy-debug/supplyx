import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { geocodeLocation } from "@/lib/geocoding"
import { supplierSiteSchema } from "@/lib/validations/network"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const sites = await tenantDb(orgId).supplierSite.findMany({
    where: { supplierId: id },
    orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
    include: { _count: { select: { productSources: true } } },
  })
  return NextResponse.json({ sites })
})

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = supplierSiteSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const supplier = await db.supplier.findUnique({ where: { id }, select: { id: true } })
  if (!supplier) return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
  const geo = await geocodeLocation({ address: data.address, city: data.city, country: data.country }).catch(() => null)
  const site = await db.supplierSite.create({
    data: {
      orgId,
      supplierId: id,
      name: data.name,
      type: data.type,
      country: data.country,
      city: data.city || null,
      address: data.address || null,
      capacity: data.capacity || null,
      employees: data.employees ?? null,
      certifications: data.certifications || null,
      isPrimary: data.isPrimary ?? false,
      latitude: geo?.latitude ?? null,
      longitude: geo?.longitude ?? null,
      locationPrecision: geo?.precision ?? null,
    },
  })
  await invalidateTag(orgId, "supply-network")
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "SupplierSite", entityId: site.id, after: site })
  return NextResponse.json(site, { status: 201 })
})
