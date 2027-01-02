import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { chartOfAccounts } from "@/lib/ledger"
import { journalSchema } from "@/lib/validations/ledger"
import { requireFinanceManager } from "@/lib/finance-access"
import { createJournal } from "@/lib/journals"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const entries = await tenantDb(orgId).journalEntry.findMany({ orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 200, include: { lines: true, createdBy: { select: { name: true } } } })
  return NextResponse.json({ entries })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const session = await requireApiSession()
  requireFinanceManager(session)
  const data = journalSchema.parse(await request.json())
  const codes = new Set((await chartOfAccounts(session.orgId)).map((a) => a.code))
  const unknown = data.lines.find((l) => !codes.has(l.accountCode))
  if (unknown) return NextResponse.json({ error: `Unknown account ${unknown.accountCode}` }, { status: 400 })
  const entry = await createJournal(session.orgId, session.user.id, { ...data, date: new Date(`${data.date}T12:00:00.000Z`) })
  await logAudit({ orgId: session.orgId, userId: session.user.id, action: "create", entityType: "JournalEntry", entityId: entry.id, after: entry })
  return NextResponse.json(entry, { status: 201 })
})
