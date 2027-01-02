import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { balanceSheet, generalLedger, payablesAgeing, profitAndLoss, receivablesAgeing, trialBalance } from "@/lib/ledger"

const parseDate = (v: string | null, fallback: Date) => {
  if (!v) return fallback
  const d = new Date(`${v}T00:00:00.000Z`)
  return Number.isNaN(d.getTime()) ? fallback : d
}
const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const csv = (name: string, rows: unknown[][]) =>
  new NextResponse(rows.map((r) => r.map(csvCell).join(",")).join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` },
  })
const day = (d: Date) => d.toISOString().slice(0, 10)

/**
 * Financial reports built from the ledger. ?report= trial-balance | profit-loss |
 * balance-sheet | ledger | receivables | payables, with ?format=csv to download.
 */
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const q = request.nextUrl.searchParams
  const today = new Date()
  const asCsv = q.get("format") === "csv"
  const asAt = parseDate(q.get("asAt"), today)
  const from = parseDate(q.get("from"), new Date(Date.UTC(today.getUTCFullYear(), 0, 1)))
  const to = parseDate(q.get("to"), today)

  switch (q.get("report")) {
    case "trial-balance": {
      const r = await trialBalance(orgId, asAt)
      if (!asCsv) return NextResponse.json(r)
      return csv(`trial-balance-${day(asAt)}`, [["Code", "Account", "Type", `Debit (${r.currency})`, `Credit (${r.currency})`], ...r.rows.map((x) => [x.code, x.name, x.type, x.debit || "", x.credit || ""]), ["", "Total", "", r.totalDebit, r.totalCredit]])
    }
    case "profit-loss": {
      const r = await profitAndLoss(orgId, from, to)
      if (!asCsv) return NextResponse.json(r)
      return csv(`profit-and-loss-${day(from)}-to-${day(to)}`, [
        ["Section", "Code", "Account", `Amount (${r.currency})`],
        ...r.income.map((x) => ["Revenue", x.code, x.name, x.balance]),
        ["Revenue", "", "Total revenue", r.revenue],
        ...r.costOfSales.map((x) => ["Cost of sales", x.code, x.name, x.balance]),
        ["", "", "Gross profit", r.grossProfit],
        ...r.expenses.map((x) => ["Expenses", x.code, x.name, x.balance]),
        ["", "", "Net profit", r.netProfit],
      ])
    }
    case "balance-sheet": {
      const r = await balanceSheet(orgId, asAt)
      if (!asCsv) return NextResponse.json(r)
      return csv(`balance-sheet-${day(asAt)}`, [
        ["Section", "Code", "Account", `Amount (${r.currency})`],
        ...r.assets.map((x) => ["Assets", x.code, x.name, x.balance]),
        ["", "", "Total assets", r.totalAssets],
        ...r.liabilities.map((x) => ["Liabilities", x.code, x.name, x.balance]),
        ["", "", "Total liabilities", r.totalLiabilities],
        ...r.equity.map((x) => ["Equity", x.code, x.name, x.balance]),
        ["Equity", "", "Earnings to date", r.earnings],
        ["", "", "Total equity", r.totalEquity],
      ])
    }
    case "ledger": {
      const r = await generalLedger(orgId, q.get("account") ?? "", from, to)
      if (!r) return NextResponse.json({ error: "Account not found" }, { status: 404 })
      if (!asCsv) return NextResponse.json(r)
      return csv(`ledger-${r.account.code}-${day(from)}-to-${day(to)}`, [
        ["Date", "Source", "Reference", "Details", "Debit", "Credit", "Balance"],
        [day(from), "", "", "Opening balance", "", "", r.opening],
        ...r.lines.map((x) => [day(x.date), x.source, x.reference, x.memo, x.debit || "", x.credit || "", x.balance]),
      ])
    }
    case "receivables":
    case "payables": {
      const r = q.get("report") === "receivables" ? await receivablesAgeing(orgId, asAt) : await payablesAgeing(orgId, asAt)
      if (!asCsv) return NextResponse.json(r)
      return csv(`${q.get("report")}-ageing-${day(asAt)}`, [
        [q.get("report") === "receivables" ? "Customer" : "Supplier", "Document", "Date", "Due", "Days overdue", "Currency", "Open amount", `Open (${r.currency})`],
        ...r.parties.flatMap((p) => p.documents.map((d) => [p.party, d.number, day(d.date), day(d.due), d.daysOverdue, d.currency, d.open, d.base])),
      ])
    }
    default:
      return NextResponse.json({ error: "Unknown report" }, { status: 400 })
  }
})
