import { tenantDb } from "@/lib/tenant-db"
import { prisma } from "@/lib/prisma"

/**
 * General ledger derived from the documents themselves: issued sales invoices
 * and credit notes, customer payments, supplier bills and payments, costed
 * stock movements, landed costs, plus manual journals. Nothing is posted
 * separately, so the ledger can't drift from the documents and historic data
 * is covered from day one. Amounts are in the company's base currency.
 */

export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "INCOME" | "EXPENSE"
export interface Account {
  code: string
  name: string
  type: AccountType
  system: boolean
}

export const ACCOUNTS = {
  cash: "1000",
  receivables: "1100",
  inventory: "1200",
  wip: "1250",
  vatInput: "1300",
  payables: "2000",
  vatOutput: "2100",
  withholding: "2200",
  grni: "2300",
  accruedLanded: "2400",
  equity: "3000",
  retained: "3100",
  sales: "4000",
  shippingIncome: "4100",
  cogs: "5000",
  stockAdjustments: "5100",
  stockUsed: "5200",
  expenses: "6000",
  fx: "7000",
} as const

export const SYSTEM_ACCOUNTS: Account[] = [
  { code: "1000", name: "Cash and bank", type: "ASSET", system: true },
  { code: "1100", name: "Accounts receivable", type: "ASSET", system: true },
  { code: "1200", name: "Inventory", type: "ASSET", system: true },
  { code: "1250", name: "Work in progress", type: "ASSET", system: true },
  { code: "1300", name: "VAT recoverable (input tax)", type: "ASSET", system: true },
  { code: "2000", name: "Accounts payable", type: "LIABILITY", system: true },
  { code: "2100", name: "VAT payable (output tax)", type: "LIABILITY", system: true },
  { code: "2200", name: "Withholding tax payable", type: "LIABILITY", system: true },
  { code: "2300", name: "Goods received not invoiced", type: "LIABILITY", system: true },
  { code: "2400", name: "Accrued landed costs", type: "LIABILITY", system: true },
  { code: "3000", name: "Owner's equity", type: "EQUITY", system: true },
  { code: "3100", name: "Retained earnings", type: "EQUITY", system: true },
  { code: "4000", name: "Sales", type: "INCOME", system: true },
  { code: "4100", name: "Shipping charged to customers", type: "INCOME", system: true },
  { code: "5000", name: "Cost of goods sold", type: "EXPENSE", system: true },
  { code: "5100", name: "Stock adjustments and write-offs", type: "EXPENSE", system: true },
  { code: "5200", name: "Stock used internally", type: "EXPENSE", system: true },
  { code: "6000", name: "Purchases and expenses", type: "EXPENSE", system: true },
  { code: "7000", name: "Exchange gains and losses", type: "EXPENSE", system: true },
]

export interface Posting {
  date: Date
  accountCode: string
  debit: number
  credit: number
  source: string
  reference: string
  memo: string
  href: string | null
}

const r2 = (n: number) => Math.round(n * 100) / 100
const num = (v: unknown) => (v == null ? 0 : Number(v))
const isDebitNormal = (t: AccountType) => t === "ASSET" || t === "EXPENSE"

export async function chartOfAccounts(orgId: string): Promise<Account[]> {
  const custom = await tenantDb(orgId).ledgerAccount.findMany({ where: { active: true }, orderBy: { code: "asc" } })
  return [...SYSTEM_ACCOUNTS, ...custom.map((a) => ({ code: a.code, name: a.name, type: a.type as AccountType, system: false }))].sort((a, b) => a.code.localeCompare(b.code))
}

