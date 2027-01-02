"use client"

import { useState } from "react"
import Link from "next/link"

import { reportUrl, useFinanceReport, type BalanceRow, type BalanceSheet, type ProfitAndLoss, type TrialBalance } from "@/hooks/use-ledger"
import { formatMoney } from "@/lib/commerce"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { CsvButton, DateField, MissingRatesNotice, Segmented, todayIso, yearStartIso } from "@/components/finance/report-controls"

type Tab = "profit-loss" | "balance-sheet" | "trial-balance"

export function FinancialStatements() {
  const [tab, setTab] = useState<Tab>("profit-loss")
  const [from, setFrom] = useState(yearStartIso)
  const [to, setTo] = useState(todayIso)
  const [asAt, setAsAt] = useState(todayIso)
  const params: Record<string, string> = tab === "profit-loss" ? { report: tab, from, to } : { report: tab, asAt }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "profit-loss", label: "Profit & loss" },
            { value: "balance-sheet", label: "Balance sheet" },
            { value: "trial-balance", label: "Trial balance" },
          ]}
        />
        <div className="flex flex-wrap items-center gap-3">
          {tab === "profit-loss" ? (
            <>
              <DateField id="fs-from" label="From" value={from} onChange={setFrom} />
              <DateField id="fs-to" label="To" value={to} onChange={setTo} />
            </>
          ) : (
            <DateField id="fs-asat" label="As at" value={asAt} onChange={setAsAt} />
          )}
          <CsvButton href={reportUrl(params, true)} />
        </div>
      </div>
      {tab === "profit-loss" && <ProfitLossView params={params} />}
      {tab === "balance-sheet" && <BalanceSheetView params={params} />}
      {tab === "trial-balance" && <TrialBalanceView params={params} />}
      <p className="text-xs text-ink-faint">
        Built automatically from issued invoices and credit notes, payments, supplier bills, costed stock movements, landed costs and manual journals. Drafts, proformas and voided documents are left
        out. Opening balances and anything the system doesn&apos;t record (rent, salaries, bank charges) go in through{" "}
        <Link href="/dashboard/finance/ledger/journals" className="text-brand hover:underline">
          journals
        </Link>
        .
      </p>
    </div>
  )
}

function Rows({ rows, currency }: { rows: BalanceRow[]; currency: string }) {
  return (
    <>
      {rows.map((r) => (
        <tr key={r.code} className="border-b border-border/60">
          <td className="py-1.5 pl-6 text-ink">
            <Link href={`/dashboard/finance/ledger?account=${r.code}`} className="hover:text-brand">
              <span className="mr-2 text-ink-faint">{r.code}</span>
              {r.name}
            </Link>
          </td>
          <td className="py-1.5 pr-4 text-right tabular-nums text-ink">{formatMoney(r.balance, currency)}</td>
        </tr>
      ))}
    </>
  )
}
function Heading({ children }: { children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={2} className="pt-4 pb-1 pl-4 text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {children}
      </td>
    </tr>
  )
}
function Total({ label, value, currency, strong }: { label: string; value: number; currency: string; strong?: boolean }) {
  return (
    <tr className={strong ? "border-t-2 border-ink/20" : ""}>
      <td className={`py-2 pl-4 ${strong ? "font-bold" : "font-medium"} text-ink`}>{label}</td>
      <td className={`py-2 pr-4 text-right tabular-nums ${strong ? "font-bold" : "font-medium"} ${value < 0 ? "text-destructive" : "text-ink"}`}>{formatMoney(value, currency)}</td>
    </tr>
  )
}
function Statement({ children }: { children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <tbody>{children}</tbody>
        </table>
      </CardContent>
    </Card>
  )
}

