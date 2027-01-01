import { tenantDb } from "@/lib/tenant-db"
import { countryCentroid } from "@/lib/country-centroids"
import { documentTotals } from "@/lib/commerce"

/**
 * The organization's supply network for mapping: suppliers by tier (direct
 * suppliers and the sub-suppliers behind them), their physical sites,
 * warehouses, customers, trade lanes computed from real shipments, risk
 * flags, and a data-coverage score showing what is still missing.
 * Everything here is derived from the organization's own records.
 */

export { SITE_TYPES, LINK_CRITICALITY } from "@/lib/validations/network"

const COMMITTED_PO_STATUSES = ["APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"] as const
const HIGH_RISK_SCORE = 70
const COUNTRY_CONCENTRATION_PERCENT = 50
const DELAYED_LANE_PERCENT = 30
const CERT_EXPIRY_DAYS = 60

export interface NetworkNode {
  id: string
  kind: "supplier" | "site" | "warehouse" | "customer"
  name: string
  lat: number
  lng: number
  approximate: boolean
  country: string | null
  tier?: number
  supplierId?: string
  siteType?: string
  riskScore?: number
  href: string
}

export interface NetworkEdge {
  from: string
  to: string
  kind: "sub-tier" | "site"
  label?: string | null
  criticality?: string
}

export interface TradeLane {
  key: string
  origin: string
  destination: string
  modes: string[]
  shipments: number
  delayed: number
  delayedPercent: number
  avgPlannedTransitDays: number | null
  from: { lat: number; lng: number } | null
  to: { lat: number; lng: number } | null
}

export interface NetworkRisk {
  kind: "single_source" | "country_concentration" | "high_risk_supplier" | "critical_sub_tier" | "delayed_lane" | "certificate_expiry"
  severity: "high" | "medium"
  title: string
  detail: string
  href?: string
}

function point(lat: number | null | undefined, lng: number | null | undefined, country: string | null | undefined) {
  if (lat != null && lng != null) return { lat, lng, approximate: false }
  const c = countryCentroid(country)
  return c ? { lat: c.lat, lng: c.lng, approximate: true } : null
}