/** Converts document amounts to the base currency using the document's fixed rate, else the stored rate for the date. */
async function rateLookup(orgId: string, base: string) {
  const rates = await tenantDb(orgId).exchangeRate.findMany({ where: { baseCurrency: base }, orderBy: { rateDate: "asc" }, select: { currency: true, rate: true, rateDate: true } })
  const byCurrency = new Map<string, { t: number; rate: number }[]>()
  for (const r of rates) {
    const list = byCurrency.get(r.currency) ?? []
    list.push({ t: r.rateDate.getTime(), rate: Number(r.rate) })
    byCurrency.set(r.currency, list)
  }
  const missing = new Set<string>()
  const rateFor = (currency: string, date: Date, fixed?: unknown) => {
    if (!currency || currency === base) return 1 // a stored rate on a base-currency document is ignored
    if (fixed != null && Number(fixed) > 0) return Number(fixed)
    const list = byCurrency.get(currency)
    if (!list?.length) {
      missing.add(currency)
      return 1
    }
    let pick = list[0].rate
    for (const x of list) if (x.t <= date.getTime()) pick = x.rate
    return pick
  }
  return { rateFor, missing }
}

/** Every posting dated on or before `to`. */
export async function ledgerPostings(orgId: string, to: Date) {
  const db = tenantDb(orgId)
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { currency: true } })
  const base = org?.currency ?? "USD"
  const { rateFor, missing } = await rateLookup(orgId, base)
  const postings: Posting[] = []

  // Emits a balanced entry; lines with a zero amount are dropped.
  const entry = (date: Date, source: string, reference: string, memo: string, href: string | null, lines: [string, number, number][]) => {
    for (const [accountCode, debit, credit] of lines) {
      const d = r2(debit)
      const c = r2(credit)
      if (d === 0 && c === 0) continue
      // Keep amounts positive on the natural side.
      postings.push({ date, accountCode, debit: d < 0 ? 0 : d + (c < 0 ? -c : 0), credit: c < 0 ? 0 : c + (d < 0 ? -d : 0), source, reference, memo, href })
    }
  }

  const [salesInvoices, customerPayments, supplierInvoices, supplierPayments, stockMoves, landedCosts, journals] = await Promise.all([
    db.salesInvoice.findMany({
      where: { type: { in: ["INVOICE", "CREDIT_NOTE"] }, status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID"] }, issueDate: { lte: to } },
      select: { id: true, type: true, invoiceNumber: true, issueDate: true, currency: true, exchangeRate: true, total: true, taxAmount: true, shippingAmount: true, customer: { select: { name: true } } },
    }),
    db.customerPayment.findMany({
      where: { paidAt: { lte: to } },
      select: { id: true, amount: true, currency: true, exchangeRate: true, paidAt: true, method: true, reference: true, invoice: { select: { id: true, invoiceNumber: true, currency: true, exchangeRate: true, issueDate: true, customer: { select: { name: true } } } } },
    }),
    db.supplierInvoice.findMany({
      where: { status: { not: "CANCELLED" }, OR: [{ invoiceDate: { lte: to } }, { invoiceDate: null, createdAt: { lte: to } }] },
      select: {
        id: true, type: true, invoiceNumber: true, invoiceDate: true, createdAt: true, currency: true, exchangeRate: true, amount: true, taxAmount: true, shippingAmount: true, withholdingTaxAmount: true, supplierId: true,
        supplier: { select: { name: true } },
        po: { select: { supplierId: true, poNumber: true } },
      },
    }),
    db.supplierPayment.findMany({
      where: { paidAt: { lte: to } },
      select: { id: true, amount: true, currency: true, exchangeRate: true, paidAt: true, method: true, reference: true, invoice: { select: { id: true, invoiceNumber: true, currency: true, exchangeRate: true, invoiceDate: true, createdAt: true, supplier: { select: { name: true } } } } },
    }),
    db.inventoryTransaction.findMany({
      where: { unitCost: { not: null }, type: { not: "TRANSFER" }, createdAt: { lte: to } },
      select: { qty: true, unitCost: true, type: true, referenceType: true, referenceId: true, createdAt: true, notes: true },
    }),
    db.landedCost.findMany({ where: { createdAt: { lte: to } }, select: { id: true, poId: true, description: true, createdAt: true, baseAmount: true, capitalisedAmount: true, expensedAmount: true, po: { select: { poNumber: true } } } }),
    db.journalEntry.findMany({ where: { date: { lte: to } }, include: { lines: true } }),
  ])

  for (const inv of salesInvoices) {
    const rate = rateFor(inv.currency, inv.issueDate, inv.exchangeRate)
    const total = num(inv.total) * rate
    const tax = num(inv.taxAmount) * rate
    const shipping = num(inv.shippingAmount) * rate
    const revenue = r2(total) - r2(tax) - r2(shipping)
    const href = `/dashboard/sales/invoices/${inv.id}`
    if (inv.type === "INVOICE") {
      entry(inv.issueDate, "Sales invoice", inv.invoiceNumber, inv.customer.name, href, [
        [ACCOUNTS.receivables, total, 0],
        [ACCOUNTS.sales, 0, revenue],
        [ACCOUNTS.shippingIncome, 0, shipping],
        [ACCOUNTS.vatOutput, 0, tax],
      ])
    } else {
      entry(inv.issueDate, "Credit note", inv.invoiceNumber, inv.customer.name, href, [
        [ACCOUNTS.sales, revenue, 0],
        [ACCOUNTS.shippingIncome, shipping, 0],
        [ACCOUNTS.vatOutput, tax, 0],
        [ACCOUNTS.receivables, 0, total],
      ])
    }
  }

  for (const p of customerPayments) {
    const cash = r2(num(p.amount) * rateFor(p.currency, p.paidAt, p.exchangeRate))
    const cleared = p.currency === p.invoice.currency ? r2(num(p.amount) * rateFor(p.invoice.currency, p.invoice.issueDate, p.invoice.exchangeRate)) : cash
    entry(p.paidAt, "Customer payment", p.reference || p.invoice.invoiceNumber, `${p.invoice.customer.name} · ${p.invoice.invoiceNumber}`, `/dashboard/sales/invoices/${p.invoice.id}`, [
      [ACCOUNTS.cash, cash, 0],
      [ACCOUNTS.receivables, 0, cleared],
      [ACCOUNTS.fx, cleared > cash ? cleared - cash : 0, cash > cleared ? cash - cleared : 0],
    ])
  }

  for (const inv of supplierInvoices) {
    const date = inv.invoiceDate ?? inv.createdAt
    const rate = rateFor(inv.currency, date, inv.exchangeRate)
    const amount = r2(num(inv.amount) * rate)
    const tax = r2(num(inv.taxAmount) * rate)
    const wht = r2(num(inv.withholdingTaxAmount) * rate)
    const shipping = r2(num(inv.shippingAmount) * rate)
    const net = amount - tax
    // A bill for a PO from the PO's own supplier clears goods-received-not-invoiced
    // (its shipping clears the landed-cost accrual); a bill against a PO from someone
    // else (forwarder, clearing agent) clears the landed-cost accrual; anything else is an expense.
    const lines: [string, number, number][] = inv.po
      ? inv.po.supplierId === inv.supplierId
        ? [[ACCOUNTS.grni, net - shipping, 0], [ACCOUNTS.accruedLanded, shipping, 0]]
        : [[ACCOUNTS.accruedLanded, net, 0]]
      : [[ACCOUNTS.expenses, net, 0]]
    lines.push([ACCOUNTS.vatInput, tax, 0], [ACCOUNTS.payables, 0, amount - wht], [ACCOUNTS.withholding, 0, wht])
    const memo = `${inv.supplier.name}${inv.po ? ` · ${inv.po.poNumber}` : ""}`
    const href = `/dashboard/finance/invoices/${inv.id}`
    if (inv.type === "CREDIT_NOTE") entry(date, "Supplier credit note", inv.invoiceNumber, memo, href, lines.map(([a, d, c]) => [a, c, d]))
    else entry(date, "Supplier bill", inv.invoiceNumber, memo, href, lines)
  }

  for (const p of supplierPayments) {
    const cash = r2(num(p.amount) * rateFor(p.currency, p.paidAt, p.exchangeRate))
    const invDate = p.invoice.invoiceDate ?? p.invoice.createdAt
    const cleared = p.currency === p.invoice.currency ? r2(num(p.amount) * rateFor(p.invoice.currency, invDate, p.invoice.exchangeRate)) : cash
    entry(p.paidAt, "Supplier payment", p.reference || p.invoice.invoiceNumber, `${p.invoice.supplier.name} · ${p.invoice.invoiceNumber}`, `/dashboard/finance/invoices/${p.invoice.id}`, [
      [ACCOUNTS.payables, cleared, 0],
      [ACCOUNTS.cash, 0, cash],
      [ACCOUNTS.fx, cash > cleared ? cash - cleared : 0, cleared > cash ? cleared - cash : 0],
    ])
  }

  // Stock movements, summed per document and day so a 40-line delivery is one entry.
  let loose = 0
  const moves = new Map<string, { date: Date; contra: string; value: number; source: string; reference: string; href: string | null }>()
  for (const t of stockMoves) {
    const value = num(t.qty) * num(t.unitCost)
    if (value === 0) continue
    const contra =
      t.referenceType === "PurchaseOrder" ? ACCOUNTS.grni
      : t.referenceType === "ProductionOrder" ? ACCOUNTS.wip
      : t.referenceType === "DeliveryNote" || t.referenceType === "CustomerReturn" ? ACCOUNTS.cogs
      : t.referenceType === "SupplierReturn" ? ACCOUNTS.grni
      : t.type === "ISSUE" ? ACCOUNTS.stockUsed
      : ACCOUNTS.stockAdjustments
    const source =
      t.referenceType === "PurchaseOrder" ? "Goods receipt"
      : t.referenceType === "ProductionOrder" ? "Production"
      : t.referenceType === "DeliveryNote" ? "Delivery (cost of sales)"
      : t.referenceType === "CustomerReturn" ? "Customer return"
      : t.referenceType === "SupplierReturn" ? "Return to supplier"
      : t.type === "ISSUE" ? "Stock issue"
      : "Stock adjustment"
    const href =
      t.referenceType === "PurchaseOrder" ? `/dashboard/procurement/purchase-orders/${t.referenceId}`
      : t.referenceType === "ProductionOrder" ? `/dashboard/manufacturing/production-orders/${t.referenceId}`
      : t.referenceType === "DeliveryNote" ? `/dashboard/sales/deliveries/${t.referenceId}`
      : t.referenceType === "CustomerReturn" ? `/dashboard/sales/returns/${t.referenceId}`
      : t.referenceType === "SupplierReturn" ? `/dashboard/procurement/returns/${t.referenceId}`
      : null
    const day = t.createdAt.toISOString().slice(0, 10)
    const key = t.referenceId ? `${t.referenceType}:${t.referenceId}:${contra}:${day}:${value > 0 ? "in" : "out"}` : `loose:${loose++}`
    const m = moves.get(key) ?? { date: t.createdAt, contra, value: 0, source, reference: t.referenceType ?? t.type, href }
    m.value += value
    moves.set(key, m)
  }
  const refNumbers = await documentNumbers(orgId, [...moves.values()])
  for (const m of moves.values()) {
    const reference = refNumbers.get(m.href ?? "") ?? m.reference
    if (m.value > 0) entry(m.date, m.source, reference, "", m.href, [[ACCOUNTS.inventory, m.value, 0], [m.contra, 0, m.value]])
    else entry(m.date, m.source, reference, "", m.href, [[m.contra, -m.value, 0], [ACCOUNTS.inventory, 0, -m.value]])
  }

  for (const l of landedCosts) {
    entry(l.createdAt, "Landed cost", l.po.poNumber, l.description, `/dashboard/procurement/purchase-orders/${l.poId}`, [
      [ACCOUNTS.inventory, num(l.capitalisedAmount), 0],
      [ACCOUNTS.cogs, num(l.expensedAmount), 0],
      [ACCOUNTS.accruedLanded, 0, num(l.baseAmount)],
    ])
  }

  for (const j of journals) {
    for (const line of j.lines) {
      postings.push({ date: j.date, accountCode: line.accountCode, debit: num(line.debit), credit: num(line.credit), source: "Journal", reference: j.entryNumber, memo: line.description || j.memo, href: `/dashboard/finance/ledger/journals#${j.id}` })
    }
  }

  postings.sort((a, b) => a.date.getTime() - b.date.getTime())
  return { base, postings, missingRates: [...missing] }
}

