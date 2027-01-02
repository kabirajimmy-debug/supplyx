"use client"

import { useMemo } from "react"
import { useFieldArray, useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useProductsOptions } from "@/hooks/use-products"
import { useTaxRates } from "@/hooks/use-commerce"
import { UNITS_OF_MEASURE, documentTotals, formatMoney, lineAmounts } from "@/lib/commerce"

export interface LineValues {
  /** Set on supplier-invoice lines copied from a PO line (kept hidden in the editor). */
  poLineId?: string
  productId?: string
  description: string
  qty: number
  unitPrice: number
  uom?: string
  discountPercent?: number
  taxRatePercent?: number
  requestedDate?: string
  hsCode?: string
  countryOfOrigin?: string
}

export interface WithLines {
  lines: LineValues[]
  currency: string
  shippingCost?: number
}

export const EMPTY_LINE: LineValues = { productId: "", description: "", qty: 1, unitPrice: 0, uom: "EA" }

const NONE = "__none"

interface Props {
  control: Control<WithLines>
  setValue: UseFormSetValue<WithLines>
  /** Which product price pre-fills the line: purchase cost or selling price. */
  priceSource: "cost" | "sellingPrice"
  showRequestedDate?: boolean
  showTradeFields?: boolean
  /** Withholding tax % to show in the totals (supplier invoices). */
  withholdingPercent?: number
  /** Customer-specific price for a product at a quantity (price lists); null falls back to the product's price. */
  priceFor?: (productId: string, qty: number, currency: string | undefined) => { unitPrice: number; discountPercent?: number | null } | null
}

/**
 * Line items with product pick-list, unit, discount and tax per line, and a
 * live totals summary (subtotal, discount, tax per rate, shipping, total).
 */
