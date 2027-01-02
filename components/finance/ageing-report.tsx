"use client"

import { Fragment, useState } from "react"
import Link from "next/link"
import { ChevronDown, ChevronRight } from "lucide-react"

import { reportUrl, useFinanceReport, type AgeBucket, type AgeingReport } from "@/hooks/use-ledger"
import { formatDate, formatMoney } from "@/lib/commerce"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { CsvButton, DateField, Segmented, todayIso } from "@/components/finance/report-controls"

const BUCKETS: { key: AgeBucket; label: string }[] = [
  { key: "current", label: "Not yet due" },
  { key: "d1_30", label: "1–30 days" },
  { key: "d31_60", label: "31–60 days" },
  { key: "d61_90", label: "61–90 days" },
  { key: "d90plus", label: "Over 90 days" },
]

export function AgeingReportView({ initial = "receivables" }: { initial?: "receivables" | "payables" }) {
  const [kind, setKind] = useState<"receivables" | "payables">(initial)
  const [asAt, setAsAt] = useState(todayIso)
  const [open, setOpen] = useState<string | null>(null)
  const params = { report: kind, asAt }
  const { data } = useFinanceReport<AgeingReport>(params)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={kind}
          onChange={(v) => {
            setKind(v)
            setOpen(null)
          }}
          options={[
            { value: "receivables", label: "Customers owe us" },
            { value: "payables", label: "We owe suppliers" },
          ]}
        />
        <div className="flex items-center gap-3">
          <DateField id="age-asat" label="As at" value={asAt} onChange={setAsAt} />
          <CsvButton href={reportUrl(params, true)} />
        </div>
      </div>
      {!data ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Bucket label="Total open" value={formatMoney(data.total, data.currency)} strong />
            {BUCKETS.map((b) => (
              <Bucket key={b.key} label={b.label} value={formatMoney(data.totals[b.key], data.currency)} warn={b.key !== "current" && data.totals[b.key] > 0} />
            ))}
          </div>
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th className="px-4 py-2">{kind === "receivables" ? "Customer" : "Supplier"}</th>
                    {BUCKETS.map((b) => (
                      <th key={b.key} className="px-3 py-2 text-right">
                        {b.label}
                      </th>
                    ))}
                    <th className="px-4 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.parties.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-ink-muted">
                        Nothing outstanding.
                      </td>
                    </tr>
                  )}
                  {data.parties.map((p) => (
                    <Fragment key={p.partyId}>
                      <tr className="cursor-pointer border-b border-border/60 hover:bg-muted/30" onClick={() => setOpen(open === p.partyId ? null : p.partyId)}>
                        <td className="px-4 py-2 font-medium text-ink">
                          <span className="inline-flex items-center gap-1">
                            {open === p.partyId ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                            {p.party}
                          </span>
                        </td>
                        {BUCKETS.map((b) => (
                          <td key={b.key} className={`px-3 py-2 text-right tabular-nums ${b.key !== "current" && p.buckets[b.key] > 0 ? "text-destructive" : "text-ink"}`}>
                            {p.buckets[b.key] ? formatMoney(p.buckets[b.key], data.currency) : ""}
                          </td>
                        ))}
                        <td className="px-4 py-2 text-right font-medium tabular-nums text-ink">{formatMoney(p.total, data.currency)}</td>
                      </tr>
                      {open === p.partyId &&
                        p.documents.map((d) => (
                          <tr key={d.id} className="border-b border-border/40 bg-muted/20 text-xs">
                            <td className="py-1.5 pr-4 pl-10" colSpan={3}>
                              <Link href={d.href} className="font-medium text-brand hover:underline">
                                {d.number}
                              </Link>
                              <span className="text-ink-muted">
                                {" "}
                                · {formatDate(d.date)} · due {formatDate(d.due)}
                                {d.daysOverdue > 0 && <span className="text-destructive"> · {d.daysOverdue} days overdue</span>}
                              </span>
                            </td>
                            <td colSpan={3} className="px-3 py-1.5 text-right text-ink-muted">
                              {d.currency !== data.currency && formatMoney(d.open, d.currency)}
                            </td>
                            <td className="px-4 py-1.5 text-right tabular-nums text-ink">{formatMoney(d.base, data.currency)}</td>
                          </tr>
                        ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
          <p className="text-xs text-ink-faint">
            Amounts net of payments and credit notes{kind === "payables" ? " and withholding tax" : ""}, converted to {data.currency}. Overdue counts from the due date (the document date when none is set).
          </p>
        </>
      )}
    </div>
  )
}

function Bucket({ label, value, strong, warn }: { label: string; value: string; strong?: boolean; warn?: boolean }) {
  return (
    <Card>
      <CardContent className="pt-4 pb-4">
        <p className="text-xs text-ink-muted">{label}</p>
        <p className={`text-lg tabular-nums ${strong ? "font-bold text-ink" : warn ? "font-semibold text-destructive" : "font-semibold text-ink"}`}>{value}</p>
      </CardContent>
    </Card>
  )
}
