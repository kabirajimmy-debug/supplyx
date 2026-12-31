import type { ToolSet } from "ai"
import type { OrgWithPlan } from "@/lib/entitlements"
import { AGENTS_BY_KEY, isAgentKey, type AgentDefinition, type AgentKey } from "@/lib/ai/agent-registry"
import { buildAgentTools, type AgentToolContext } from "@/lib/ai/agent-tools"
import type { AgentReportContent, EvidenceStatus } from "@/lib/ai/agent-report"
import { placesProviders, resolvePlace } from "@/lib/places"
import { aiProvider, isAiConfigured } from "@/lib/ai/client"

/**
 * The built-in data engine: runs an assignment with NO language model.
 *
 * Each agent has a fixed playbook — the same tenant-scoped tools the LLM
 * path would call (your own SupplyX data, map listings from Google Maps /
 * OpenStreetMap, the official USITC tariff schedule), run in a set order —
 * and the report is assembled from what those tools returned by plain
 * rules. Nothing is generated: every sentence in the report is a count, a
 * figure or a record straight from a tool result, so it costs nothing per
 * run and cannot invent facts. It always runs first; see agentEngine() for
 * what happens after it.
 */

export type AgentEngine = "data" | "hybrid" | "ai"

/**
 * - "data": the data engine alone — no model, no key, no cost.
 * - "hybrid": the data engine gathers the facts, then the AI model researches
 *   the web and writes the analysis (lib/ai/agent-analyst.ts). The default
 *   when a Gemini key is configured; if the model is unavailable the
 *   data-only report is delivered instead.
 * - "ai": the full tool-calling LLM agent in agent-runtime.ts (most model
 *   calls). Only with AGENT_ENGINE=ai.
 * AGENT_ENGINE overrides the default; without any AI key it is always "data".
 */
export function agentEngine(): AgentEngine {
  const wanted = process.env.AGENT_ENGINE
  if (wanted === "data" || !isAiConfigured()) return "data"
  if (wanted === "ai" || wanted === "hybrid") return wanted
  return aiProvider() === "gemini" ? "hybrid" : "data"
}

type Row = Record<string, unknown>
type Finding = AgentReportContent["findings"][number]
type Recommendation = AgentReportContent["recommendations"][number]

const list = (v: unknown): Row[] => (Array.isArray(v) ? (v as Row[]) : [])
const str = (v: unknown, fallback = "Not recorded") => (v == null || v === "" ? fallback : String(v))
const num = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0) || 0)
const money = (currency: unknown, amount: unknown) => `${str(currency, "")} ${num(amount).toLocaleString("en-US", { maximumFractionDigits: 0 })}`.trim()
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

interface Section {
  agent: AgentDefinition
  headline: string
  period?: string
  findings: Finding[]
  matrix?: { columns: string[]; rows: string[][] }
  risks: string[]
  recommendations: Recommendation[]
  sources: { title: string; url?: string }[]
  nextSteps: string[]
  actionsTaken: string[]
}

interface PlaybookContext {
  title: string
  objective: string
  org: OrgWithPlan
  /** Runs one of this agent's tools with the given input; null when the agent doesn't have it (plan entitlement) or it failed. */
  run: (name: string, input?: Row) => Promise<Row | null>
}

function emptySection(agent: AgentDefinition): Section {
  return { agent, headline: "", findings: [], risks: [], recommendations: [], sources: [], nextSteps: [], actionsTaken: [] }
}

function finding(title: string, detail: string, evidence: string, evidenceStatus: EvidenceStatus = "internal_data"): Finding {
  return { title, detail, evidence, evidenceStatus }
}

/** "last 6 months" / "past 2 years" in the objective → months; otherwise the playbook's default. */
function monthsFrom(objective: string, fallback: number) {
  const m = objective.match(/\b(?:last|past|previous)\s+(\d{1,2})\s+(month|year)s?\b/i)
  if (!m) return /\bthis quarter\b|\bquarter\b/i.test(objective) ? 3 : fallback
  return Math.min(36, Number(m[1]) * (m[2].toLowerCase() === "year" ? 12 : 1))
}

// ---------------------------------------------------------------------------
// Understanding a sourcing request without an LLM
// ---------------------------------------------------------------------------

const QUERY_STOP_WORDS = new Set(
  "a an the of for to and or with me us our we i please find search identify locate source look get list show give need want recommend compare evaluate best top good cheap cheapest affordable reliable new potential possible some any all five four three two one ten six seven eight nine several few many suppliers supplier manufacturers manufacturer vendors vendor companies company factories factory providers provider distributors distributor wholesalers wholesaler options option who that which can could their them from in near around within across".split(
    " "
  )
)
const NOT_PLACES = new Set(["bulk", "stock", "time", "order", "general", "particular", "total", "detail", "full", "advance", "house", "transit", "terms", "mind", "need", "case"])

const PLACE_STOP_WORDS = new Set("for and or with to that who which compare evaluate identify under at by our their we i is are on of in from near around within across".split(" "))

function placeCandidates(text: string) {
  const out: { phrase: string; match: string }[] = []
  // Lookahead capture so overlapping phrases are all seen ("in bulk from Nairobi" yields both "bulk" and "Nairobi").
  const re = /\b(in|from|near|around|within|across)\s+(?=((?:the\s+)?[\p{L}][\p{L}'.-]*(?:\s+[\p{L}][\p{L}'.-]*){0,3}))/giu
  for (const m of text.matchAll(re)) {
    // Try the longest phrase first, then shorter prefixes ("Ho Chi Minh City" before "Ho").
    const all = m[2].split(/\s+/)
    const stop = all.findIndex((w, i) => i > 0 && PLACE_STOP_WORDS.has(w.toLowerCase()))
    const words = stop === -1 ? all : all.slice(0, stop)
    for (let n = words.length; n >= 1; n--) {
      const phrase = words.slice(0, n).join(" ").replace(/^the\s+/i, "")
      if (phrase.length >= 3 && !NOT_PLACES.has(phrase.toLowerCase()) && !/^\d/.test(phrase)) out.push({ phrase, match: `${m[1]} ${words.slice(0, n).join(" ")}` })
    }
  }
  return out
}

