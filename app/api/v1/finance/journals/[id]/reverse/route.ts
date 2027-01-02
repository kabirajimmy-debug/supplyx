import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requireFinanceManager } from "@/lib/finance-access"
import { createJournal } from "@/lib/journals"

type Params = { params: Promise<{ id: string }> }

/** Journals are never edited or deleted: a mistake is undone by a reversing entry. */
export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const session = await requireApiSession()
  requireFinanceManager(session)
  const { id } = await params
  const db = tenantDb(session.orgId)
  const original = await db.journalEntry.findUnique({ where: { id }, include: { lines: true } })
  if (!original) return NextResponse.json({ error: "Journal not found" }, { status: 404 })
  if (original.status === "REVERSED") return NextResponse.json({ error: "This journal has already been reversed" }, { status: 400 })
  const reversal = await createJournal(session.orgId, session.user.id, {
    date: new Date(),
    memo: `Reversal of ${original.entryNumber}: ${original.memo}`,
    reference: original.entryNumber,
    lines: original.lines.map((l) => ({ accountCode: l.accountCode, description: l.description, debit: Number(l.credit), credit: Number(l.debit) })),
  })
  await db.journalEntry.update({ where: { id }, data: { status: "REVERSED", reversedAt: new Date() } })
  await logAudit({ orgId: session.orgId, userId: session.user.id, action: "reverse", entityType: "JournalEntry", entityId: id, after: { reversalId: reversal.id } })
  return NextResponse.json(reversal, { status: 201 })
})
