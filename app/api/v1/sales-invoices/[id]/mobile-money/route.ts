import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { requestMobileMoneyPayment } from "@/lib/mobile-money"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const db = tenantDb(orgId)
  const [requests, enabled] = await Promise.all([
    db.mobileMoneyRequest.findMany({ where: { invoiceId: id }, orderBy: { createdAt: "desc" } }),
    db.paymentIntegration.findMany({ where: { enabled: true }, select: { provider: true, environment: true } }),
  ])
  return NextResponse.json({ requests, providers: enabled })
})

const schema = z.object({ provider: z.enum(["MTN_MOMO", "AIRTEL_MONEY"]), msisdn: z.string().trim().min(9).max(20), amount: z.coerce.number().positive() })

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const req = await requestMobileMoneyPayment(orgId, user, id, schema.parse(await request.json()))
  return NextResponse.json(req, { status: 201 })
})
