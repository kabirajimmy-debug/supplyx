import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { chartOfAccounts, SYSTEM_ACCOUNTS } from "@/lib/ledger"
import { ledgerAccountSchema } from "@/lib/validations/ledger"
import { requireFinanceManager } from "@/lib/finance-access"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  return NextResponse.json({ accounts: await chartOfAccounts(orgId) })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const session = await requireApiSession()
  requireFinanceManager(session)
  const data = ledgerAccountSchema.parse(await request.json())
  const db = tenantDb(session.orgId)
  if (SYSTEM_ACCOUNTS.some((a) => a.code === data.code) || (await db.ledgerAccount.findFirst({ where: { code: data.code } }))) {
    return NextResponse.json({ error: `Account ${data.code} already exists` }, { status: 409 })
  }
  const account = await db.ledgerAccount.create({ data: { orgId: session.orgId, ...data } })
  await logAudit({ orgId: session.orgId, userId: session.user.id, action: "create", entityType: "LedgerAccount", entityId: account.id, after: account })
  return NextResponse.json(account, { status: 201 })
})
