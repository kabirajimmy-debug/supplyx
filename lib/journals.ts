import { tenantDb } from "@/lib/tenant-db"

async function nextEntryNumber(orgId: string) {
  const last = await tenantDb(orgId).journalEntry.findFirst({ orderBy: { createdAt: "desc" }, select: { entryNumber: true } })
  const n = last ? Number(last.entryNumber.replace(/\D/g, "")) || 0 : 0
  return `JE-${String(n + 1).padStart(5, "0")}`
}

export async function createJournal(
  orgId: string,
  userId: string,
  data: { date: Date; memo: string; reference?: string | null; lines: { accountCode: string; description?: string | null; debit: number; credit: number }[] }
) {
  return tenantDb(orgId).journalEntry.create({
    data: {
      orgId,
      entryNumber: await nextEntryNumber(orgId),
      date: data.date,
      memo: data.memo,
      reference: data.reference || null,
      createdById: userId,
      lines: { create: data.lines.map((l) => ({ accountCode: l.accountCode, description: l.description || null, debit: l.debit, credit: l.credit })) },
    },
    include: { lines: true },
  })
}