/** PO / delivery / production numbers for stock-movement references. */
async function documentNumbers(orgId: string, moves: { href: string | null }[]) {
  const db = tenantDb(orgId)
  const ids = (prefix: string) => [...new Set(moves.filter((m) => m.href?.startsWith(prefix)).map((m) => m.href!.slice(prefix.length)))]
  const [pos, dns, prods, rmas, rtvs] = await Promise.all([
    db.purchaseOrder.findMany({ where: { id: { in: ids("/dashboard/procurement/purchase-orders/") } }, select: { id: true, poNumber: true } }),
    db.deliveryNote.findMany({ where: { id: { in: ids("/dashboard/sales/deliveries/") } }, select: { id: true, deliveryNumber: true } }),
    db.productionOrder.findMany({ where: { id: { in: ids("/dashboard/manufacturing/production-orders/") } }, select: { id: true, orderNumber: true } }),
    db.customerReturn.findMany({ where: { id: { in: ids("/dashboard/sales/returns/") } }, select: { id: true, returnNumber: true } }),
    db.supplierReturn.findMany({ where: { id: { in: ids("/dashboard/procurement/returns/") } }, select: { id: true, returnNumber: true } }),
  ])
  const out = new Map<string, string>()
  for (const p of pos) out.set(`/dashboard/procurement/purchase-orders/${p.id}`, p.poNumber)
  for (const d of dns) out.set(`/dashboard/sales/deliveries/${d.id}`, d.deliveryNumber)
  for (const p of prods) if (p.orderNumber) out.set(`/dashboard/manufacturing/production-orders/${p.id}`, p.orderNumber)
  for (const r of rmas) out.set(`/dashboard/sales/returns/${r.id}`, r.returnNumber)
  for (const r of rtvs) out.set(`/dashboard/procurement/returns/${r.id}`, r.returnNumber)
  return out
}

