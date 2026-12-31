"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus, Trash2, Info, Loader2, Search } from "lucide-react"

import { useHsCodes, useCreateHsCode, useDeleteHsCode, useHsCodeLookup, type HsCode, type HsCodeLookupResult } from "@/hooks/use-hs-codes"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"
import { ApiError } from "@/lib/api-client"
import { isValidHsCodeFormat, formatHsCode, parseHsCodeStructure, HS_CODE_FACTS, HS_CHAPTERS } from "@/lib/hs-codes"

const DEFAULTS = {
  code: "",
  description: "",
  dutyRatePercent: "",
  vatRatePercent: "",
  exciseRatePercent: "",
  requiredPermits: "",
  importRestrictions: "",
}

/** "10%" -> 10, "Free" -> 0, anything else ("No change", compound/per-unit rates) -> null (can't be safely reduced to a plain percent). */
function parseNumericPercent(rate: string | null): number | null {
  if (!rate) return null
  if (/^free$/i.test(rate.trim())) return 0
  const match = rate.trim().match(/^(\d+(?:\.\d+)?)\s*%$/)
  return match ? Number(match[1]) : null
}

export function HsCodeManagement() {
  const { data } = useHsCodes()
  const [form, setForm] = useState(DEFAULTS)
  const [codeTouched, setCodeTouched] = useState(false)
  const [lookupQuery, setLookupQuery] = useState("")
  const [lookupFocused, setLookupFocused] = useState(false)
  const createMutation = useCreateHsCode()
  const deleteMutation = useDeleteHsCode()
  const { data: lookupData, isFetching: isLookingUp } = useHsCodeLookup(lookupQuery)

  const codeIsValid = form.code === "" || isValidHsCodeFormat(form.code)
  const showLookupResults = lookupFocused && lookupQuery.trim().length >= 2

  function field(key: keyof typeof DEFAULTS) {
    return { value: form[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value })) }
  }

  function handleChapterSelect(chapterCode: string) {
    const chapter = HS_CHAPTERS.find((c) => c.code === chapterCode)
    if (!chapter) return
    setForm((f) => ({ ...f, code: chapter.code, description: f.description || chapter.title }))
    setCodeTouched(false)
  }

  function handlePickLookupResult(result: HsCodeLookupResult) {
    const generalPercent = parseNumericPercent(result.generalRate)
    setForm((f) => ({
      ...f,
      code: result.htsno,
      description: result.description,
      dutyRatePercent: generalPercent != null ? String(generalPercent) : f.dutyRatePercent,
    }))
    setCodeTouched(false)
    setLookupQuery("")
    setLookupFocused(false)
  }

  async function handleAdd() {
    if (!form.code || !form.description) {
      toast.error("Code and description are required")
      return
    }
    if (!isValidHsCodeFormat(form.code)) {
      setCodeTouched(true)
      toast.error("That doesn't look like a valid HS code — see the format hint below the code field")
      return
    }
    try {
      await createMutation.mutateAsync({
        code: form.code,
        description: form.description,
        dutyRatePercent: form.dutyRatePercent ? Number(form.dutyRatePercent) : undefined,
        vatRatePercent: form.vatRatePercent ? Number(form.vatRatePercent) : undefined,
        exciseRatePercent: form.exciseRatePercent ? Number(form.exciseRatePercent) : undefined,
        requiredPermits: form.requiredPermits || undefined,
        importRestrictions: form.importRestrictions || undefined,
      })
      setForm(DEFAULTS)
      setCodeTouched(false)
      toast.success("HS code added")
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't add HS code")
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteMutation.mutateAsync(id)
      toast.success("HS code removed")
    } catch {
      toast.error("Couldn't remove HS code")
    }
  }

  const columns: SheetColumn<HsCode>[] = [
    {
      key: "code",
      label: "HS code",
      render: (h) => {
        const structure = parseHsCodeStructure(h.code)
        return (
          <div>
            <span className="font-medium text-ink">{formatHsCode(h.code)}</span>
            {structure && (
              <p className="text-xs text-ink-faint">
                Ch. {structure.chapter} · Heading {structure.heading}
                {structure.nationalExtension ? ` · national ext. ${structure.nationalExtension}` : ""}
              </p>
            )}
          </div>
        )
      },
    },
    { key: "description", label: "Description" },
    { key: "dutyRatePercent", label: "Duty %", align: "right", render: (h) => h.dutyRatePercent ?? "—" },
    { key: "vatRatePercent", label: "VAT %", align: "right", render: (h) => h.vatRatePercent ?? "—" },
    { key: "exciseRatePercent", label: "Excise %", align: "right", render: (h) => h.exciseRatePercent ?? "—" },
    { key: "requiredPermits", label: "Required permits", render: (h) => h.requiredPermits ?? "—" },
    { key: "importRestrictions", label: "Restrictions", render: (h) => h.importRestrictions ?? "—" },
    {
      key: "actions",
      label: "",
      render: (h) => (
        <Button size="icon-sm" variant="ghost" onClick={() => handleDelete(h.id)} disabled={deleteMutation.isPending}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        A reusable classification library — pick a code here when adding a shipment&apos;s cargo lines instead of
        re-typing duty/VAT/excise rates and permit requirements every time.
      </p>

      <div className="flex items-start gap-2 rounded-lg bg-info-tint px-3 py-2 text-xs text-info">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        <p>
          HS (Harmonized System) codes are maintained by the {HS_CODE_FACTS.maintainedBy} and used by{" "}
          {HS_CODE_FACTS.countriesUsing} countries to classify {HS_CODE_FACTS.productGroups} product groups. The first{" "}
          {HS_CODE_FACTS.internationalDigits} digits are the same worldwide; some countries extend that with a
          national tariff schedule — e.g. the {HS_CODE_FACTS.nationalExtensions[0].region}&apos;s{" "}
          {HS_CODE_FACTS.nationalExtensions[0].system} and the {HS_CODE_FACTS.nationalExtensions[1].region}&apos;s{" "}
          {HS_CODE_FACTS.nationalExtensions[1].system} both use {HS_CODE_FACTS.nationalExtensions[0].digits} digits.
          The schedule is revised roughly every {HS_CODE_FACTS.updateCycleYears} years.
        </p>
      </div>

      {data.hsCodes.length === 0 ? (
        <p className="text-sm text-ink-faint">No HS codes recorded yet.</p>
      ) : (
        <SheetTable columns={columns} rows={data.hsCodes} getRowKey={(h) => h.id} />
      )}

      <div className="space-y-3 rounded-xl border border-border p-4">
        <div className="space-y-1">
          <Label>Search real tariff codes</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
            <Input
              className="pl-9"
              placeholder={'Search by product, e.g. "steel pipe" or "laptop"...'}
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              onFocus={() => setLookupFocused(true)}
              onBlur={() => setTimeout(() => setLookupFocused(false), 150)}
            />
            {isLookingUp && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink-faint" />}

            {showLookupResults && (
              <div className="absolute top-full right-0 left-0 z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-border bg-card shadow-2xl">
                {isLookingUp ? (
                  <p className="p-3 text-sm text-ink-faint">Searching the live U.S. tariff schedule...</p>
                ) : !lookupData || lookupData.results.length === 0 ? (
                  <p className="p-3 text-sm text-ink-faint">No matches. Try a different or broader term.</p>
                ) : (
                  lookupData.results.map((r, i) => (
                    <button
                      key={`${r.htsno}-${i}`}
                      type="button"
                      className="block w-full border-b border-border px-3 py-2 text-left text-sm last:border-0 hover:bg-muted"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handlePickLookupResult(r)}
                    >
                      <span className="font-medium text-ink">{r.htsno}</span>
                      <p className="text-xs text-ink-muted">{r.description}</p>
                      {r.generalRate && <p className="text-xs text-ink-faint">U.S. general duty rate: {r.generalRate}</p>}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          <p className="text-xs text-ink-faint">
            Live results from the U.S. International Trade Commission&apos;s Harmonized Tariff Schedule — real, current
            data, not stored by this app. Only the <strong>first 6 digits</strong> of any result are the international
            HS standard; the rest of the code and the shown duty rate are U.S.-specific and may not apply to your own
            country&apos;s import.
          </p>
        </div>

        <div className="space-y-1">
          <Label>Or start from a chapter</Label>
          <Select value="" onValueChange={(v) => v && handleChapterSelect(String(v))}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Browse the 96 WCO chapters by category..." />
            </SelectTrigger>
            <SelectContent>
              {HS_CHAPTERS.map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.code} — {c.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="space-y-1">
            <Input
              placeholder="HS code (e.g. 7210.49.00)"
              {...field("code")}
              onBlur={() => setCodeTouched(true)}
              aria-invalid={codeTouched && !codeIsValid}
            />
            {codeTouched && !codeIsValid && (
              <p className="text-xs text-danger">6 digits internationally, optionally extended to 8 or 10 by country.</p>
            )}
          </div>
          <Input placeholder="Tariff description" {...field("description")} className="sm:col-span-3" />
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <Input type="number" step="0.01" placeholder="Duty %" {...field("dutyRatePercent")} />
          <Input type="number" step="0.01" placeholder="VAT %" {...field("vatRatePercent")} />
          <Input type="number" step="0.01" placeholder="Excise %" {...field("exciseRatePercent")} />
          <Button type="button" onClick={handleAdd} disabled={createMutation.isPending}>
            <Plus className="size-4" /> Add
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="Required permits" {...field("requiredPermits")} />
          <Input placeholder="Import restrictions" {...field("importRestrictions")} />
        </div>
      </div>
    </div>
  )
}
