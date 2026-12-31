"use client"

import { useState } from "react"
import { toast } from "sonner"

import { useBudgets, useSetBudget } from "@/hooks/use-finance"
import { useProductCategories } from "@/hooks/use-product-categories"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

function currentPeriod() {
  return new Date().toISOString().slice(0, 7)
}

export function BudgetVsActual() {
  const period = currentPeriod()
  const { data } = useBudgets(period)
  const { data: categoriesData } = useProductCategories()
  const setBudget = useSetBudget()

  const [categoryId, setCategoryId] = useState("")
  const [amount, setAmount] = useState("")

  async function handleSet() {
    const amountNum = Number(amount)
    if (!categoryId || !amount || amountNum < 0) {
      toast.error("Select a category and enter an amount")
      return
    }
    try {
      await setBudget.mutateAsync({ categoryId, period, amount: amountNum })
      toast.success("Budget set")
      setAmount("")
    } catch {
      toast.error("Couldn't set budget")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={categoryId || undefined} onValueChange={(v) => v && setCategoryId(v)}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            {categoriesData?.categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input type="number" placeholder={`Budget for ${period}`} value={amount} onChange={(e) => setAmount(e.target.value)} className="w-40" />
        <Button size="sm" variant="outline" onClick={handleSet} disabled={setBudget.isPending}>
          Set budget
        </Button>
      </div>

      {data.rows.length === 0 ? (
        <p className="text-sm text-ink-faint">No budgets set for {period} yet.</p>
      ) : (
        <div className="space-y-3">
          {data.rows.map((row) => {
            const pct = row.budgeted > 0 ? Math.min(100, Math.round((row.actual / row.budgeted) * 100)) : 0
            const over = row.actual > row.budgeted
            return (
              <div key={row.categoryId}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="text-ink">{row.categoryName}</span>
                  <span className={over ? "font-medium text-danger" : "text-ink-muted"}>
                    {row.actual.toFixed(2)} / {row.budgeted.toFixed(2)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div className={`h-2 rounded-full ${over ? "bg-danger" : "bg-brand"}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
