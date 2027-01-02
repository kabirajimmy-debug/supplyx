import { z } from "zod"

export const ACCOUNT_TYPES = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"] as const

export const ledgerAccountSchema = z.object({
  code: z.string().trim().regex(/^\d{3,6}$/, "Use a 3–6 digit code"),
  name: z.string().trim().min(2).max(120),
  type: z.enum(ACCOUNT_TYPES),
})

export const journalSchema = z
  .object({
    date: z.string().min(1, "Pick a date"),
    memo: z.string().trim().min(2, "Describe the entry").max(300),
    reference: z.string().trim().max(100).optional().nullable(),
    lines: z
      .array(
        z.object({
          accountCode: z.string().min(1, "Choose an account"),
          description: z.string().trim().max(200).optional().nullable(),
          debit: z.coerce.number().min(0).default(0),
          credit: z.coerce.number().min(0).default(0),
        })
      )
      .min(2, "A journal needs at least two lines"),
  })
  .superRefine((j, ctx) => {
    j.lines.forEach((l, i) => {
      if ((l.debit > 0) === (l.credit > 0)) ctx.addIssue({ code: "custom", path: ["lines", i], message: "Each line needs either a debit or a credit" })
    })
    const d = j.lines.reduce((s, l) => s + l.debit, 0)
    const c = j.lines.reduce((s, l) => s + l.credit, 0)
    if (Math.abs(d - c) > 0.005) ctx.addIssue({ code: "custom", path: ["lines"], message: `Debits (${d.toFixed(2)}) and credits (${c.toFixed(2)}) must be equal` })
  })
export type JournalInput = z.infer<typeof journalSchema>