export async function buildSupplyNetwork(orgId: string) {
  const db = tenantDb(orgId)
  const since = new Date(Date.now() - 365 * 86_400_000)
  const now = new Date()
  const certLimit = new Date(Date.now() + CERT_EXPIRY_DAYS * 86_400_000)

  const [suppliers, sites, links, warehouses, customers, shipments, products, sources, pos] = await Promise.all([
    db.supplier.findMany({
      where: { status: { not: "REJECTED" } },
      select: {
        id: true,
        name: true,
        country: true,
        address: true,
        latitude: true,
        longitude: true,
        riskScore: true,
        status: true,
        certifications: { where: { expiryDate: { lte: certLimit } }, select: { name: true, expiryDate: true } },
        _count: { select: { purchaseOrders: true, products: true, productSources: true, sites: true } },
      },
    }),
    db.supplierSite.findMany({ select: { id: true, supplierId: true, name: true, type: true, country: true, city: true, latitude: true, longitude: true } }),
    db.supplierLink.findMany({
      select: { id: true, supplierId: true, subSupplierId: true, material: true, criticality: true },
    }),
    db.warehouse.findMany({ select: { id: true, name: true, country: true, latitude: true, longitude: true } }),
    db.customer.findMany({ where: { status: { not: "INACTIVE" } }, select: { id: true, name: true, country: true, latitude: true, longitude: true } }),
    db.shipment.findMany({
      where: { createdAt: { gte: since } },
      select: {
        id: true,
        mode: true,
        status: true,
        originPort: true,
        destPort: true,
        originCountry: true,
        destCountry: true,
        originLat: true,
        originLng: true,
        destLat: true,
        destLng: true,
        etd: true,
        eta: true,
      },
    }),
    db.product.findMany({ where: { status: "ACTIVE" }, select: { id: true, sku: true, name: true, supplierId: true } }),
    db.productSource.findMany({ select: { productId: true, supplierId: true } }),
    db.purchaseOrder.findMany({
      where: { status: { in: [...COMMITTED_PO_STATUSES] }, createdAt: { gte: since } },
      select: {
        supplierId: true,
        exchangeRate: true,
        shippingCost: true,
        lines: { select: { qty: true, unitPrice: true, discountPercent: true, taxRatePercent: true } },
      },
    }),
  ])

  // ---- Tiers: direct suppliers are tier 1; their sub-suppliers tier 2, and so on.
  const subSupplierIds = new Set(links.map((l) => l.subSupplierId))
  const tier = new Map<string, number>()
  const queue: string[] = []
  for (const s of suppliers) {
    const direct = s._count.purchaseOrders > 0 || s._count.products > 0 || s._count.productSources > 0 || !subSupplierIds.has(s.id)
    if (direct) {
      tier.set(s.id, 1)
      queue.push(s.id)
    }
  }
  while (queue.length) {
    const id = queue.shift()!
    const t = tier.get(id)!
    for (const l of links.filter((x) => x.supplierId === id)) {
      if (!tier.has(l.subSupplierId)) {
        tier.set(l.subSupplierId, t + 1)
        queue.push(l.subSupplierId)
      }
    }
  }

  // ---- Nodes
  const nodes: NetworkNode[] = []
  for (const s of suppliers) {
    const p = point(s.latitude, s.longitude, s.country)
    if (!p) continue
    nodes.push({
      id: `supplier:${s.id}`,
      kind: "supplier",
      name: s.name,
      ...p,
      country: s.country,
      tier: tier.get(s.id) ?? 2,
      riskScore: s.riskScore,
      href: `/dashboard/suppliers/${s.id}`,
    })
  }
  const edges: NetworkEdge[] = []
  for (const site of sites) {
    const p = point(site.latitude, site.longitude, site.country)
    if (!p) continue
    nodes.push({
      id: `site:${site.id}`,
      kind: "site",
      name: site.name,
      ...p,
      country: site.country,
      supplierId: site.supplierId,
      siteType: site.type,
      tier: tier.get(site.supplierId),
      href: `/dashboard/suppliers/${site.supplierId}`,
    })
    edges.push({ from: `supplier:${site.supplierId}`, to: `site:${site.id}`, kind: "site" })
  }
  for (const w of warehouses) {
    const p = point(w.latitude, w.longitude, w.country)
    if (p) nodes.push({ id: `warehouse:${w.id}`, kind: "warehouse", name: w.name, ...p, country: w.country, href: `/dashboard/warehouses/${w.id}` })
  }
  for (const c of customers) {
    const p = point(c.latitude, c.longitude, c.country)
    if (p) nodes.push({ id: `customer:${c.id}`, kind: "customer", name: c.name, ...p, country: c.country, href: `/dashboard/sales/customers/${c.id}` })
  }
  for (const l of links) {
    edges.push({ from: `supplier:${l.subSupplierId}`, to: `supplier:${l.supplierId}`, kind: "sub-tier", label: l.material, criticality: l.criticality })
  }

  // ---- Trade lanes from shipments
  const laneMap = new Map<string, { origin: string; destination: string; modes: Set<string>; shipments: number; delayed: number; transit: number[]; from: { lat: number; lng: number }[]; to: { lat: number; lng: number }[] }>()
  for (const sh of shipments) {
    const origin = sh.originCountry || sh.originPort
    const destination = sh.destCountry || sh.destPort
    const key = `${origin} → ${destination}`
    const lane = laneMap.get(key) ?? { origin, destination, modes: new Set<string>(), shipments: 0, delayed: 0, transit: [], from: [], to: [] }
    lane.modes.add(sh.mode)
    lane.shipments++
    if (sh.eta && sh.eta < now && sh.status !== "DELIVERED") lane.delayed++
    if (sh.etd && sh.eta) lane.transit.push((sh.eta.getTime() - sh.etd.getTime()) / 86_400_000)
    const f = point(sh.originLat, sh.originLng, sh.originCountry)
    const t = point(sh.destLat, sh.destLng, sh.destCountry)
    if (f) lane.from.push(f)
    if (t) lane.to.push(t)
    laneMap.set(key, lane)
  }
  const avgPoint = (pts: { lat: number; lng: number }[]) =>
    pts.length ? { lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length } : null
  const lanes: TradeLane[] = [...laneMap.entries()]
    .map(([key, l]) => ({
      key,
      origin: l.origin,
      destination: l.destination,
      modes: [...l.modes],
      shipments: l.shipments,
      delayed: l.delayed,
      delayedPercent: Math.round((l.delayed / l.shipments) * 100),
      avgPlannedTransitDays: l.transit.length ? Math.round((l.transit.reduce((s, d) => s + d, 0) / l.transit.length) * 10) / 10 : null,
      from: avgPoint(l.from),
      to: avgPoint(l.to),
    }))
    .sort((a, b) => b.shipments - a.shipments)

  // ---- Risks
  const risks: NetworkRisk[] = []
  const supplierName = new Map(suppliers.map((s) => [s.id, s.name]))
  const supplierCountry = new Map(suppliers.map((s) => [s.id, s.country]))

  const sourcesByProduct = new Map<string, Set<string>>()
  for (const s of sources) sourcesByProduct.set(s.productId, (sourcesByProduct.get(s.productId) ?? new Set()).add(s.supplierId))
  for (const p of products) {
    const set = new Set(sourcesByProduct.get(p.id) ?? [])
    if (p.supplierId) set.add(p.supplierId)
    if (set.size === 1) {
      const only = [...set][0]
      risks.push({
        kind: "single_source",
        severity: "medium",
        title: `Single source: ${p.name}`,
        detail: `${p.sku} comes only from ${supplierName.get(only) ?? "one supplier"}. Add an alternative source.`,
        href: `/dashboard/products/${p.id}`,
      })
    }
  }

  const spendByCountry = new Map<string, number>()
  let totalSpend = 0
  for (const po of pos) {
    const amount = documentTotals(po.lines, { shipping: po.shippingCost }).net * Number(po.exchangeRate ?? 1)
    const country = supplierCountry.get(po.supplierId) ?? "Unknown"
    spendByCountry.set(country, (spendByCountry.get(country) ?? 0) + amount)
    totalSpend += amount
  }
  const spendShare = [...spendByCountry.entries()]
    .map(([country, amount]) => ({ country, amount, percent: totalSpend > 0 ? Math.round((amount / totalSpend) * 1000) / 10 : 0 }))
    .sort((a, b) => b.amount - a.amount)
  const top = spendShare[0]
  if (top && spendShare.length > 0 && top.percent >= COUNTRY_CONCENTRATION_PERCENT && totalSpend > 0) {
    risks.push({
      kind: "country_concentration",
      severity: top.percent >= 75 ? "high" : "medium",
      title: `${top.percent}% of spend in ${top.country}`,
      detail: "A disruption there (port closure, sanctions, conflict, currency) would affect most of your supply. Consider sourcing from a second country.",
    })
  }

  for (const s of suppliers) {
    if (s.riskScore >= HIGH_RISK_SCORE) {
      risks.push({ kind: "high_risk_supplier", severity: "high", title: `High-risk supplier: ${s.name}`, detail: `Risk score ${s.riskScore}/100.`, href: `/dashboard/suppliers/${s.id}` })
    }
    for (const c of s.certifications) {
      if (!c.expiryDate) continue
      const expired = c.expiryDate < now
      risks.push({
        kind: "certificate_expiry",
        severity: expired ? "high" : "medium",
        title: `${c.name} ${expired ? "expired" : "expiring"}: ${s.name}`,
        detail: `${expired ? "Expired" : "Expires"} ${c.expiryDate.toISOString().slice(0, 10)}.`,
        href: `/dashboard/suppliers/${s.id}`,
      })
    }
  }

  for (const l of links.filter((x) => x.criticality === "HIGH")) {
    const alternatives = links.filter((x) => x.supplierId === l.supplierId && x.material && x.material === l.material && x.id !== l.id)
    if (alternatives.length === 0) {
      risks.push({
        kind: "critical_sub_tier",
        severity: "high",
        title: `Critical tier-${(tier.get(l.subSupplierId) ?? 2)} dependency`,
        detail: `${supplierName.get(l.supplierId)} relies only on ${supplierName.get(l.subSupplierId)}${l.material ? ` for ${l.material}` : ""}.`,
        href: `/dashboard/suppliers/${l.supplierId}`,
      })
    }
  }

  for (const lane of lanes) {
    if (lane.shipments >= 2 && lane.delayedPercent >= DELAYED_LANE_PERCENT) {
      risks.push({
        kind: "delayed_lane",
        severity: lane.delayedPercent >= 50 ? "high" : "medium",
        title: `Delays on ${lane.key}`,
        detail: `${lane.delayed} of ${lane.shipments} shipments past their ETA.`,
      })
    }
  }
  risks.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "high" ? -1 : 1))

  // ---- Data coverage: what the map still lacks
  const pct = (n: number, d: number) => (d === 0 ? null : Math.round((n / d) * 100))
  const coverage = [
    { key: "supplier_location", label: "Suppliers with an exact location", value: pct(suppliers.filter((s) => s.latitude != null).length, suppliers.length), fix: "Add street addresses to suppliers." },
    { key: "supplier_sites", label: "Direct suppliers with their sites mapped", value: pct(suppliers.filter((s) => tier.get(s.id) === 1 && s._count.sites > 0).length, suppliers.filter((s) => tier.get(s.id) === 1).length), fix: "Add factories and warehouses under each supplier." },
    { key: "sub_tier", label: "Direct suppliers with sub-suppliers mapped", value: pct(new Set(links.map((l) => l.supplierId)).size, suppliers.filter((s) => tier.get(s.id) === 1).length), fix: "Record who supplies your suppliers (tier 2)." },
    { key: "product_sources", label: "Active products with a known source", value: pct(products.filter((p) => p.supplierId || sourcesByProduct.has(p.id)).length, products.length), fix: "Link each product to the suppliers and sites it comes from." },
    { key: "shipment_coordinates", label: "Shipments with door-to-door coordinates", value: pct(shipments.filter((s) => s.originLat != null && s.destLat != null).length, shipments.length), fix: "Capture origin and destination addresses on shipments." },
    { key: "warehouse_location", label: "Warehouses with coordinates", value: pct(warehouses.filter((w) => w.latitude != null).length, warehouses.length), fix: "Add coordinates to warehouses." },
  ]

  const tierCounts = [1, 2, 3, 4].map((t) => ({ tier: t, count: [...tier.values()].filter((v) => (t === 4 ? v >= 4 : v === t)).length }))

  return { nodes, edges, lanes, risks, coverage, tierCounts, spendByCountry: spendShare }
}
