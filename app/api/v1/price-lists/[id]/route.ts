import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { priceListSchema } from "@/lib/validations/price-list"
import { savePriceList } from "@/lib/price-lists"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const list = await tenantDb(orgId).priceList.findUnique({
    where: { id },
    include: { items: { include: { product: { select: { sku: true, name: true, uom: true, sellingPrice: true } } }, orderBy: [{ productId: "asc" }, { minQty: "asc" }] }, customers: { select: { id: true, name: true } } },
  })
  if (!list) return NextResponse.json({ error: "Price list not found" }, { status: 404 })
  return NextResponse.json(list)
})

export const PUT = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  if (!(await tenantDb(orgId).priceList.findUnique({ where: { id }, select: { id: true } }))) return NextResponse.json({ error: "Price list not found" }, { status: 404 })
  const list = await savePriceList(orgId, id, priceListSchema.parse(await request.json()))
  await logAudit({ orgId, userId: user.id, action: "update", entityType: "PriceList", entityId: id, after: list })
  return NextResponse.json(list)
})

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const db = tenantDb(orgId)
  if (!(await db.priceList.findUnique({ where: { id }, select: { id: true } }))) return NextResponse.json({ error: "Price list not found" }, { status: 404 })
  await db.customer.updateMany({ where: { priceListId: id }, data: { priceListId: null } })
  await db.priceList.delete({ where: { id } })
  await logAudit({ orgId, userId: user.id, action: "delete", entityType: "PriceList", entityId: id })
  return NextResponse.json({ ok: true })
})
