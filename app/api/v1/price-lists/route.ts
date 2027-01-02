import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { priceListSchema } from "@/lib/validations/price-list"
import { savePriceList } from "@/lib/price-lists"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const lists = await tenantDb(orgId).priceList.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { items: true, customers: true } } } })
  return NextResponse.json({ priceLists: lists })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const list = await savePriceList(orgId, null, priceListSchema.parse(await request.json()))
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "PriceList", entityId: list.id, after: list })
  return NextResponse.json(list, { status: 201 })
})