export async function parseSourcingRequest(title: string, objective: string, orgCountry: string | null) {
  let place: { city: string | null; country: string } | null = null
  let remaining = objective
  for (const c of placeCandidates(objective).slice(0, 6)) {
    const hit = await resolvePlace(c.phrase)
    if (hit) {
      place = hit
      // The product is what was asked for before the location; fall back to the rest when the request starts with the place.
      const at = objective.indexOf(c.match)
      const before = at > 0 ? objective.slice(0, at) : ""
      remaining = /[\p{L}]{3}/u.test(before) ? before : objective.replace(c.match, " ")
      break
    }
  }
  const keywords = (text: string) =>
    text
      .split(/[.;,:\n]|\b(?:and then|then|compare|evaluate|identify)\b/i)[0]
      .toLowerCase()
      .split(/[^\p{L}\p{N}-]+/u)
      .filter((w) => w.length > 1 && !QUERY_STOP_WORDS.has(w))
      .slice(0, 5)
      .join(" ")
  const query = keywords(remaining) || keywords(title)
  return { query, city: place?.city ?? null, country: place?.country ?? orgCountry, countryFromObjective: !!place }
}

// ---------------------------------------------------------------------------
// Playbooks — one per agent
// ---------------------------------------------------------------------------

type Playbook = (agent: AgentDefinition, ctx: PlaybookContext) => Promise<Section>