function endOfDay(d: Date) {
  const x = new Date(d)
  x.setUTCHours(23, 59, 59, 999)
  return x
}

export interface BalanceRow {
  code: string
  name: string
  type: AccountType
  debit: number
  credit: number
  balance: number
}

function balances(accounts: Account[], postings: Posting[]) {
  const byCode = new Map<string, { debit: number; credit: number }>()
  for (const p of postings) {
    const x = byCode.get(p.accountCode) ?? { debit: 0, credit: 0 }
    x.debit += p.debit
    x.credit += p.credit
    byCode.set(p.accountCode, x)
  }
  const known = new Map(accounts.map((a) => [a.code, a]))
  const rows: BalanceRow[] = []
  for (const [code, x] of byCode) {
    const a = known.get(code) ?? { code, name: `Unknown account ${code}`, type: "EXPENSE" as AccountType, system: false }
    const debit = r2(x.debit)
    const credit = r2(x.credit)
    rows.push({ code, name: a.name, type: a.type, debit, credit, balance: r2(isDebitNormal(a.type) ? debit - credit : credit - debit) })
  }
  return rows.sort((a, b) => a.code.localeCompare(b.code))
}

export async function trialBalance(orgId: string, asAt: Date) {
  const [{ base, postings, missingRates }, accounts] = await Promise.all([ledgerPostings(orgId, endOfDay(asAt)), chartOfAccounts(orgId)])
  const rows = balances(accounts, postings).filter((r) => r.debit !== 0 || r.credit !== 0)
  const net = rows.map((r) => ({ ...r, debit: r2(Math.max(0, r.debit - r.credit)), credit: r2(Math.max(0, r.credit - r.debit)) }))
  return {
    currency: base,
    asAt,
    missingRates,
    rows: net,
    totalDebit: r2(net.reduce((s, r) => s + r.debit, 0)),
    totalCredit: r2(net.reduce((s, r) => s + r.credit, 0)),
  }
}

