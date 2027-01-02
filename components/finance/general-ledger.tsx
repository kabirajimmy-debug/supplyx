"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

import { reportUrl, useAccounts, useFinanceReport, type LedgerReport } from "@/hooks/use-ledger"
import { formatDate, formatMoney } from "@/lib/commerce"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { CsvButton, DateField, todayIso, yearStartIso } from "@/components/finance/report-controls"

export function GeneralLedger() {
  const search = useSearchParams()
  const router = useRouter()
  const account = search.get("account") ?? "1000"
  const [from, setFrom] = useState(yearStartIso)
  const [to, setTo] = useState(todayIso)
  const { data: accounts } = useAccounts()
  const params = { report: "ledger", account, from, to }
  const { data } = useFinanceReport<LedgerReport>(params)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label htmlFor="gl-account" className="flex items-center gap-2 text-sm text-ink-muted">
          Account
          <select
            id="gl-account"
            value={account}
            onChange={(e) => router.replace(`/dashboard/finance/ledger?account=${e.target.value}`)}
            className="h-9 max-w-xs rounded-md border border-border bg-background px-2 text-sm text-ink"
          >
            {(accounts?.accounts ?? []).map((a) => (
              <option key={a.code} value={a.code}>
                {a.code} · {a.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <DateField id="gl-from" label="From" value={from} onChange={setFrom} />
          <DateField id="gl-to" label="To" value={to} onChange={setTo} />
          <CsvButton href={reportUrl(params, true)} />
        </div>
      </div>
      {!data ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-2">Date</th>
                  <th className="px-4 py-2">Source</th>
                  <th className="px-4 py-2">Reference</th>
                  <th className="px-4 py-2">Details</th>
                  <th className="px-4 py-2 text-right">Debit</th>
                  <th className="px-4 py-2 text-right">Credit</th>
                  <th className="px-4 py-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border/60 bg-muted/20">
                  <td className="px-4 py-1.5 text-ink-muted" colSpan={6}>
                    Opening balance
                  </td>
                  <td className="px-4 py-1.5 text-right font-medium tabular-nums text-ink">{formatMoney(data.opening, data.currency)}</td>
                </tr>
                {data.lines.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-ink-muted">
                      No entries in this period.
                    </td>
                  </tr>
                )}
                {data.lines.map((l, i) => (
                  <tr key={i} className="border-b border-border/60">
                    <td className="px-4 py-1.5 whitespace-nowrap text-ink">{formatDate(l.date)}</td>
                    <td className="px-4 py-1.5 text-ink-muted">{l.source}</td>
                    <td className="px-4 py-1.5">
                      {l.href ? (
                        <Link href={l.href} className="text-brand hover:underline">
                          {l.reference}
                        </Link>
                      ) : (
                        <span className="text-ink">{l.reference}</span>
                      )}
                    </td>
                    <td className="px-4 py-1.5 text-ink-muted">{l.memo}</td>
                    <td className="px-4 py-1.5 text-right tabular-nums text-ink">{l.debit ? formatMoney(l.debit, data.currency) : ""}</td>
                    <td className="px-4 py-1.5 text-right tabular-nums text-ink">{l.credit ? formatMoney(l.credit, data.currency) : ""}</td>
                    <td className="px-4 py-1.5 text-right tabular-nums text-ink">{formatMoney(l.balance, data.currency)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-ink/20 font-bold">
                  <td className="px-4 py-2 text-ink" colSpan={6}>
                    Closing balance
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-ink">{formatMoney(data.closing, data.currency)}</td>
                </tr>
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