export function LineItemsEditor({ control, setValue, priceSource, showRequestedDate, showTradeFields, withholdingPercent, priceFor }: Props) {
  const { fields, append, remove } = useFieldArray({ control, name: "lines" })
  const lines = useWatch({ control, name: "lines" })
  const currency = useWatch({ control, name: "currency" })
  const shippingCost = useWatch({ control, name: "shippingCost" })
  const { data: productsData } = useProductsOptions()
  const { data: taxData } = useTaxRates()

  const taxOptions = useMemo(() => {
    const rates = (taxData?.taxRates ?? []).filter((t) => t.active && t.type !== "WITHHOLDING")
    return rates.map((t) => ({ value: String(Number(t.ratePercent)), label: `${t.name}` }))
  }, [taxData])

  const totals = documentTotals(lines ?? [], { shipping: shippingCost, withholdingPercent })

  function pickProduct(index: number, productId: string) {
    setValue(`lines.${index}.productId`, productId)
    const product = productsData?.products.find((p) => p.id === productId)
    if (!product) return
    setValue(`lines.${index}.description`, product.name, { shouldValidate: true })
    if (product.uom) setValue(`lines.${index}.uom`, product.uom)
    const special = priceFor?.(productId, Number(lines?.[index]?.qty ?? 1) || 1, currency as string | undefined)
    const price = special ? special.unitPrice : product[priceSource]
    if (price !== null && price !== undefined) setValue(`lines.${index}.unitPrice`, Number(price))
    if (special?.discountPercent != null) setValue(`lines.${index}.discountPercent`, Number(special.discountPercent))
    if (showTradeFields) {
      if (product.hsCode) setValue(`lines.${index}.hsCode`, product.hsCode)
      if (product.countryOfOrigin) setValue(`lines.${index}.countryOfOrigin`, product.countryOfOrigin)
    }
  }

  function numberInput(index: number, key: "qty" | "unitPrice" | "discountPercent", step: string, label: string) {
    const value = lines?.[index]?.[key]
    return (
      <Input
        aria-label={label}
        type="number"
        step={step}
        min="0"
        className="h-8 text-right tabular-nums"
        value={value ?? ""}
        onChange={(e) => {
          setValue(`lines.${index}.${key}`, (e.target.value === "" ? (key === "discountPercent" ? undefined : 0) : Number(e.target.value)) as number, {
            shouldValidate: true,
          })
          // Quantity breaks on a price list: re-price when the quantity changes.
          const productId = lines?.[index]?.productId
          if (key === "qty" && priceFor && productId) {
            const special = priceFor(productId, Number(e.target.value) || 0, currency as string | undefined)
            if (special) setValue(`lines.${index}.unitPrice`, special.unitPrice)
          }
        }}
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[960px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <th className="px-2 py-2">Product</th>
              <th className="px-2 py-2">Description</th>
              <th className="w-24 px-2 py-2 text-right">Qty</th>
              <th className="w-24 px-2 py-2">Unit</th>
              <th className="w-28 px-2 py-2 text-right">Unit price</th>
              <th className="w-20 px-2 py-2 text-right">Disc. %</th>
              <th className="w-36 px-2 py-2">Tax</th>
              {showRequestedDate && <th className="w-36 px-2 py-2">Needed by</th>}
              {showTradeFields && <th className="w-28 px-2 py-2">HS code</th>}
              <th className="w-28 px-2 py-2 text-right">Line total</th>
              <th className="w-10 px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {fields.map((field, index) => {
              const line = lines?.[index]
              const amounts = lineAmounts(line ?? EMPTY_LINE)
              const taxValue = line?.taxRatePercent === undefined || line?.taxRatePercent === null ? NONE : String(Number(line.taxRatePercent))
              const options = taxValue !== NONE && !taxOptions.some((o) => o.value === taxValue) ? [...taxOptions, { value: taxValue, label: `${taxValue}%` }] : taxOptions
              return (
                <tr key={field.id} className="border-b border-border align-top last:border-0">
                  <td className="px-2 py-2">
                    <Select value={line?.productId || NONE} onValueChange={(v) => v && v !== NONE && pickProduct(index, v)}>
                      <SelectTrigger className="h-8 w-44">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>Free text</SelectItem>
                        {productsData?.products.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.sku} · {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      aria-label="Description"
                      className="h-8 min-w-48"
                      value={line?.description ?? ""}
                      onChange={(e) => setValue(`lines.${index}.description`, e.target.value, { shouldValidate: true })}
                    />
                  </td>
                  <td className="px-2 py-2">{numberInput(index, "qty", "any", "Quantity")}</td>
                  <td className="px-2 py-2">
                    <Select value={line?.uom || "EA"} onValueChange={(v) => v && setValue(`lines.${index}.uom`, v)}>
                      <SelectTrigger className="h-8 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[...new Set([...(line?.uom ? [line.uom] : []), ...UNITS_OF_MEASURE])].map((u) => (
                          <SelectItem key={u} value={u}>
                            {u}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-2 py-2">{numberInput(index, "unitPrice", "0.0001", "Unit price")}</td>
                  <td className="px-2 py-2">{numberInput(index, "discountPercent", "0.01", "Discount percent")}</td>
                  <td className="px-2 py-2">
                    <Select
                      value={taxValue}
                      onValueChange={(v) => setValue(`lines.${index}.taxRatePercent`, v && v !== NONE ? Number(v) : undefined)}
                    >
                      <SelectTrigger className="h-8 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>No tax</SelectItem>
                        {options.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  {showRequestedDate && (
                    <td className="px-2 py-2">
                      <Input
                        aria-label="Needed by"
                        type="date"
                        className="h-8"
                        value={line?.requestedDate ?? ""}
                        onChange={(e) => setValue(`lines.${index}.requestedDate`, e.target.value)}
                      />
                    </td>
                  )}
                  {showTradeFields && (
                    <td className="px-2 py-2">
                      <Input
                        aria-label="HS code"
                        className="h-8"
                        value={line?.hsCode ?? ""}
                        onChange={(e) => setValue(`lines.${index}.hsCode`, e.target.value)}
                      />
                    </td>
                  )}
                  <td className="px-2 py-2 text-right tabular-nums text-ink">{amounts.total.toFixed(2)}</td>
                  <td className="px-2 py-2">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      aria-label="Remove line"
                      disabled={fields.length === 1}
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <Button type="button" variant="outline" size="sm" onClick={() => append({ ...EMPTY_LINE })}>
          <Plus className="size-4" /> Add line
        </Button>
        <TotalsSummary totals={totals} currency={currency} showWithholding={withholdingPercent !== undefined} />
      </div>
    </div>
  )
}

export function TotalsSummary({
  totals,
  currency,
  showWithholding,
  locale,
}: {
  totals: ReturnType<typeof documentTotals>
  currency: string
  showWithholding?: boolean
  locale?: string | null
}) {
  const row = (label: string, value: number, strong = false) => (
    <div className={`flex justify-between gap-8 ${strong ? "border-t border-border pt-1.5 font-semibold text-ink" : "text-ink-muted"}`}>
      <span>{label}</span>
      <span className="tabular-nums">{formatMoney(value, currency, locale)}</span>
    </div>
  )
  return (
    <div className="w-full max-w-xs space-y-1 text-sm">
      {row("Subtotal", totals.subtotal)}
      {totals.discount > 0 && row("Discount", -totals.discount)}
      {totals.taxBreakdown.map((t) => (
        <div key={t.ratePercent} className="flex justify-between gap-8 text-ink-muted">
          <span>
            Tax {t.ratePercent}% on {formatMoney(t.taxable, currency, locale)}
          </span>
          <span className="tabular-nums">{formatMoney(t.tax, currency, locale)}</span>
        </div>
      ))}
      {totals.shipping > 0 && row("Shipping & freight", totals.shipping)}
      {row("Total", totals.total, true)}
      {showWithholding && totals.withholding > 0 && (
        <>
          {row("Withholding tax", -totals.withholding)}
          {row("Net payable", totals.payable, true)}
        </>
      )}
    </div>
  )
}