export async function profitAndLoss(orgId: string, from: Date, to: Date) {
  const [{ base, postings, missingRates }, accounts] = await Promise.all([ledgerPostings(orgId, endOfDay(to)), chartOfAccounts(orgId)])
  const inRange = postings.filter((p) => p.date >= from)
  const rows = balances(accounts, inRange).filter((r) => r.type === "INCOME" || r.type === "EXPENSE")
  const income = rows.filter((r) => r.type === "INCOME")
  const costOfSales = rows.filter((r) => r.type === "EXPENSE" && r.code >= "5000" && r.code < "5200")
  const expenses = rows.filter((r) => r.type === "EXPENSE" && !costOfSales.includes(r))
  const sum = (xs: BalanceRow[]) => r2(xs.reduce((s, r) => s + r.balance, 0))
  const revenue = sum(income)
  const cogs = sum(costOfSales)
  const opex = sum(expenses)
  return { currency: base, from, to, missingRates, income, costOfSales, expenses, revenue, cogs, grossProfit: r2(revenue - cogs), grossMargin: revenue ? r2(((revenue - cogs) / revenue) * 100) : null, operatingExpenses: opex, netProfit: r2(revenue - cogs - opex) }
}

export async function balanceSheet(orgId: string, asAt: Date) {
  const [{ base, postings, missingRates }, accounts] = await Promise.all([ledgerPostings(orgId, endOfDay(asAt)), chartOfAccounts(orgId)])
  const rows = balances(accounts, postings)
  const pick = (t: AccountType) => rows.filter((r) => r.type === t && r.balance !== 0)
  const earnings = r2(rows.filter((r) => r.type === "INCOME").reduce((s, r) => s + r.balance, 0) - rows.filter((r) => r.type === "EXPENSE").reduce((s, r) => s + r.balance, 0))
  const assets = pick("ASSET")
  const liabilities = pick("LIABILITY")
  const equity = pick("EQUITY")
  const sum = (xs: BalanceRow[]) => r2(xs.reduce((s, r) => s + r.balance, 0))
  const totalEquity = r2(sum(equity) + earnings)
  return { currency: base, asAt, missingRates, assets, liabilities, equity, earnings, totalAssets: sum(assets), totalLiabilities: sum(liabilities), totalEquity, balanced: Math.abs(sum(assets) - sum(liabilities) - totalEquity) < 0.05 }
}