function ProfitLossView({ params }: { params: Record<string, string> }) {
  const { data } = useFinanceReport<ProfitAndLoss>(params)
  if (!data) return <Skeleton className="h-80 w-full" />
  const c = data.currency
  return (
    <div className="space-y-4">
      <MissingRatesNotice currencies={data.missingRates} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi label="Revenue" value={formatMoney(data.revenue, c)} />
        <Kpi label="Gross profit" value={formatMoney(data.grossProfit, c)} sub={data.grossMargin != null ? `${data.grossMargin}% margin` : undefined} />
        <Kpi label="Net profit" value={formatMoney(data.netProfit, c)} negative={data.netProfit < 0} />
      </div>
      <Statement>
        <Heading>Revenue</Heading>
        <Rows rows={data.income} currency={c} />
        <Total label="Total revenue" value={data.revenue} currency={c} />
        <Heading>Cost of sales</Heading>
        <Rows rows={data.costOfSales} currency={c} />
        <Total label="Gross profit" value={data.grossProfit} currency={c} strong />
        <Heading>Expenses</Heading>
        <Rows rows={data.expenses} currency={c} />
        <Total label="Total expenses" value={data.operatingExpenses} currency={c} />
        <Total label="Net profit" value={data.netProfit} currency={c} strong />
      </Statement>
    </div>
  )
}

function BalanceSheetView({ params }: { params: Record<string, string> }) {
  const { data } = useFinanceReport<BalanceSheet>(params)
  if (!data) return <Skeleton className="h-80 w-full" />
  const c = data.currency
  return (
    <div className="space-y-4">
      <MissingRatesNotice currencies={data.missingRates} />
      {!data.balanced && <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-ink">Assets don&apos;t equal liabilities plus equity. Check manual journals for unknown accounts.</p>}
      <Statement>
        <Heading>Assets</Heading>
        <Rows rows={data.assets} currency={c} />
        <Total label="Total assets" value={data.totalAssets} currency={c} strong />
        <Heading>Liabilities</Heading>
        <Rows rows={data.liabilities} currency={c} />
        <Total label="Total liabilities" value={data.totalLiabilities} currency={c} />
        <Heading>Equity</Heading>
        <Rows rows={data.equity} currency={c} />
        <tr className="border-b border-border/60">
          <td className="py-1.5 pl-6 text-ink">Earnings to date</td>
          <td className="py-1.5 pr-4 text-right tabular-nums text-ink">{formatMoney(data.earnings, c)}</td>
        </tr>
        <Total label="Total equity" value={data.totalEquity} currency={c} />
        <Total label="Liabilities and equity" value={data.totalLiabilities + data.totalEquity} currency={c} strong />
      </Statement>
    </div>
  )
}

function TrialBalanceView({ params }: { params: Record<string, string> }) {
  const { data } = useFinanceReport<TrialBalance>(params)
  if (!data) return <Skeleton className="h-80 w-full" />
  const c = data.currency
  return (
    <div className="space-y-4">
      <MissingRatesNotice currencies={data.missingRates} />
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-2">Account</th>
                <th className="px-4 py-2 text-right">Debit</th>
                <th className="px-4 py-2 text-right">Credit</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-ink-muted">
                    Nothing posted yet.
                  </td>
                </tr>
              )}
              {data.rows.map((r) => (
                <tr key={r.code} className="border-b border-border/60">
                  <td className="px-4 py-1.5">
                    <Link href={`/dashboard/finance/ledger?account=${r.code}`} className="text-ink hover:text-brand">
                      <span className="mr-2 text-ink-faint">{r.code}</span>
                      {r.name}
                    </Link>
                  </td>
                  <td className="px-4 py-1.5 text-right tabular-nums text-ink">{r.debit ? formatMoney(r.debit, c) : ""}</td>
                  <td className="px-4 py-1.5 text-right tabular-nums text-ink">{r.credit ? formatMoney(r.credit, c) : ""}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-ink/20 font-bold">
                <td className="px-4 py-2 text-ink">Total</td>
                <td className="px-4 py-2 text-right tabular-nums text-ink">{formatMoney(data.totalDebit, c)}</td>
                <td className="px-4 py-2 text-right tabular-nums text-ink">{formatMoney(data.totalCredit, c)}</td>
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}

function Kpi({ label, value, sub, negative }: { label: string; value: string; sub?: string; negative?: boolean }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-ink-muted">{label}</p>
        <p className={`text-2xl font-bold tabular-nums ${negative ? "text-destructive" : "text-ink"}`}>{value}</p>
        {sub && <p className="text-xs text-ink-faint">{sub}</p>}
      </CardContent>
    </Card>
  )
}
