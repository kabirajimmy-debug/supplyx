import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { supplierLinkSchema } from "@/lib/validations/network"

type Params = { params: Promise<{ id: string }> }

/** Sub-suppliers of this supplier, and the suppliers it in turn supplies. */
export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const db = tenantDb(orgId)
  const [subSuppliers, suppliesTo] = await Promise.all([
    db.supplierLink.findMany({ where: { supplierId: id }, include: { subSupplier: { select: { id: true, name: true, country: true } } } }),
    db.supplierLink.findMany({ where: { subSupplierId: id }, include: { supplier: { select: { id: true, name: true, country: true } } } }),
  ])
  return NextResponse.json({ subSuppliers, suppliesTo })
})

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = supplierLinkSchema.parse(await request.json())
  if (data.subSupplierId === id) return NextResponse.json({ error: "A supplier can't supply itself" }, { status: 400 })
  const db = tenantDb(orgId)
  const [supplier, sub] = await Promise.all([
    db.supplier.findUnique({ where: { id }, select: { id: true } }),
    db.supplier.findUnique({ where: { id: data.subSupplierId }, select: { id: true } }),
  ])
  if (!supplier || !sub) return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
  // Refuse a loop (A supplies B supplies A).
  const reverse = await db.supplierLink.findFirst({ where: { supplierId: data.subSupplierId, subSupplierId: id }, select: { id: true } })
  if (reverse) return NextResponse.json({ error: "That would create a loop: this supplier already supplies them" }, { status: 400 })
  const existing = await db.supplierLink.findFirst({ where: { supplierId: id, subSupplierId: data.subSupplierId }, select: { id: true } })
  if (existing) return NextResponse.json({ error: "That sub-supplier is already linked" }, { status: 409 })
  const link = await db.supplierLink.create({
    data: {
      orgId,
      supplierId: id,
      subSupplierId: data.subSupplierId,
      material: data.material || null,
      criticality: data.criticality,
      sharePercent: data.sharePercent ?? null,
      notes: data.notes || null,
    },
  })
  await invalidateTag(orgId, "supply-network")
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "SupplierLink", entityId: link.id, after: link })
  return NextResponse.json(link, { status: 201 })
})