export async function generalLedger(orgId: string, accountCode: string, from: Date, to: Date) {
  const [{ base, postings }, accounts] = await Promise.all([ledgerPostings(orgId, endOfDay(to)), chartOfAccounts(orgId)])
  const account = accounts.find((a) => a.code === accountCode)
  if (!account) return null
  const mine = postings.filter((p) => p.accountCode === accountCode)
  const sign = isDebitNormal(account.type) ? 1 : -1
  const opening = r2(mine.filter((p) => p.date < from).reduce((s, p) => s + sign * (p.debit - p.credit), 0))
  let running = opening
  const lines = mine
    .filter((p) => p.date >= from)
    .map((p) => {
      running = r2(running + sign * (p.debit - p.credit))
      return { ...p, balance: running }
    })
  return { currency: base, account, from, to, opening, closing: running, lines }
}

const BUCKETS = ["current", "d1_30", "d31_60", "d61_90", "d90plus"] as const
type Bucket = (typeof BUCKETS)[number]
function bucketOf(due: Date, asAt: Date): Bucket {
  const days = Math.floor((asAt.getTime() - due.getTime()) / 86_400_000)
  if (days <= 0) return "current"
  if (days <= 30) return "d1_30"
  if (days <= 60) return "d31_60"
  if (days <= 90) return "d61_90"
  return "d90plus"
}
const emptyBuckets = () => Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>

