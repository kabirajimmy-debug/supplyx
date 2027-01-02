import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { stockValuation } from "@/lib/costing"

const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Stock on hand valued at moving-average cost. ?format=csv downloads it. */
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const warehouseId = request.nextUrl.searchParams.get("warehouseId") || undefined
  const result = await stockValuation(orgId, warehouseId)
  if (request.nextUrl.searchParams.get("format") !== "csv") return NextResponse.json(result)

  const lines = [
    ["SKU", "Product", "Category", "Unit", "Qty on hand", `Unit cost (${result.currency})`, "Cost basis", `Value (${result.currency})`].join(","),
    ...result.rows.map((r) => [r.sku, r.name, r.category, r.uom, r.qty, r.unitCost ?? "", r.costSource === "AVERAGE" ? "Moving average" : r.costSource === "STANDARD" ? "Standard cost" : "No cost", r.value].map(csvCell).join(",")),
    ["", "Total", "", "", "", "", "", result.totalValue].map(csvCell).join(","),
  ]
  return new NextResponse(lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="stock-valuation-${new Date().toISOString().slice(0, 10)}.csv"` },
  })
})
