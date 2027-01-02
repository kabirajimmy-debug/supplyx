"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus, Trash2, Undo2 } from "lucide-react"

import { useAccounts, useCreateAccount, useCreateJournal, useJournals, useReverseJournal, type AccountType } from "@/hooks/use-ledger"
import { formatDate } from "@/lib/commerce"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/status-badge"
import { todayIso } from "@/components/finance/report-controls"

const selectClass = "h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
type Line = { accountCode: string; description: string; debit: string; credit: string }
const blank = (): Line => ({ accountCode: "", description: "", debit: "", credit: "" })

export function JournalsManager() {
  const { data: journals } = useJournals()
  const { data: accounts } = useAccounts()
  const reverse = useReverseJournal()
  const [showForm, setShowForm] = useState(false)
  const [showAccount, setShowAccount] = useState(false)
  const names = new Map((accounts?.accounts ?? []).map((a) => [a.code, a.name]))

  async function doReverse(id: string, number: string) {
    if (!window.confirm(`Reverse ${number}? A new journal with the opposite amounts will be posted today.`)) return
    try {
      const r = await reverse.mutateAsync(id)
      toast.success(`Reversed with ${r.entryNumber}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't reverse")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {!showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="size-4" /> New journal
          </Button>
        )}
        {!showAccount && (
          <Button size="sm" variant="outline" onClick={() => setShowAccount(true)}>
            <Plus className="size-4" /> Add account
          </Button>
        )}
      </div>
      {showAccount && <AccountForm onDone={() => setShowAccount(false)} />}
      {showForm && <JournalForm onDone={() => setShowForm(false)} />}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Journals</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(journals?.entries ?? []).length === 0 && (
            <p className="text-sm text-ink-muted">No manual journals yet. Use one for opening balances (cash, stock, loans, capital) and costs the system doesn&apos;t record, such as rent, salaries and bank charges.</p>
          )}
          {(journals?.entries ?? []).map((j) => (
            <div key={j.id} id={j.id} className="rounded-md border border-border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-ink">
                    {j.entryNumber} · {j.memo}
                  </p>
                  <p className="text-xs text-ink-faint">
                    {formatDate(j.date)}
                    {j.reference && ` · ref ${j.reference}`} · {j.createdBy.name}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {j.status === "REVERSED" && <StatusBadge label="Reversed" tone="faint" />}
                  {j.status !== "REVERSED" && !j.memo.startsWith("Reversal of ") && (
                    <Button size="sm" variant="ghost" onClick={() => doReverse(j.id, j.entryNumber)} disabled={reverse.isPending}>
                      <Undo2 className="size-4" /> Reverse
                    </Button>
                  )}
                </div>
              </div>
              <table className="mt-2 w-full text-xs">
                <tbody>
                  {j.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="py-0.5 text-ink">
                        <span className="mr-1.5 text-ink-faint">{l.accountCode}</span>
                        {names.get(l.accountCode) ?? "Unknown account"}
                        {l.description && <span className="text-ink-muted"> · {l.description}</span>}
                      </td>
                      <td className="w-28 py-0.5 text-right tabular-nums text-ink">{Number(l.debit) ? money(Number(l.debit)) : ""}</td>
                      <td className="w-28 py-0.5 text-right tabular-nums text-ink">{Number(l.credit) ? money(Number(l.credit)) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Chart of accounts</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {(accounts?.accounts ?? []).map((a) => (
              <li key={a.code} className="flex justify-between gap-2">
                <span className="text-ink">
                  <span className="mr-2 text-ink-faint">{a.code}</span>
                  {a.name}
                </span>
                <span className="text-xs text-ink-faint">{a.type.toLowerCase()}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}

function JournalForm({ onDone }: { onDone: () => void }) {
  const { data: accounts } = useAccounts()
  const create = useCreateJournal()
  const [date, setDate] = useState(todayIso)
  const [memo, setMemo] = useState("")
  const [reference, setReference] = useState("")
  const [lines, setLines] = useState<Line[]>([blank(), blank()])
  const debit = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0)
  const credit = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0)
  const balanced = Math.abs(debit - credit) < 0.005 && debit > 0
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      const j = await create.mutateAsync({
        date,
        memo,
        reference: reference || null,
        lines: lines.filter((l) => l.accountCode && (Number(l.debit) || Number(l.credit))).map((l) => ({ accountCode: l.accountCode, description: l.description || null, debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 })),
      })
      toast.success(`Posted ${j.entryNumber}`)
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't post the journal")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">New journal</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[10rem_1fr_12rem]">
            <div className="space-y-1.5">
              <Label htmlFor="j-date">Date</Label>
              <Input id="j-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="j-memo">Description</Label>
              <Input id="j-memo" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="Opening balances, January rent..." required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="j-ref">Reference</Label>
              <Input id="j-ref" value={reference} onChange={(e) => setReference(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            {lines.map((l, i) => (
              <div key={i} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_8rem_8rem_2rem]">
                <select aria-label="Account" value={l.accountCode} onChange={(e) => set(i, { accountCode: e.target.value })} className={selectClass}>
                  <option value="">Account...</option>
                  {(accounts?.accounts ?? []).map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </select>
                <Input aria-label="Line note" value={l.description} onChange={(e) => set(i, { description: e.target.value })} placeholder="Note (optional)" />
                <Input aria-label="Debit" type="number" step="0.01" min="0" value={l.debit} onChange={(e) => set(i, { debit: e.target.value, credit: e.target.value ? "" : l.credit })} placeholder="Debit" />
                <Input aria-label="Credit" type="number" step="0.01" min="0" value={l.credit} onChange={(e) => set(i, { credit: e.target.value, debit: e.target.value ? "" : l.debit })} placeholder="Credit" />
                <Button type="button" size="icon" variant="ghost" aria-label="Remove line" disabled={lines.length <= 2} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            <Button type="button" size="sm" variant="ghost" onClick={() => setLines((ls) => [...ls, blank()])}>
              <Plus className="size-4" /> Add line
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <p className={`text-sm ${balanced ? "text-ink-muted" : "text-destructive"}`}>
              Debits {money(debit)} · Credits {money(credit)}
              {!balanced && debit + credit > 0 && ` · out by ${money(Math.abs(debit - credit))}`}
            </p>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={!balanced || create.isPending}>
                {create.isPending ? "Posting..." : "Post journal"}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={onDone}>
                Cancel
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

function AccountForm({ onDone }: { onDone: () => void }) {
  const create = useCreateAccount()
  const [code, setCode] = useState("")
  const [name, setName] = useState("")
  const [type, setType] = useState<AccountType>("EXPENSE")

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await create.mutateAsync({ code, name, type })
      toast.success(`Account ${code} added`)
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't add the account")
    }
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={submit} className="grid items-end gap-3 sm:grid-cols-[8rem_1fr_10rem_auto]">
          <div className="space-y-1.5">
            <Label htmlFor="a-code">Code</Label>
            <Input id="a-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6100" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-name">Name</Label>
            <Input id="a-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rent" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-type">Type</Label>
            <select id="a-type" value={type} onChange={(e) => setType(e.target.value as AccountType)} className={selectClass}>
              <option value="ASSET">Asset</option>
              <option value="LIABILITY">Liability</option>
              <option value="EQUITY">Equity</option>
              <option value="INCOME">Income</option>
              <option value="EXPENSE">Expense</option>
            </select>
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={create.isPending}>
              Add
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onDone}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