/** Open customer invoices by how overdue they are, in the base currency. */
export async function receivablesAgeing(orgId: string, asAt = new Date()) {
  const db = tenantDb(orgId)
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { currency: true } })
  const base = org?.currency ?? "USD"
  const { rateFor } = await rateLookup(orgId, base)
  const invoices = await db.salesInvoice.findMany({
    where: { type: "INVOICE", status: { in: ["ISSUED", "PARTIALLY_PAID"] } },
    select: {
      id: true, invoiceNumber: true, issueDate: true, dueDate: true, currency: true, exchangeRate: true, total: true, amountPaid: true, customerId: true,
      customer: { select: { name: true } },
      creditNotes: { where: { status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID"] } }, select: { total: true } },
    },
  })
  return ageing(base, asAt, invoices.map((i) => {
    const open = num(i.total) - i.creditNotes.reduce((s, c) => s + num(c.total), 0) - num(i.amountPaid)
    return { id: i.id, number: i.invoiceNumber, partyId: i.customerId, party: i.customer.name, date: i.issueDate, due: i.dueDate ?? i.issueDate, currency: i.currency, open, base: open * rateFor(i.currency, i.issueDate, i.exchangeRate), href: `/dashboard/sales/invoices/${i.id}` }
  }))
}

/** Open supplier bills by how overdue they are, in the base currency. */
export async function payablesAgeing(orgId: string, asAt = new Date()) {
  const db = tenantDb(orgId)
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { currency: true } })
  const base = org?.currency ?? "USD"
  const { rateFor } = await rateLookup(orgId, base)
  const invoices = await db.supplierInvoice.findMany({
    where: { type: "INVOICE", status: { notIn: ["PAID", "CANCELLED"] } },
    select: {
      id: true, invoiceNumber: true, invoiceDate: true, createdAt: true, dueDate: true, currency: true, exchangeRate: true, amount: true, withholdingTaxAmount: true, amountPaid: true, supplierId: true,
      supplier: { select: { name: true } },
      creditNotes: { where: { status: { not: "CANCELLED" } }, select: { amount: true } },
    },
  })
  return ageing(base, asAt, invoices.map((i) => {
    const date = i.invoiceDate ?? i.createdAt
    const open = num(i.amount) - num(i.withholdingTaxAmount) - i.creditNotes.reduce((s, c) => s + num(c.amount), 0) - num(i.amountPaid)
    return { id: i.id, number: i.invoiceNumber, partyId: i.supplierId, party: i.supplier.name, date, due: i.dueDate ?? date, currency: i.currency, open, base: open * rateFor(i.currency, date, i.exchangeRate), href: `/dashboard/finance/invoices/${i.id}` }
  }))
}

function ageing(base: string, asAt: Date, docs: { id: string; number: string; partyId: string; party: string; date: Date; due: Date; currency: string; open: number; base: number; href: string }[]) {
  const open = docs.filter((d) => d.open > 0.005)
  const parties = new Map<string, { partyId: string; party: string; total: number; buckets: Record<Bucket, number>; documents: { id: string; number: string; date: Date; due: Date; currency: string; open: number; base: number; bucket: Bucket; daysOverdue: number; href: string }[] }>()
  const totals = emptyBuckets()
  for (const d of open) {
    const bucket = bucketOf(d.due, asAt)
    const p = parties.get(d.partyId) ?? { partyId: d.partyId, party: d.party, total: 0, buckets: emptyBuckets(), documents: [] }
    const amount = r2(d.base)
    p.total = r2(p.total + amount)
    p.buckets[bucket] = r2(p.buckets[bucket] + amount)
    totals[bucket] = r2(totals[bucket] + amount)
    p.documents.push({ id: d.id, number: d.number, date: d.date, due: d.due, currency: d.currency, open: r2(d.open), base: amount, bucket, daysOverdue: Math.max(0, Math.floor((asAt.getTime() - d.due.getTime()) / 86_400_000)), href: d.href })
    parties.set(d.partyId, p)
  }
  return { currency: base, asAt, totals, total: r2(Object.values(totals).reduce((s, x) => s + x, 0)), parties: [...parties.values()].sort((a, b) => b.total - a.total) }
}
