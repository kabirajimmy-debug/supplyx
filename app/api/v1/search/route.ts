import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import type { SearchResult } from "@/hooks/use-search"

const PER_TYPE_LIMIT = 5

/**
 * One query per entity type, run in parallel, each capped and matched via
 * case-insensitive `contains` on that type's natural identifying field(s).
 * Every result links to a real existing detail page — nothing here is
 * fabricated, and a type with no meaningful searchable text field (e.g.
 * Requisition, which has no title/number of its own) is deliberately left
 * out rather than searched by an unrelated field.
 */
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? ""
  if (q.length < 2) return NextResponse.json({ results: [] })

  const db = tenantDb(orgId)
  const insensitive = { contains: q, mode: "insensitive" as const }

  const [suppliers, products, purchaseOrders, shipments, carriers, customsDeclarations, supplierInvoices, rfqs, warehouses] = await Promise.all([
    db.supplier.findMany({ where: { name: insensitive }, select: { id: true, name: true, country: true }, take: PER_TYPE_LIMIT }),
    db.product.findMany({
      where: { OR: [{ name: insensitive }, { sku: insensitive }] },
      select: { id: true, name: true, sku: true },
      take: PER_TYPE_LIMIT,
    }),
    db.purchaseOrder.findMany({
      where: { poNumber: insensitive },
      select: { id: true, poNumber: true, supplier: { select: { name: true } } },
      take: PER_TYPE_LIMIT,
    }),
    db.shipment.findMany({
      where: { referenceNumber: insensitive },
      select: { id: true, referenceNumber: true, originPort: true, destPort: true },
      take: PER_TYPE_LIMIT,
    }),
    db.carrier.findMany({
      where: { OR: [{ name: insensitive }, { carrierCode: insensitive }] },
      select: { id: true, name: true, carrierType: true },
      take: PER_TYPE_LIMIT,
    }),
    db.customsDeclaration.findMany({
      where: { declarationNumber: insensitive, isCurrentVersion: true },
      select: { id: true, declarationNumber: true, declarationType: true },
      take: PER_TYPE_LIMIT,
    }),
    db.supplierInvoice.findMany({
      where: { invoiceNumber: insensitive },
      select: { id: true, invoiceNumber: true, poId: true, supplier: { select: { name: true } } },
      take: PER_TYPE_LIMIT,
    }),
    db.rFQ.findMany({ where: { title: insensitive }, select: { id: true, title: true, status: true }, take: PER_TYPE_LIMIT }),
    db.warehouse.findMany({
      where: { OR: [{ name: insensitive }, { warehouseCode: insensitive }] },
      select: { id: true, name: true, city: true, country: true },
      take: PER_TYPE_LIMIT,
    }),
  ])

  const results: SearchResult[] = [
    ...suppliers.map((s) => ({ type: "Supplier", id: s.id, label: s.name, sublabel: s.country, href: `/dashboard/suppliers/${s.id}` })),
    ...products.map((p) => ({ type: "Product", id: p.id, label: p.name, sublabel: p.sku, href: `/dashboard/products/${p.id}` })),
    ...purchaseOrders.map((po) => ({
      type: "Purchase Order",
      id: po.id,
      label: po.poNumber,
      sublabel: po.supplier.name,
      href: `/dashboard/procurement/purchase-orders/${po.id}`,
    })),
    ...shipments.map((s) => ({
      type: "Shipment",
      id: s.id,
      label: s.referenceNumber ?? s.id,
      sublabel: `${s.originPort} → ${s.destPort}`,
      href: `/dashboard/logistics/shipments/${s.id}`,
    })),
    ...carriers.map((c) => ({
      type: "Carrier",
      id: c.id,
      label: c.name,
      sublabel: c.carrierType?.replaceAll("_", " ") ?? "",
      href: `/dashboard/logistics/carriers/${c.id}`,
    })),
    ...customsDeclarations.map((d) => ({
      type: "Customs Declaration",
      id: d.id,
      label: d.declarationNumber,
      sublabel: d.declarationType,
      href: `/dashboard/logistics/customs/declarations/${d.id}`,
    })),
    ...supplierInvoices.map((inv) => ({
      type: "Invoice",
      id: inv.id,
      label: inv.invoiceNumber,
      sublabel: inv.supplier.name,
      href: inv.poId ? `/dashboard/procurement/purchase-orders/${inv.poId}` : "/dashboard/finance",
    })),
    ...rfqs.map((r) => ({ type: "RFQ", id: r.id, label: r.title, sublabel: r.status, href: `/dashboard/procurement/rfqs/${r.id}` })),
    ...warehouses.map((w) => ({
      type: "Warehouse",
      id: w.id,
      label: w.name,
      sublabel: [w.city, w.country].filter(Boolean).join(", "),
      href: `/dashboard/warehouses/${w.id}`,
    })),
  ]

  return NextResponse.json({ results })
})
