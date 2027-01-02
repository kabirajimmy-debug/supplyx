import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requireOrgAdmin } from "@/lib/integration-access"
import { testEfrisConnection } from "@/lib/efris/submit"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const [settings, recent] = await Promise.all([
    db.fiscalIntegration.findUnique({ where: { orgId } }),
    db.fiscalSubmission.findMany({ orderBy: { createdAt: "desc" }, take: 20, select: { id: true, invoiceId: true, interfaceCode: true, status: true, returnCode: true, message: true, createdAt: true } }),
  ])
  return NextResponse.json({ settings, recent })
})

const schema = z.object({
  enabled: z.boolean(),
  environment: z.enum(["TEST", "PRODUCTION"]),
  endpointUrl: z.string().trim().url("Enter the enabler's full URL").max(500).optional().nullable().or(z.literal("")),
  tin: z.string().trim().regex(/^\d{10}$/, "A Ugandan TIN has 10 digits").optional().nullable().or(z.literal("")),
  deviceNo: z.string().trim().max(60).optional().nullable(),
  branchId: z.string().trim().max(60).optional().nullable(),
})

export const PUT = withApiErrors(async (request: NextRequest) => {
  const session = await requireApiSession()
  requireOrgAdmin(session)
  const d = schema.parse(await request.json())
  if (d.enabled && (!d.endpointUrl || !d.tin || !d.deviceNo)) return NextResponse.json({ error: "Endpoint, TIN and device number are needed to turn EFRIS on" }, { status: 400 })
  const data = { enabled: d.enabled, environment: d.environment, endpointUrl: d.endpointUrl || null, tin: d.tin || null, deviceNo: d.deviceNo || null, branchId: d.branchId || null }
  const saved = await tenantDb(session.orgId).fiscalIntegration.upsert({ where: { orgId: session.orgId }, create: { orgId: session.orgId, ...data }, update: data })
  await logAudit({ orgId: session.orgId, userId: session.user.id, action: "update", entityType: "FiscalIntegration", entityId: saved.id, after: saved })
  return NextResponse.json(saved)
})

export const POST = withApiErrors(async () => {
  const session = await requireApiSession()
  requireOrgAdmin(session)
  return NextResponse.json(await testEfrisConnection(session.orgId))
})