const discovery: Playbook = async (agent, ctx) => {
  const s = emptySection(agent)
  const { query, city, country, countryFromObjective } = await parseSourcingRequest(ctx.title, ctx.objective, ctx.org.country ?? null)
  const where = [city, country].filter(Boolean).join(", ")

  if (!query || !country) {
    s.headline = "The sourcing request didn't name a product and a country, so no map search was run."
    s.risks.push(!query ? "No product or industry keyword could be read from the objective." : "No country or city could be read from the objective, and your organization has no country on record.")
    s.nextSteps.push('Re-assign with the product and location stated plainly, e.g. "steel pipe manufacturers in Nairobi, Kenya".')
    return s
  }

  const [found, own] = await Promise.all([ctx.run("searchBusinessDirectory", { query, country, ...(city ? { city } : {}), limit: 12 }), ctx.run("searchMySuppliers", { query, limit: 10 })])
  const places = list(found?.places)
  const provider = found?.provider === "google" ? "Google Maps" : "OpenStreetMap"
  const mine = list(own?.suppliers)

  if (!found || found.error) {
    s.risks.push(`The map search could not be completed: ${str(found?.error, placesProviders().active ? "the mapping service did not respond" : "no mapping provider is configured (GOOGLE_MAPS_API_KEY or NEXT_PUBLIC_GEOAPIFY_API_KEY)")}.`)
  }

  let saved = 0
  for (const p of places.slice(0, 10)) {
    const matched = p.keywordMatch === true
    const r = await ctx.run("recordDiscoveredSupplier", {
      name: p.name,
      supplierType: p.supplierType,
      country: p.country,
      ...(p.city ? { city: p.city } : {}),
      ...(p.address ? { address: p.address } : {}),
      ...(typeof p.website === "string" && /^https?:\/\//.test(p.website) ? { website: p.website } : {}),
      ...(typeof p.email === "string" && /^\S+@\S+\.\S+$/.test(p.email) ? { email: p.email } : {}),
      ...(p.phone ? { phone: p.phone } : {}),
      productCategories: matched ? [query, ...list(p.categories).map(String)] : (p.categories as string[]),
      capabilities: `${provider} listing found by searching "${query}" in ${where}.${matched ? "" : " The listing itself does not mention the search term."}`,
      certifications: [],
      latitude: p.latitude,
      longitude: p.longitude,
      sourceUrls: [p.sourceUrl],
      missingInformation: ["Product range, prices, MOQ, lead time and certifications — a map listing doesn't state these", ...(matched ? [] : [`Whether this company actually supplies "${query}"`])],
    })
    if (r?.id) saved++
  }

  const matched = places.filter((p) => p.keywordMatch === true)
  const withContact = places.filter((p) => p.website || p.phone || p.email)
  s.headline = places.length
    ? `Searched ${provider} for "${query}" in ${where}: ${plural(places.length, "listing")} found, ${saved} saved to the Global Sourcing Map (${matched.length} mention the keyword, ${withContact.length} publish contact details).`
    : `Searched ${provider} for "${query}" in ${where} and found no matching listings.`
  if (!countryFromObjective) s.risks.push(`No location was named in the objective, so the search used your organization's country (${country}).`)

  if (places.length) {
    s.findings.push(
      finding(
        `${plural(places.length, "candidate supplier")} located in ${where}`,
        places
          .slice(0, 10)
          .map((p) => `${str(p.name)} (${str(p.city, where)})`)
          .join("; "),
        `${provider} business listings — each record on the Global Sourcing Map links to its listing`,
        "cited_source"
      )
    )
    s.matrix = {
      columns: ["Supplier", "Type", "City", "Website", "Phone", `Mentions "${query}"`],
      rows: places.slice(0, 10).map((p) => [str(p.name), str(p.supplierType, "Unknown").toLowerCase().replace(/_/g, " "), str(p.city, "Not found"), str(p.website, "Not found"), str(p.phone, "Not found"), p.keywordMatch ? "Yes" : "No"]),
    }
    for (const p of places.slice(0, 10)) s.sources.push({ title: `${provider}: ${str(p.name)}`, url: str(p.sourceUrl, "") || undefined })
    if (matched.length < places.length) {
      s.risks.push(`${places.length - matched.length} of the listings don't mention "${query}" in their name or tags — they are businesses in the area, not confirmed suppliers of it.`)
    }
    s.risks.push("Map listings state location and contact details only. Prices, MOQ, lead times, capacity and certifications are unknown until you contact each supplier.")
    const shortlist = [...matched, ...places.filter((p) => !matched.includes(p))].filter((p) => p.website || p.phone || p.email).slice(0, 3)
    if (shortlist.length) {
      s.recommendations.push({
        recommendation: `Contact ${shortlist.map((p) => str(p.name)).join(", ")} first`,
        rationale: "These are the listings that best match the keyword and publish a website, phone or email, so they can be qualified fastest.",
        priority: "high",
      })
    }
    s.recommendations.push({ recommendation: "Mark each supplier Verified or Ruled out on the Global Sourcing Map once you have checked it", rationale: "Every record is saved as Unverified — only a person can confirm it.", priority: "medium" })
    s.actionsTaken.push(`Saved ${plural(saved, "supplier")} to the Global Sourcing Map as Unverified records`)
    s.nextSteps.push("Open the Global Sourcing Map to review the new records and add the good ones to your suppliers.")
  } else {
    s.nextSteps.push(placesProviders().google ? "Try a broader keyword or a specific city." : "Try a broader keyword or a specific city — or add GOOGLE_MAPS_API_KEY, which matches product keywords far better than OpenStreetMap.")
  }

  if (mine.length) {
    s.findings.push(
      finding(
        `You already work with ${plural(mine.length, "supplier")} matching "${query}"`,
        mine.map((m) => `${str(m.name)} (${str(m.country)}; quality ${num(m.qualityScore)}, delivery ${num(m.deliveryScore)})`).join("; "),
        "Your supplier records"
      )
    )
  } else if (own) {
    s.findings.push(finding(`No existing supplier matches "${query}"`, "None of your current supplier names or supplied products match this keyword, so any supplier found here would be new to you.", "Your supplier records"))
  }
  s.sources.push({ title: "Your SupplyX supplier records" })
  return s
}

const procurement: Playbook = async (agent, ctx) => {
  const s = emptySection(agent)
  const months = monthsFrom(ctx.objective, 6)
  const [delayed, prices, spend, weak] = await Promise.all([
    ctx.run("getDelayedPOs", { minAgeDays: 14, limit: 15 }),
    ctx.run("detectPriceAnomalies", { monthsBack: months, thresholdPercent: 15 }),
    ctx.run("getYtdSpendByCategory", {}),
    ctx.run("getUnderperformingSuppliers", { maxScore: 60, limit: 10 }),
  ])
  const pos = list(delayed?.purchaseOrders)
  const anomalies = list(prices?.anomalies)
  const categories = list(spend?.categories)
  const suppliers = list(weak?.suppliers)
  s.period = `Purchase orders from the last ${months} months; spend year to date`
  s.headline = `${plural(pos.length, "purchase order")} open for more than 14 days, ${plural(anomalies.length, "PO line")} priced over 15% above the product's median, ${plural(suppliers.length, "underperforming supplier")}.`

  if (pos.length) {
    s.findings.push(finding(`${plural(pos.length, "purchase order")} still open after 14+ days`, pos.slice(0, 8).map((p) => `${str(p.poNumber)} — ${str(p.supplier)}, ${str(p.status)}, ${num(p.ageDays)} days old`).join("; "), "Purchase orders"))
    s.recommendations.push({ recommendation: `Chase the oldest open orders, starting with ${str(pos[0].poNumber)} (${str(pos[0].supplier)})`, rationale: `It has been open for ${num(pos[0].ageDays)} days.`, priority: num(pos[0].ageDays) > 45 ? "high" : "medium" })
  } else if (delayed) s.findings.push(finding("No purchase orders are overdue", "Every open purchase order is less than 14 days old.", "Purchase orders"))

  if (anomalies.length) {
    s.findings.push(
      finding(
        `${plural(anomalies.length, "PO line")} priced well above the usual price`,
        anomalies.slice(0, 6).map((a) => `${str(a.product)} on ${str(a.poNumber)} from ${str(a.supplier)}: ${money(a.currency, a.unitPrice)} vs median ${money(a.currency, a.median)} (+${num(a.overMedianPercent)}%)`).join("; "),
        `PO lines since ${str(prices?.periodStart)}, compared with each product's median unit price in the same currency`
      )
    )
    s.matrix = {
      columns: ["Product", "PO", "Supplier", "Unit price", "Median", "Over median"],
      rows: anomalies.slice(0, 10).map((a) => [str(a.product), str(a.poNumber), str(a.supplier), money(a.currency, a.unitPrice), money(a.currency, a.median), `+${num(a.overMedianPercent)}%`]),
    }
    s.recommendations.push({ recommendation: `Renegotiate or re-quote ${str(anomalies[0].product)} with ${str(anomalies[0].supplier)}`, rationale: `You paid ${num(anomalies[0].overMedianPercent)}% above your own median price for it.`, priority: "high" })
  } else if (prices) {
    s.findings.push(finding("No unusual unit prices", `${plural(num(prices.productsCompared), "product")} bought more than once were compared; none was priced over 15% above its median.`, `PO lines since ${str(prices.periodStart)}`))
    if (num(prices.productsCompared) === 0) s.risks.push("No product has been purchased twice in the period, so prices could not be compared.")
  }

  if (categories.length) s.findings.push(finding("Year-to-date spend by category", categories.slice(0, 6).map((c) => `${str(c.category)}: ${num(c.amount).toLocaleString("en-US", { maximumFractionDigits: 0 })}`).join("; "), "Committed purchase orders this year (amounts in each PO's own currency, not converted)"))
  if (suppliers.length) {
    s.findings.push(finding(`${plural(suppliers.length, "active supplier")} scoring 60 or below`, suppliers.map((x) => `${str(x.name)} (quality ${num(x.qualityScore)}, delivery ${num(x.deliveryScore)})`).join("; "), "Supplier scorecards"))
    s.recommendations.push({ recommendation: `Review ${str(suppliers[0].name)} and line up an alternative`, rationale: `Quality ${num(suppliers[0].qualityScore)} and delivery ${num(suppliers[0].deliveryScore)} are the weakest in your active supplier base.`, priority: "medium" })
  }
  s.sources.push({ title: "Your SupplyX purchase orders, PO lines and supplier scorecards" })
  return s
}

const logistics: Playbook = async (agent, ctx) => {
  const s = emptySection(agent)
  const months = monthsFrom(ctx.objective, 3)
  const [risk, freight] = await Promise.all([ctx.run("getAtRiskShipments", { limit: 20 }), ctx.run("getFreightCostSummary", { monthsBack: months })])
  const shipments = list(risk?.shipments)
  const costs = list(freight?.costs)
  s.period = `Shipments not yet delivered as of today; freight costs from the last ${months} months`
  s.headline = `${plural(shipments.length, "shipment")} past ETA or held at customs; ${plural(num(freight?.shipmentCount), "shipment")} with recorded costs in the last ${months} months.`

  if (shipments.length) {
    const worst = [...shipments].sort((a, b) => num(b.daysPastEta) - num(a.daysPastEta))
    s.findings.push(finding(`${plural(shipments.length, "shipment")} at risk`, worst.slice(0, 8).map((x) => `${str(x.po, "No PO")} ${str(x.route)} — ${str(x.status)}${x.eta ? `, ETA ${str(x.eta)} (${num(x.daysPastEta)} days late)` : ""}`).join("; "), "Shipment records"))
    s.matrix = { columns: ["PO", "Route", "Status", "ETA", "Days past ETA"], rows: worst.slice(0, 10).map((x) => [str(x.po, "—"), str(x.route), str(x.status), str(x.eta, "Not set"), String(num(x.daysPastEta))]) }
    s.recommendations.push({ recommendation: `Contact the carrier for ${str(worst[0].po, "the latest shipment")} (${str(worst[0].route)})`, rationale: worst[0].status === "CUSTOMS" ? "It is held at customs." : `It is ${num(worst[0].daysPastEta)} days past its ETA.`, priority: "high" })
  } else if (risk) s.findings.push(finding("No shipments at risk", "No undelivered shipment is past its ETA or held at customs.", "Shipment records"))

  if (costs.length) {
    const byMode = new Map<string, number>()
    for (const c of costs) byMode.set(`${str(c.currency)} · ${str(c.mode)}`, (byMode.get(`${str(c.currency)} · ${str(c.mode)}`) ?? 0) + num(c.amount))
    s.findings.push(finding("Freight cost by transport mode", [...byMode.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`).join("; "), `Costs recorded on shipments since ${str(freight?.periodStart)} (per currency, not converted)`))
  } else if (freight) s.risks.push("No freight costs are recorded on shipments in the period, so cost analysis isn't possible.")
  s.risks.push("No live carrier tracking is connected — status comes from what is recorded in SupplyX.")
  s.sources.push({ title: "Your SupplyX shipments and recorded freight costs" })
  return s
}

const inventory: Playbook = async (agent, ctx) => {
  const s = emptySection(agent)
  const stock = await ctx.run("getUpcomingStockouts", { limit: 20 })
  const products = list(stock?.products)
  const out = products.filter((p) => num(p.onHand) <= 0)
  s.period = "Stock on hand as of today; demand from the last 6 months of issues"
  s.headline = `${plural(products.length, "active product")} at or below reorder point, of which ${out.length} ${out.length === 1 ? "is" : "are"} out of stock.`

  if (products.length) {
    const forecasts = await Promise.all(products.slice(0, 4).map((p) => ctx.run("forecastDemand", { productNameOrSku: str(p.sku), monthsOfHistory: 6 })))
    s.findings.push(finding(`${plural(products.length, "product")} need replenishment`, products.slice(0, 10).map((p) => `${str(p.name)} (${str(p.sku)}): ${num(p.onHand)} on hand, reorder point ${str(p.reorderPoint, "not set")}`).join("; "), "Inventory transactions and product reorder points"))
    s.matrix = {
      columns: ["Product", "SKU", "On hand", "Reorder point", "Forecast next month"],
      rows: products.slice(0, 10).map((p, i) => {
        const f = forecasts[i]?.forecast as Row | undefined
        return [str(p.name), str(p.sku), String(num(p.onHand)), str(p.reorderPoint, "Not set"), f ? `${num(f.projectedNextMonthQty)} (${str(f.confidence)} confidence)` : "No issue history"]
      }),
    }
    forecasts.forEach((f, i) => {
      const fc = f?.forecast as Row | undefined
      if (fc) s.findings.push(finding(`Demand forecast: ${str(products[i].name)}`, `Projected ${num(fc.projectedNextMonthQty)} units next month, trend ${str(fc.trend)}, ${str(fc.confidence)} confidence.`, "Linear trend over recorded issue transactions", "estimated"))
    })
    s.recommendations.push({ recommendation: `Raise a requisition for ${(out.length ? out : products).slice(0, 3).map((p) => str(p.name)).join(", ")}`, rationale: out.length ? "These are already out of stock." : "These are at or below their reorder point.", priority: out.length ? "high" : "medium" })
  } else if (stock) s.findings.push(finding("Stock levels are healthy", "No active product is out of stock or at its reorder point.", "Inventory transactions"))
  s.risks.push("Forecasts are a simple trend over recorded history and do not account for seasonality.")
  s.sources.push({ title: "Your SupplyX inventory transactions and product master" })
  return s
}

const tradeCustoms: Playbook = async (agent, ctx) => {
  const s = emptySection(agent)
  const wantsCode = /\bhs\b|\bhts\b|tariff|classif|duty|code/i.test(ctx.objective)
  const product = ctx.objective.match(/(?:code|classification|tariff|duty)\s+(?:for|of|on)\s+([^.,;?\n]{3,60})/i)?.[1]?.trim()
  const [decl, codes, hts, rfqs, trades] = await Promise.all([
    ctx.run("getCustomsDeclarations", { limit: 30 }),
    ctx.run("getMyHsCodes", {}),
    wantsCode && product ? ctx.run("lookupHsCode", { query: product, limit: 8 }) : Promise.resolve(null),
    ctx.run("getOpenCommunityRfqs", { limit: 10 }),
    ctx.run("getMyTrades", { limit: 10 }),
  ])
  const declarations = list(decl?.declarations)
  const open = declarations.filter((d) => !/CLEARED|RELEASED|CLOSED|CANCELLED|COMPLETED/i.test(str(d.status)))
  const held = declarations.filter((d) => d.onHold === true)
  s.period = "Current customs declarations and trade activity as of today"
  s.headline = `${plural(declarations.length, "customs declaration")} on record, ${open.length} not yet cleared and ${held.length} on hold; ${plural(list(codes?.codes).length, "HS code")} in your library.`

  if (declarations.length) s.findings.push(finding(`${plural(open.length, "declaration")} still in progress`, (open.length ? open : declarations).slice(0, 8).map((d) => `${str(d.declarationNumber)} (${str(d.declarationType)}) — ${str(d.status)}${d.onHold ? ", ON HOLD" : ""}`).join("; "), "Customs declarations"))
  if (held.length) s.recommendations.push({ recommendation: `Resolve the hold on ${held.map((d) => str(d.declarationNumber)).slice(0, 3).join(", ")}`, rationale: "A declaration on hold blocks clearance of its goods.", priority: "high" })
  const results = list(hts?.results)
  if (results.length) {
    s.findings.push(finding(`Tariff classification candidates for "${product}"`, results.slice(0, 6).map((r) => `${str(r.code ?? r.htsno)} — ${str(r.description)}`).join("; "), "USITC Harmonized Tariff Schedule (hts.usitc.gov)", "cited_source"))
    s.sources.push({ title: "USITC Harmonized Tariff Schedule", url: "https://hts.usitc.gov" })
    s.risks.push("The first 6 digits are the international HS code; duty rates shown by USITC are US rates and are reference only for other countries.")
  } else if (wantsCode) s.risks.push(product ? `No tariff schedule entry was found for "${product}".` : 'To look up a tariff code, phrase the objective as "HS code for <product>".')
  if (list(rfqs?.rfqs).length) s.findings.push(finding(`${plural(list(rfqs?.rfqs).length, "open RFQ")} in the Trading Community`, list(rfqs?.rfqs).slice(0, 6).map((r) => `${str(r.title)} — ${str(r.buyerOrg)} (${str(r.country)})`).join("; "), "Trading Community RFQs published by other organizations"))
  if (list(trades?.trades).length) s.findings.push(finding(`${plural(list(trades?.trades).length, "trade room")} on record`, list(trades?.trades).slice(0, 6).map((t) => `${str(t.counterpart)} — ${str(t.status)} (${str(t.role)})`).join("; "), "Your Trade Rooms"))
  s.risks.push("This is not customs-broker advice; regulatory findings need confirmation.")
  s.sources.push({ title: "Your SupplyX customs declarations, HS code library and Trading Community activity" })
  return s
}

const risk: Playbook = async (agent, ctx) => {
  const s = emptySection(agent)
  const months = monthsFrom(ctx.objective, 12)
  const [register, concentration, weak] = await Promise.all([ctx.run("getRiskRegister", { minLevel: "MEDIUM", limit: 30 }), ctx.run("getSupplyConcentration", { monthsBack: months }), ctx.run("getUnderperformingSuppliers", { maxScore: 60, limit: 10 })])
  const items = list(register?.items)
  const critical = items.filter((i) => i.level === "CRITICAL" || i.level === "HIGH")
  s.period = `Risk register as of today; purchasing concentration over the last ${months} months`
  s.headline = `${plural(num(register?.total), "risk item")} at medium level or above, ${critical.length} of them high or critical.`

  if (items.length) {
    s.findings.push(finding(`${plural(critical.length, "high or critical risk")}`, (critical.length ? critical : items).slice(0, 8).map((i) => `[${str(i.level)}] ${str(i.subject)} — ${str(i.detail)}`).join("; "), "Live risk register computed from your records"))
    s.matrix = { columns: ["Subject", "Level", "Dimension", "Detail"], rows: items.slice(0, 12).map((i) => [str(i.subject), str(i.level), str(i.dimension), str(i.detail)]) }
    if (critical.length) s.recommendations.push({ recommendation: `Act on "${str(critical[0].subject)}" first`, rationale: `${str(critical[0].detail)} (${str(critical[0].level)}).`, priority: "high" })
  } else if (register) s.findings.push(finding("No medium-or-higher risks", "The live risk register has no item at medium level or above.", "Live risk register"))

  for (const c of list(concentration?.byCurrency)) {
    const top = list(c.bySupplier)[0]
    const topCountry = list(c.byCountry)[0]
    if (!top) continue
    s.findings.push(finding(`Purchasing concentration (${str(c.currency)})`, `Largest supplier ${str(top.name)} holds ${num(top.sharePercent)}% of PO value; largest country ${str(topCountry?.name)} holds ${num(topCountry?.sharePercent)}%.`, `${plural(num(concentration?.purchaseOrderCount), "purchase order")} since ${str(concentration?.periodStart)}`))
    if (num(top.sharePercent) >= 50) s.recommendations.push({ recommendation: `Qualify a second source to reduce dependence on ${str(top.name)}`, rationale: `${num(top.sharePercent)}% of your ${str(c.currency)} purchasing goes to this one supplier.`, priority: "high" })
    if (topCountry && num(topCountry.sharePercent) >= 70) s.recommendations.push({ recommendation: `Consider suppliers outside ${str(topCountry.name)}`, rationale: `${num(topCountry.sharePercent)}% of ${str(c.currency)} purchasing comes from one country.`, priority: "medium" })
  }
  if (list(weak?.suppliers).length) s.findings.push(finding(`${plural(list(weak?.suppliers).length, "underperforming supplier")}`, list(weak?.suppliers).map((x) => `${str(x.name)} (quality ${num(x.qualityScore)}, delivery ${num(x.deliveryScore)}, risk ${num(x.riskScore)})`).join("; "), "Supplier scorecards"))
  s.risks.push("External disruption news (geopolitical, weather, transport) is not covered — no news or weather feed is connected.")
  s.sources.push({ title: "Your SupplyX risk register, purchase orders and supplier scorecards" })
  return s
}

const maintenance: Playbook = async (agent, ctx) => {
  const s = emptySection(agent)
  const [overview, production, stock] = await Promise.all([ctx.run("getMaintenanceOverview", {}), ctx.run("getProductionStatus", { limit: 30 }), ctx.run("getUpcomingStockouts", { limit: 10 })])
  const urgent = list(overview?.urgentWorkOrders)
  const alerts = list(overview?.equipmentAlerts)
  const upcoming = list(overview?.upcomingMaintenance)
  const orders = list(production?.orders)
  const late = orders.filter((o) => o.isLate === true)
  s.period = "Open production and work orders as of today; preventive maintenance due in the next 14 days"
  s.headline = `${plural(orders.length, "open production order")} (${late.length} late), ${plural(urgent.length, "urgent work order")}, ${plural(alerts.length, "equipment alert")}, ${plural(upcoming.length, "preventive task")} due within 14 days.`

  if (late.length) {
    s.findings.push(finding(`${plural(late.length, "production order")} past planned completion`, late.slice(0, 8).map((o) => `${str(o.orderNumber)} — ${str((o.product as Row | null)?.name)}, ${str(o.status)}`).join("; "), "Production orders"))
    s.recommendations.push({ recommendation: `Re-plan ${str(late[0].orderNumber)} and confirm its material availability`, rationale: "It is past its planned completion date.", priority: "high" })
  } else if (production) s.findings.push(finding("No late production orders", `${plural(orders.length, "open production order")}, none past its planned completion date.`, "Production orders"))
  if (urgent.length) {
    s.findings.push(finding(`${plural(urgent.length, "urgent or overdue work order")}`, urgent.slice(0, 8).map((w) => `${str(w.workOrderNumber ?? w.title ?? w.id)} — ${str(w.priority)} priority, ${str(w.status)}`).join("; "), "Maintenance work orders"))
    s.recommendations.push({ recommendation: "Assign technicians to the urgent work orders", rationale: `${plural(urgent.length, "work order")} are high priority or past their scheduled completion.`, priority: "high" })
  }
  if (alerts.length) s.findings.push(finding(`${plural(alerts.length, "equipment alert")}`, alerts.slice(0, 8).map((a) => `${str(a.name ?? a.equipmentName ?? a.title)}${a.message || a.detail ? ` — ${str(a.message ?? a.detail)}` : ""}`).join("; "), "Equipment and inspection records"))
  if (upcoming.length) s.findings.push(finding(`${plural(upcoming.length, "preventive maintenance task")} due soon`, upcoming.slice(0, 8).map((p) => `${str((p.equipment as Row | null)?.name ?? p.name)} — due ${str(p.nextDueAt).slice(0, 10)}`).join("; "), "Maintenance plans"))
  if (list(stock?.products).length) s.findings.push(finding(`${plural(list(stock?.products).length, "material")} at or below reorder point`, list(stock?.products).slice(0, 8).map((p) => `${str(p.name)}: ${num(p.onHand)} on hand`).join("; "), "Inventory transactions"))
  s.risks.push("No machine telemetry is connected — this uses work orders and equipment records only.")
  s.sources.push({ title: "Your SupplyX production orders, work orders, equipment and maintenance plans" })
  return s
}

const sustainability: Playbook = async (agent, ctx) => {
  const s = emptySection(agent)
  const esg = await ctx.run("getEsgCoverage", { limit: 100 })
  const suppliers = list(esg?.suppliers)
  const withData = suppliers.filter((x) => x.hasData === true)
  const verified = withData.filter((x) => /THIRD|VERIFIED/i.test(str(x.verificationStatus, "")) && !/SELF/i.test(str(x.verificationStatus, "")))
  const missing = suppliers.filter((x) => x.hasData !== true)
  const pending = missing.filter((x) => x.questionnairePending === true)
  s.period = "ESG data on record for active suppliers as of today"
  s.headline = `${withData.length} of ${plural(suppliers.length, "active supplier")} have sustainability data on record (${verified.length} third-party verified); ${missing.length} have none.`

  if (suppliers.length) {
    s.findings.push(finding("ESG data coverage", `${withData.length} with data, ${missing.length} without, ${pending.length} questionnaire${pending.length === 1 ? "" : "s"} sent and awaiting a reply.`, "Supplier sustainability questionnaires and published platform profiles"))
    s.matrix = {
      columns: ["Supplier", "Country", "ESG data", "Verification", "Renewable energy", "Human-rights policy"],
      rows: suppliers.slice(0, 15).map((x) => [str(x.name), str(x.country), x.hasData ? "On record" : x.questionnairePending ? "Questionnaire pending" : "None", str(x.verificationStatus, "—"), x.renewableEnergyPercent == null ? "Not reported" : `${num(x.renewableEnergyPercent)}%`, x.hasHumanRightsPolicy == null ? "Not reported" : x.hasHumanRightsPolicy ? "Yes" : "No"]),
    }
    const toAsk = missing.filter((x) => x.questionnairePending !== true)
    if (toAsk.length) s.recommendations.push({ recommendation: `Send the sustainability questionnaire to ${toAsk.slice(0, 5).map((x) => str(x.name)).join(", ")}${toAsk.length > 5 ? ` and ${toAsk.length - 5} more` : ""}`, rationale: "These active suppliers have no ESG data and no questionnaire outstanding.", priority: "medium" })
    if (pending.length) s.nextSteps.push(`Follow up the ${plural(pending.length, "questionnaire")} already sent.`)
  } else if (esg) s.findings.push(finding("No active suppliers", "There are no active suppliers to assess.", "Supplier records"))
  s.risks.push("Only data suppliers actually submitted or published is reported; no emissions are calculated.")
  s.sources.push({ title: "Your SupplyX supplier sustainability records" })
  return s
}

const finance: Playbook = async (agent, ctx) => {
  const s = emptySection(agent)
  const months = monthsFrom(ctx.objective, 12)
  const [payables, freight, spend] = await Promise.all([ctx.run("getPayablesExposure", {}), ctx.run("getFreightCostSummary", { monthsBack: Math.min(months, 12) }), ctx.run("getSpendBySupplier", { monthsBack: months, limit: 15 })])
  const totals = list(payables?.byCurrency)
  const largest = list(payables?.largestOpen)
  const top = list(spend?.suppliers)
  const overdue = totals.filter((t) => num(t.overdueAmount) > 0)
  s.period = `Unpaid invoices as of today; spend over the last ${months} months`
  s.headline = totals.length ? `Open supplier invoices: ${totals.map((t) => `${money(t.currency, t.openAmount)} (${money(t.currency, t.overdueAmount)} overdue)`).join(", ")}.` : "No unpaid supplier invoices are on record."

  if (totals.length) s.findings.push(finding("Payables exposure", totals.map((t) => `${str(t.currency)}: ${money("", t.openAmount)} open across ${plural(num(t.invoiceCount), "invoice")}, ${money("", t.overdueAmount)} overdue`).join("; "), "Unpaid supplier invoices"))
  if (largest.length) s.findings.push(finding("Largest open invoices", largest.slice(0, 6).map((i) => `${str(i.invoiceNumber)} — ${str((i.supplier as Row | null)?.name)}, ${money(i.currency, i.amount)}${i.isOverdue ? " (OVERDUE)" : ""}`).join("; "), "Supplier invoices"))
  if (overdue.length) s.recommendations.push({ recommendation: "Schedule payment of the overdue invoices", rationale: `${overdue.map((t) => money(t.currency, t.overdueAmount)).join(", ")} is past due.`, priority: "high" })
  if (top.length) {
    s.findings.push(finding("Spend by supplier", top.slice(0, 6).map((x) => `${str(x.supplier)}: ${money(x.currency, x.value)} over ${plural(num(x.purchaseOrders), "PO")}`).join("; "), `Purchase orders since ${str(spend?.periodStart)}`))
    s.matrix = { columns: ["Supplier", "Currency", "PO value", "Purchase orders"], rows: top.slice(0, 12).map((x) => [str(x.supplier), str(x.currency), money("", x.value), String(num(x.purchaseOrders))]) }
  }
  const costs = list(freight?.costs)
  if (costs.length) {
    const byType = new Map<string, number>()
    for (const c of costs) byType.set(`${str(c.currency)} · ${str(c.type)}`, (byType.get(`${str(c.currency)} · ${str(c.type)}`) ?? 0) + num(c.amount))
    s.findings.push(finding("Shipment costs by type", [...byType.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`).join("; "), `Costs recorded on shipments since ${str(freight?.periodStart)}`))
  }
  s.risks.push("Amounts are totalled per currency — no FX conversion is applied.")
  s.sources.push({ title: "Your SupplyX supplier invoices, purchase orders and shipment costs" })
  return s
}

const PLAYBOOKS: Record<AgentKey, Playbook> = {
  supplier_discovery: discovery,
  procurement,
  logistics,
  inventory,
  trade_customs: tradeCustoms,
  risk,
  manufacturing_maintenance: maintenance,
  sustainable_sourcing: sustainability,
  finance,
  // Consolidation is handled in runDataInvestigation: the Reporting Agent's report is the other agents' sections combined.
  reporting: async (agent) => ({ ...emptySection(agent), headline: "Consolidated findings from the operational agents below." }),
}

const REPORTING_TEAM: AgentKey[] = ["risk", "procurement", "logistics", "inventory", "finance", "manufacturing_maintenance"]

const ROUTING: [AgentKey, RegExp][] = [
  ["supplier_discovery", /\b(find|source|sourcing|discover|locate|look(ing)? for|search)\b.*\b(supplier|manufacturer|vendor|factory|distributor|wholesaler|maker|producer)|\bnew suppliers?\b|\bwhere (can|to) (i |we )?buy\b/i],
  ["trade_customs", /\bhs code|\bhts\b|tariff|customs|declaration|import duty|export|clearance/i],
  ["inventory", /stock|inventory|reorder|replenish|stockout|warehouse level|demand forecast/i],
  ["logistics", /shipment|shipping|freight|carrier|eta\b|delivery delay|transport|truck|container|in transit/i],
  ["sustainable_sourcing", /esg|sustainab|carbon|emission|renewable|human rights|ethical/i],
  ["manufacturing_maintenance", /production|maintenance|work order|equipment|machine|downtime|breakdown/i],
  ["finance", /invoice|payable|overdue|owe\b|payment|cash|budget/i],
  ["risk", /risk|depend|concentration|single source|disruption|exposure/i],
  ["procurement", /purchase order|\bpos?\b|rfq|quotation|quote|price|spend|overpay|requisition|procure/i],
]

/** Rule-based stand-in for the LLM orchestrator: the first agent whose keywords the assignment mentions; the Reporting Agent otherwise. */
export function routeAssignment(title: string, objective: string): AgentKey {
  const text = `${title}. ${objective}`
  return ROUTING.find(([, re]) => re.test(text))?.[0] ?? "reporting"
}

export interface DataInvestigationInput {
  assignment: { title: string; objective: string; constraints: string | null; agentKey: string; collaboratorKeys: string[] }
  org: OrgWithPlan
  ctx: AgentToolContext
  disabled: Set<string>
  record: (agentKey: string, kind: "tool_call" | "text" | "error", toolName: string | null, input?: unknown, output?: unknown) => Promise<void>
}

export async function runDataInvestigation({ assignment, org, ctx, disabled, record }: DataInvestigationInput): Promise<{ leadKey: AgentKey; content: AgentReportContent }> {
  const wasAuto = assignment.agentKey === "auto"
  const leadKey = wasAuto ? routeAssignment(assignment.title, assignment.objective) : assignment.agentKey
  if (!isAgentKey(leadKey)) throw new Error(`Unknown agent "${leadKey}"`)
  const lead = AGENTS_BY_KEY[leadKey]
  if (disabled.has(lead.key)) throw new Error(`The ${lead.name} is deactivated for this organization.`)
  if (wasAuto) await record(lead.key, "text", null, undefined, { text: `Routed to the ${lead.name} based on the keywords in the assignment.` })

  const teamKeys = assignment.collaboratorKeys.length ? assignment.collaboratorKeys : lead.key === "reporting" ? REPORTING_TEAM : []
  const team = [lead, ...teamKeys.filter(isAgentKey).filter((k) => k !== lead.key && !disabled.has(k)).map((k) => AGENTS_BY_KEY[k])]

  const sections: Section[] = []
  for (const agent of team) {
    const { tools, withheldGroups } = buildAgentTools(agent, ctx)
    const run = async (name: string, input: Row = {}): Promise<Row | null> => {
      const t = (tools as ToolSet)[name] as unknown as { execute?: (input: unknown, options: unknown) => Promise<unknown>; inputSchema?: { parse?: (v: unknown) => unknown } } | undefined
      if (!t?.execute) return null
      try {
        const parsed = typeof t.inputSchema?.parse === "function" ? t.inputSchema.parse(input) : input
        const output = (await t.execute(parsed, { toolCallId: `data-${name}-${Date.now()}`, messages: [] })) as Row
        await record(agent.key, "tool_call", name, input, output)
        return output
      } catch (error) {
        await record(agent.key, "error", name, input, { message: error instanceof Error ? error.message.slice(0, 300) : String(error) })
        return null
      }
    }
    if (agent !== lead) await record(agent.key, "text", null, { delegatedBy: lead.key }, { text: `Consulted by the ${lead.name}.` })
    const section = await PLAYBOOKS[agent.key](agent, { title: assignment.title, objective: assignment.objective, org, run })
    if (withheldGroups.length) section.risks.push(`${agent.name}: some data is not included in your plan and was left out (${withheldGroups.join(", ")}).`)
    sections.push(section)
  }

  const multi = sections.length > 1
  const tag = (s: Section, text: string) => (multi && s.agent.key !== "reporting" ? `${s.agent.name.replace(/ Agent$/, "")}: ${text}` : text)
  const working = sections.filter((s) => s.agent.key !== "reporting" || !multi)
  const priority = { high: 0, medium: 1, low: 2 }
  const findings = working.flatMap((s) => s.findings.map((f) => ({ ...f, title: tag(s, f.title) })))
  const recommendations = working.flatMap((s) => s.recommendations.map((r) => ({ ...r, recommendation: tag(s, r.recommendation) }))).sort((a, b) => priority[a.priority] - priority[b.priority])
  const matrixOwner = working.find((s) => s.agent === lead && s.matrix) ?? working.find((s) => s.matrix)
  const seenSources = new Set<string>()

  const content: AgentReportContent = {
    executiveSummary: working.map((s) => tag(s, s.headline)).filter(Boolean).join(" ") || "The investigation returned no data.",
    objective: assignment.objective,
    investigationPeriod: working.map((s) => s.period).filter(Boolean).join(" · ") || `As of ${new Date().toISOString().slice(0, 10)}`,
    sources: working.flatMap((s) => s.sources).filter((src) => !seenSources.has(src.url ?? src.title) && !!seenSources.add(src.url ?? src.title)),
    findings,
    ...(matrixOwner?.matrix ? { comparisonMatrix: matrixOwner.matrix } : {}),
    analysis:
      `This report was produced by SupplyX's built-in data engine — no AI language model was used. ` +
      `${team.map((a) => a.name).join(", ")} ran ${team.length > 1 ? "their" : "its"} standard checks against ` +
      `${lead.key === "supplier_discovery" ? "map listings and your supplier records" : "your organization's records"}; every figure above is taken directly from those results. ` +
      `${findings.length ? `${plural(findings.length, "finding")} and ${plural(recommendations.length, "recommendation")} resulted.` : "Nothing needing attention was found."}` +
      `${assignment.constraints ? ` The stated constraints ("${assignment.constraints.slice(0, 200)}") were not applied automatically — apply them when reviewing the findings.` : ""}`,
    risksAndLimitations: [...new Set(working.flatMap((s) => s.risks))],
    recommendations,
    actionsTaken: working.flatMap((s) => s.actionsTaken),
    nextSteps: [...new Set(working.flatMap((s) => s.nextSteps))],
  }
  return { leadKey: lead.key, content }
}
