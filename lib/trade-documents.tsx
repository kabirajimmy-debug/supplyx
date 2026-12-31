import { Document, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer"
import type { ShipmentDetail, TradeDocumentPoLine } from "@/hooks/use-shipments"

// Reuses the styling tokens established in lib/export-pdf.tsx (the only other
// @react-pdf/renderer document in this codebase) so generated trade documents
// look consistent with the rest of the app's exports.
const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 8, fontFamily: "Helvetica", color: "#1A1A1A" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 },
  brand: { fontSize: 11, fontWeight: 700, color: "#F5541D" },
  title: { fontSize: 15, fontWeight: 700, color: "#1A1A1A", textAlign: "right" },
  meta: { fontSize: 8, color: "#6B6660", textAlign: "right", marginTop: 2 },
  rule: { borderBottomWidth: 1, borderBottomColor: "#1A1A1A", marginBottom: 10 },
  partiesRow: { flexDirection: "row", gap: 12, marginBottom: 10 },
  box: { flex: 1, borderWidth: 1, borderColor: "#E8E4DD", borderRadius: 4, padding: 8 },
  boxLabel: { fontSize: 7, fontWeight: 700, textTransform: "uppercase", color: "#6B6660", marginBottom: 4 },
  boxTitle: { fontSize: 9, fontWeight: 700, marginBottom: 2 },
  boxLine: { fontSize: 8, color: "#3A3630", marginBottom: 1 },
  metaGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 10, borderWidth: 1, borderColor: "#E8E4DD", borderRadius: 4 },
  metaCell: { width: "25%", padding: 6, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#E8E4DD" },
  metaCellLabel: { fontSize: 6.5, fontWeight: 700, textTransform: "uppercase", color: "#6B6660" },
  metaCellValue: { fontSize: 8, marginTop: 1 },
  tableHeaderRow: { flexDirection: "row", backgroundColor: "#F4F1EC", borderBottomWidth: 1, borderBottomColor: "#1A1A1A", paddingVertical: 5 },
  tableRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#E8E4DD", paddingVertical: 5 },
  th: { fontSize: 6.5, fontWeight: 700, textTransform: "uppercase", color: "#6B6660", paddingHorizontal: 4 },
  td: { fontSize: 8, paddingHorizontal: 4 },
  totalsBlock: { marginTop: 10, alignSelf: "flex-end", width: 220 },
  totalsRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  totalsLabel: { fontSize: 8, color: "#6B6660" },
  totalsValue: { fontSize: 8 },
  grandTotalRow: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "#1A1A1A", marginTop: 4, paddingTop: 4 },
  grandTotalLabel: { fontSize: 9, fontWeight: 700 },
  grandTotalValue: { fontSize: 9, fontWeight: 700 },
  footerNote: { fontSize: 7, color: "#6B6660", marginTop: 14 },
  signRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 28 },
  signBlock: { width: "45%" },
  signLine: { borderTopWidth: 1, borderTopColor: "#1A1A1A", marginTop: 24, paddingTop: 3 },
  signLabel: { fontSize: 7, color: "#6B6660" },
  disclaimer: { borderWidth: 1, borderColor: "#C9401F", borderRadius: 4, padding: 6, marginBottom: 10, backgroundColor: "#FBEDEA" },
  disclaimerText: { fontSize: 6.5, color: "#8A2A15", lineHeight: 1.4 },
  complianceBlock: { marginTop: 10, borderWidth: 1, borderColor: "#E8E4DD", borderRadius: 4, padding: 8 },
  complianceTitle: { fontSize: 7, fontWeight: 700, textTransform: "uppercase", color: "#6B6660", marginBottom: 4 },
  complianceLine: { fontSize: 7.5, color: "#3A3630", marginBottom: 2 },

  // Commercial-invoice-specific: a company-letterhead style header (exporter
  // name/address/contact, centered) over a centered document title, matching
  // the shape of a real supplier-issued commercial invoice rather than a
  // generic export record.
  letterhead: { alignItems: "center", marginBottom: 10 },
  letterheadName: { fontSize: 13, fontWeight: 700, color: "#1A1A1A", textAlign: "center" },
  letterheadLine: { fontSize: 8, color: "#3A3630", textAlign: "center", marginTop: 1 },
  docTitleCenter: { fontSize: 14, fontWeight: 700, textAlign: "center", marginTop: 10, marginBottom: 10, letterSpacing: 1 },
  invoiceMetaRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  toBlock: { flex: 1 },
  toLabel: { fontSize: 7, fontWeight: 700, textTransform: "uppercase", color: "#6B6660", marginBottom: 2 },
  toLine: { fontSize: 8, color: "#3A3630", marginBottom: 1 },
  invoiceMetaBlock: { alignItems: "flex-end" },
  invoiceMetaLine: { fontSize: 8, color: "#3A3630", marginBottom: 2, textAlign: "right" },
  portRow: { flexDirection: "row", gap: 12, marginBottom: 10, borderWidth: 1, borderColor: "#E8E4DD", borderRadius: 4 },
  portCol: { flex: 1, padding: 6 },
  totalRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#1A1A1A", paddingVertical: 5, backgroundColor: "#F4F1EC" },
  totalCell: { fontSize: 8, fontWeight: 700, paddingHorizontal: 4 },
  sectionLabel: { fontSize: 7, fontWeight: 700, textTransform: "uppercase", color: "#6B6660", marginTop: 10, marginBottom: 4 },
  grandTotalBox: { marginTop: 10, borderWidth: 1, borderColor: "#1A1A1A", borderRadius: 4, padding: 8, flexDirection: "row", justifyContent: "space-between" },
  grandTotalBoxLabel: { fontSize: 10, fontWeight: 700 },
  grandTotalBoxValue: { fontSize: 10, fontWeight: 700 },
  footerInfoRow: { flexDirection: "row", gap: 16, marginTop: 12 },
  footerInfoLabel: { fontSize: 7, fontWeight: 700, textTransform: "uppercase", color: "#6B6660" },
  footerInfoValue: { fontSize: 8, marginTop: 1 },
  stampBox: { width: 160, height: 80, borderWidth: 1, borderColor: "#B8B2A8", borderStyle: "dashed", borderRadius: 4, alignItems: "center", justifyContent: "center", marginTop: 20, alignSelf: "flex-end" },
  stampBoxText: { fontSize: 7, color: "#9A9488", textAlign: "center" },
})

/**
 * Every generated declaration must say plainly that it's an internal draft,
 * never something a customs authority has issued or accepted — see the
 * "app is lacking to be recognised as international" feedback this exists
 * to address. Official clearance only happens through the relevant
 * authority's own system (e.g. ASYCUDA World / a national Single Window),
 * lodged by a licensed clearing agent.
 */
const CUSTOMS_DISCLAIMER =
  "DRAFT — INTERNAL DOCUMENT, NOT AN OFFICIAL CUSTOMS DECLARATION. This PDF is generated for internal use, broker review, and record-keeping only. " +
  "Official customs clearance is issued exclusively by the relevant customs authority through its own system (e.g. ASYCUDA World or a national Electronic " +
  "Single Window) and must be lodged by a licensed clearing agent."

export interface TradeDocumentExtras {
  documentNumber: string
  documentDate: string
  paymentTerms?: string
  contractNumber?: string
  declarantName?: string
  brokerName?: string
  brokerPhone?: string
}

interface GoodsLine {
  description: string
  hsCode: string
  hsDescription: string | null
  countryOfOrigin: string
  uom: string
  qty: number
  unitValue: number
  totalValue: number
  netWeightKg: number | null
  grossWeightKg: number | null
  numberOfPackages: number | null
  packageType: string | null
  dutyRatePercent: number | null
  vatRatePercent: number | null
  exciseRatePercent: number | null
  requiredPermits: string | null
  importRestrictions: string | null
}

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/**
 * Prefers this shipment's own cargo lines (HS code, weight, package count,
 * country of origin — captured per-shipment, so it reflects the actual goods
 * moving, not just generic Product master data) and joins each one to its
 * linked PO line (via poLineId) for commercial value, itself preferring the
 * actual SupplierInvoice amount over the ordered PO price when one exists.
 * Falls back to PO lines directly only when this shipment has no cargo lines
 * recorded at all — never invents a value that isn't in the database.
 */
function buildGoodsLines(shipment: ShipmentDetail): GoodsLine[] {
  const po = shipment.po
  const invoiceLines = po?.invoices[0]?.lines ?? []

  if (shipment.cargoLines.length > 0) {
    return shipment.cargoLines.map((c) => {
      const poLine = po?.lines.find((l) => l.id === c.poLineId)
      const matched = poLine ? invoiceLines.find((il) => il.poLineId === poLine.id) : undefined
      const qty = Number(matched?.qty ?? poLine?.qty ?? c.qty)
      const unitValue = Number(matched?.unitPrice ?? poLine?.unitPrice ?? 0)
      return {
        description: c.description,
        hsCode: c.hsCode ?? "—",
        hsDescription: c.hsDescription,
        countryOfOrigin: c.countryOfOrigin ?? po?.supplier.country ?? "—",
        uom: c.unit,
        qty,
        unitValue,
        totalValue: qty * unitValue,
        netWeightKg: c.netWeightKg !== null ? Number(c.netWeightKg) : null,
        grossWeightKg: c.grossWeightKg !== null ? Number(c.grossWeightKg) : null,
        numberOfPackages: c.numberOfPackages,
        packageType: c.packageType,
        dutyRatePercent: c.dutyRatePercent !== null ? Number(c.dutyRatePercent) : null,
        vatRatePercent: c.vatRatePercent !== null ? Number(c.vatRatePercent) : null,
        exciseRatePercent: c.exciseRatePercent !== null ? Number(c.exciseRatePercent) : null,
        requiredPermits: c.requiredPermits,
        importRestrictions: c.importRestrictions,
      }
    })
  }

  if (!po) return []
  return po.lines.map((line: TradeDocumentPoLine) => {
    const matched = invoiceLines.find((il) => il.poLineId === line.id)
    const qty = Number(matched?.qty ?? line.qty)
    const unitValue = Number(matched?.unitPrice ?? line.unitPrice)
    const weightKg = line.product?.weightKg ? Number(line.product.weightKg) : null
    return {
      description: line.description,
      hsCode: line.product?.hsCode ?? "—",
      hsDescription: null,
      countryOfOrigin: line.product?.countryOfOrigin ?? po.supplier.country,
      uom: line.product?.uom ?? "EA",
      qty,
      unitValue,
      totalValue: qty * unitValue,
      netWeightKg: weightKg !== null ? qty * weightKg : null,
      grossWeightKg: null,
      numberOfPackages: null,
      packageType: null,
      dutyRatePercent: null,
      vatRatePercent: null,
      exciseRatePercent: null,
      requiredPermits: null,
      importRestrictions: null,
    }
  })
}

/** Prefers real recorded FreightCost actuals; falls back to the Quotation's pre-shipment estimate. Labels which source was used. */
function buildCostBreakdown(shipment: ShipmentDetail) {
  const actualsByType = new Map(shipment.freightCosts.map((c) => [c.type, Number(c.amount)]))
  const q = shipment.po?.quotation

  function pick(type: string, estimate: string | null | undefined) {
    if (actualsByType.has(type)) return { amount: actualsByType.get(type)!, isActual: true }
    if (estimate) return { amount: Number(estimate), isActual: false }
    return null
  }

  return {
    freight: pick("freight", q?.freightCost),
    insurance: pick("insurance", q?.insuranceCost),
    duty: pick("duty", q?.dutyCost),
    handling: pick("handling", q?.portChargesCost),
    other: pick("other", null),
    originInland: q?.originInlandCost ? { amount: Number(q.originInlandCost), isActual: false } : null,
    destinationInland: q?.destinationInlandCost ? { amount: Number(q.destinationInlandCost), isActual: false } : null,
  }
}

function PartyBox({ label, name, lines }: { label: string; name: string; lines: (string | null | undefined)[] }) {
  return (
    <View style={styles.box}>
      <Text style={styles.boxLabel}>{label}</Text>
      <Text style={styles.boxTitle}>{name}</Text>
      {lines.filter(Boolean).map((l, i) => (
        <Text key={i} style={styles.boxLine}>
          {l}
        </Text>
      ))}
    </View>
  )
}

function MetaCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metaCell}>
      <Text style={styles.metaCellLabel}>{label}</Text>
      <Text style={styles.metaCellValue}>{value || "—"}</Text>
    </View>
  )
}

function Disclaimer() {
  return (
    <View style={styles.disclaimer}>
      <Text style={styles.disclaimerText}>{CUSTOMS_DISCLAIMER}</Text>
    </View>
  )
}

/** Named cost-breakdown rows for the itemized Cost/Charges table — same underlying data as buildCostBreakdown(), just re-labeled per line instead of collapsed into a totals list. */
const COST_LABELS: Record<keyof ReturnType<typeof buildCostBreakdown>, string> = {
  originInland: "Origin inland transport",
  freight: "Shipping cost",
  insurance: "Insurance",
  duty: "Duty",
  handling: "Port / handling charges",
  other: "Other charges",
  destinationInland: "Destination inland transport",
}

function CommercialInvoiceDocument({ shipment, extras }: { shipment: ShipmentDetail; extras: TradeDocumentExtras }) {
  const po = shipment.po
  const supplier = po?.supplier
  const lines = buildGoodsLines(shipment)
  const costs = buildCostBreakdown(shipment)
  const goodsTotal = lines.reduce((sum, l) => sum + l.totalValue, 0)
  const totalQty = lines.reduce((sum, l) => sum + l.qty, 0)
  const costRows = (Object.entries(costs) as [keyof typeof costs, { amount: number; isActual: boolean } | null][]).filter(
    (entry): entry is [keyof typeof costs, { amount: number; isActual: boolean }] => entry[1] !== null
  )
  const costsTotal = costRows.reduce((sum, [, c]) => sum + c.amount, 0)
  const currency = po?.currency ?? "USD"
  const primaryContact = supplier?.contacts.find((c) => c.isPrimary) ?? supplier?.contacts[0]
  const hsCodes = [...new Set(lines.map((l) => l.hsCode).filter((c) => c && c !== "—"))]

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.letterhead}>
          <Text style={styles.letterheadName}>{supplier?.name ?? "—"}</Text>
          {supplier?.address && <Text style={styles.letterheadLine}>{supplier.address}</Text>}
          {(primaryContact?.phone || primaryContact?.email) && (
            <Text style={styles.letterheadLine}>
              {primaryContact.phone ? `Tel: ${primaryContact.phone}` : ""}
              {primaryContact.phone && primaryContact.email ? "   " : ""}
              {primaryContact.email ? `E-mail: ${primaryContact.email}` : ""}
            </Text>
          )}
        </View>
        <Text style={styles.docTitleCenter}>COMMERCIAL INVOICE</Text>

        <View style={styles.invoiceMetaRow}>
          <View style={styles.toBlock}>
            <Text style={styles.toLabel}>To</Text>
            <Text style={styles.boxTitle}>{shipment.org.name}</Text>
            {shipment.org.phone && <Text style={styles.toLine}>Phone: {shipment.org.phone}</Text>}
            {shipment.org.address && <Text style={styles.toLine}>Addr: {shipment.org.address}</Text>}
            {shipment.org.taxId && <Text style={styles.toLine}>TIN No. {shipment.org.taxId}</Text>}
          </View>
          <View style={styles.invoiceMetaBlock}>
            <Text style={styles.invoiceMetaLine}>Invoice No.: {extras.documentNumber}</Text>
            <Text style={styles.invoiceMetaLine}>Date: {extras.documentDate}</Text>
          </View>
        </View>

        <View style={styles.portRow}>
          <View style={styles.portCol}>
            <Text style={styles.boxLabel}>Port of Loading</Text>
            <Text style={styles.boxLine}>From: {shipment.originPort}{supplier?.country ? `, ${supplier.country}` : ""}</Text>
          </View>
          <View style={styles.portCol}>
            <Text style={styles.boxLabel}>Port of Destination</Text>
            <Text style={styles.boxLine}>To: {shipment.destPort}{shipment.org.country ? `, ${shipment.org.country}` : ""}</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>Goods of Shipment</Text>
        <View style={styles.tableHeaderRow}>
          <Text style={[styles.th, { width: "6%" }]}>S/N</Text>
          <Text style={[styles.th, { width: "18%" }]}>Commodity name</Text>
          <Text style={[styles.th, { width: "32%" }]}>Description</Text>
          <Text style={[styles.th, { width: "12%", textAlign: "right" }]}>Qty ({lines[0]?.uom || "pcs"})</Text>
          <Text style={[styles.th, { width: "16%", textAlign: "right" }]}>Unit price ({currency})</Text>
          <Text style={[styles.th, { width: "16%", textAlign: "right" }]}>Amount ({currency})</Text>
        </View>
        {lines.length === 0 ? (
          <View style={styles.tableRow}>
            <Text style={styles.td}>No purchase-order lines linked to this shipment.</Text>
          </View>
        ) : (
          lines.map((l, i) => (
            <View key={i} style={styles.tableRow}>
              <Text style={[styles.td, { width: "6%" }]}>{i + 1}</Text>
              <Text style={[styles.td, { width: "18%" }]}>{l.description}</Text>
              <Text style={[styles.td, { width: "32%" }]}>{l.hsDescription ?? "—"}</Text>
              <Text style={[styles.td, { width: "12%", textAlign: "right" }]}>{l.qty}</Text>
              <Text style={[styles.td, { width: "16%", textAlign: "right" }]}>{fmt(l.unitValue)}</Text>
              <Text style={[styles.td, { width: "16%", textAlign: "right" }]}>{fmt(l.totalValue)}</Text>
            </View>
          ))
        )}
        {lines.length > 0 && (
          <View style={styles.totalRow}>
            <Text style={[styles.totalCell, { width: "56%" }]}>Total</Text>
            <Text style={[styles.totalCell, { width: "12%", textAlign: "right" }]}>{totalQty}</Text>
            <Text style={[styles.totalCell, { width: "16%" }]} />
            <Text style={[styles.totalCell, { width: "16%", textAlign: "right" }]}>{fmt(goodsTotal)}</Text>
          </View>
        )}

        {costRows.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>Cost / Charges</Text>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.th, { width: "28%" }]}>Item name</Text>
              <Text style={[styles.th, { width: "32%" }]}>Description</Text>
              <Text style={[styles.th, { width: "20%", textAlign: "right" }]}>Amount ({currency})</Text>
              <Text style={[styles.th, { width: "20%" }]}></Text>
            </View>
            {costRows.map(([key, c]) => (
              <View key={key} style={styles.tableRow}>
                <Text style={[styles.td, { width: "28%" }]}>{COST_LABELS[key]}</Text>
                <Text style={[styles.td, { width: "32%" }]}>{c.isActual ? "Recorded actual" : "Estimated"}</Text>
                <Text style={[styles.td, { width: "20%", textAlign: "right" }]}>{fmt(c.amount)}</Text>
                <Text style={[styles.td, { width: "20%" }]}></Text>
              </View>
            ))}
          </>
        )}

        <View style={styles.grandTotalBox}>
          <Text style={styles.grandTotalBoxLabel}>Total Amount ({currency})</Text>
          <Text style={styles.grandTotalBoxValue}>{fmt(goodsTotal + costsTotal)}</Text>
        </View>

        <View style={styles.footerInfoRow}>
          <View>
            <Text style={styles.footerInfoLabel}>HS code</Text>
            <Text style={styles.footerInfoValue}>{hsCodes.length > 0 ? hsCodes.join(", ") : "—"}</Text>
          </View>
          <View>
            <Text style={styles.footerInfoLabel}>Payment terms</Text>
            <Text style={styles.footerInfoValue}>{extras.paymentTerms || "—"}</Text>
          </View>
          <View>
            <Text style={styles.footerInfoLabel}>Price term</Text>
            <Text style={styles.footerInfoValue}>{po?.incoterms || "—"}</Text>
          </View>
        </View>

        <Text style={styles.footerNote}>
          I declare that all the information contained in this invoice is true and correct.
        </Text>

        <View style={styles.signRow}>
          <View style={styles.signBlock}>
            <View style={styles.signLine} />
            <Text style={styles.signLabel}>{extras.declarantName || "Authorized signatory"} · Signature / Date</Text>
          </View>
          <View style={styles.stampBox}>
            <Text style={styles.stampBoxText}>Company stamp{"\n"}[Reserved for exporter]</Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}

function CustomsDeclarationDocument({ shipment, extras }: { shipment: ShipmentDetail; extras: TradeDocumentExtras }) {
  const po = shipment.po
  const lines = buildGoodsLines(shipment)
  const costs = buildCostBreakdown(shipment)
  const goodsTotal = lines.reduce((sum, l) => sum + l.totalValue, 0)
  const additionalCosts = [costs.originInland, costs.freight, costs.insurance, costs.duty, costs.handling, costs.other, costs.destinationInland]
    .filter((c): c is { amount: number; isActual: boolean } => c !== null)
    .reduce((sum, c) => sum + c.amount, 0)
  const currency = po?.currency ?? "USD"
  // Prefer net weight; fall back to gross when net wasn't separately recorded.
  const weighedLines = lines.filter((l) => l.netWeightKg !== null || l.grossWeightKg !== null)
  const usedGrossFallback = weighedLines.some((l) => l.netWeightKg === null && l.grossWeightKg !== null)
  const totalWeight = weighedLines.reduce((sum, l) => sum + (l.netWeightKg ?? l.grossWeightKg ?? 0), 0)
  const weightIsPartial = weighedLines.length > 0 && weighedLines.length < lines.length
  const totalPackages = lines.reduce((sum, l) => sum + (l.numberOfPackages ?? 0), 0)
  const linesMissingHsCode = lines.filter((l) => l.hsCode === "—" || !l.hsCode)
  const compliantLines = lines.filter((l) => l.hsDescription || l.dutyRatePercent !== null || l.vatRatePercent !== null || l.requiredPermits || l.importRestrictions)

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>Global Supply Chain Cloud</Text>
          </View>
          <View>
            <Text style={styles.title}>CUSTOMS DECLARATION (DRAFT)</Text>
            <Text style={styles.meta}>No. {extras.documentNumber} · {extras.documentDate}</Text>
          </View>
        </View>
        <View style={styles.rule} />
        <Disclaimer />

        <View style={styles.partiesRow}>
          <PartyBox
            label="Exporter"
            name={po?.supplier.name ?? "—"}
            lines={[po?.supplier.address, po?.supplier.country]}
          />
          <PartyBox
            label="Importer / Declarant"
            name={shipment.org.name}
            lines={[shipment.org.address, shipment.org.country, shipment.org.taxId ? `Tax ID: ${shipment.org.taxId}` : null]}
          />
        </View>

        <View style={styles.metaGrid}>
          <MetaCell label="Shipment ref." value={shipment.referenceNumber ?? "—"} />
          <MetaCell label="Customs regime" value={shipment.customsRegime?.replaceAll("_", " ") ?? "—"} />
          <MetaCell label="Customs office" value={shipment.customsOffice ?? "—"} />
          <MetaCell label="Procedure code" value={shipment.customsProcedureCode ?? "—"} />
          <MetaCell label="Mode of transport" value={shipment.mode.toUpperCase()} />
          <MetaCell label="Carrier" value={shipment.carrier?.name ?? "—"} />
          <MetaCell label="Tracking no." value={shipment.trackingRef ?? "—"} />
          <MetaCell label="Master B/L" value={shipment.masterBlNumber ?? "—"} />
          <MetaCell label="House B/L" value={shipment.houseBlNumber ?? "—"} />
          <MetaCell label="Port of loading" value={shipment.originPort} />
          <MetaCell label="Port of discharge" value={shipment.destPort} />
          <MetaCell label="ETD" value={shipment.etd ? new Date(shipment.etd).toLocaleDateString() : "—"} />
          <MetaCell label="ETA" value={shipment.eta ? new Date(shipment.eta).toLocaleDateString() : "—"} />
          <MetaCell label="Containers" value={shipment.containers.map((c) => c.containerNo).join(", ") || "—"} />
          <MetaCell label="Incoterms" value={po?.incoterms ?? "—"} />
          <MetaCell label="Exchange rate" value={shipment.exchangeRate ? String(shipment.exchangeRate) : "—"} />
          <MetaCell label="Broker" value={extras.brokerName ?? "—"} />
          <MetaCell label="Broker tel." value={extras.brokerPhone ?? "—"} />
        </View>

        <View style={styles.tableHeaderRow}>
          <Text style={[styles.th, { width: "8%" }]}>HS code</Text>
          <Text style={[styles.th, { width: "28%" }]}>Description of goods</Text>
          <Text style={[styles.th, { width: "10%" }]}>Origin</Text>
          <Text style={[styles.th, { width: "8%", textAlign: "right" }]}>Qty</Text>
          <Text style={[styles.th, { width: "9%", textAlign: "right" }]}>Net wt (kg)</Text>
          <Text style={[styles.th, { width: "8%", textAlign: "right" }]}>Pkgs</Text>
          <Text style={[styles.th, { width: "14%", textAlign: "right" }]}>Unit value</Text>
          <Text style={[styles.th, { width: "15%", textAlign: "right" }]}>Total value</Text>
        </View>
        {lines.length === 0 ? (
          <View style={styles.tableRow}>
            <Text style={styles.td}>No cargo lines or purchase-order lines linked to this shipment.</Text>
          </View>
        ) : (
          lines.map((l, i) => (
            <View key={i} style={styles.tableRow}>
              <Text style={[styles.td, { width: "8%" }]}>{l.hsCode}</Text>
              <Text style={[styles.td, { width: "28%" }]}>{l.description}</Text>
              <Text style={[styles.td, { width: "10%" }]}>{l.countryOfOrigin}</Text>
              <Text style={[styles.td, { width: "8%", textAlign: "right" }]}>{l.qty}</Text>
              <Text style={[styles.td, { width: "9%", textAlign: "right" }]}>
                {l.netWeightKg !== null ? fmt(l.netWeightKg) : l.grossWeightKg !== null ? `${fmt(l.grossWeightKg)}*` : "—"}
              </Text>
              <Text style={[styles.td, { width: "8%", textAlign: "right" }]}>{l.numberOfPackages ?? "—"}</Text>
              <Text style={[styles.td, { width: "14%", textAlign: "right" }]}>{fmt(l.unitValue)}</Text>
              <Text style={[styles.td, { width: "15%", textAlign: "right" }]}>{fmt(l.totalValue)}</Text>
            </View>
          ))
        )}

        {compliantLines.length > 0 && (
          <View style={styles.complianceBlock}>
            <Text style={styles.complianceTitle}>Customs classification detail</Text>
            {compliantLines.map((l, i) => (
              <Text key={i} style={styles.complianceLine}>
                {l.hsCode !== "—" ? l.hsCode : "(no HS code)"} — {l.hsDescription ?? l.description}
                {l.dutyRatePercent !== null ? ` · Duty ${l.dutyRatePercent}%` : ""}
                {l.vatRatePercent !== null ? ` · VAT ${l.vatRatePercent}%` : ""}
                {l.exciseRatePercent !== null ? ` · Excise ${l.exciseRatePercent}%` : ""}
                {l.requiredPermits ? ` · Permits: ${l.requiredPermits}` : ""}
                {l.importRestrictions ? ` · Restrictions: ${l.importRestrictions}` : ""}
              </Text>
            ))}
          </View>
        )}

        <View style={styles.totalsBlock}>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Total net weight</Text>
            <Text style={styles.totalsValue}>
              {weighedLines.length > 0
                ? `${fmt(totalWeight)} kg${usedGrossFallback ? "*" : ""}${weightIsPartial ? " (partial)" : ""}`
                : "not recorded"}
            </Text>
          </View>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Total packages</Text>
            <Text style={styles.totalsValue}>{totalPackages > 0 ? totalPackages : "not recorded"}</Text>
          </View>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Goods value</Text>
            <Text style={styles.totalsValue}>{currency} {fmt(goodsTotal)}</Text>
          </View>
          {costs.freight && (
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Freight {costs.freight.isActual ? "" : "(est.)"}</Text>
              <Text style={styles.totalsValue}>{currency} {fmt(costs.freight.amount)}</Text>
            </View>
          )}
          {costs.insurance && (
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Insurance {costs.insurance.isActual ? "" : "(est.)"}</Text>
              <Text style={styles.totalsValue}>{currency} {fmt(costs.insurance.amount)}</Text>
            </View>
          )}
          {costs.duty && (
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Duty / tax {costs.duty.isActual ? "" : "(est.)"}</Text>
              <Text style={styles.totalsValue}>{currency} {fmt(costs.duty.amount)}</Text>
            </View>
          )}
          <View style={styles.grandTotalRow}>
            <Text style={styles.grandTotalLabel}>Customs value</Text>
            <Text style={styles.grandTotalValue}>{currency} {fmt(goodsTotal + additionalCosts)}</Text>
          </View>
        </View>

        {usedGrossFallback && (
          <Text style={{ fontSize: 6.5, color: "#6B6660", marginTop: 4 }}>
            * Net weight not recorded for one or more lines — gross weight used instead.
          </Text>
        )}

        {linesMissingHsCode.length > 0 && (
          <Text style={[styles.disclaimerText, { marginTop: 8, color: "#8A2A15" }]}>
            Warning: {linesMissingHsCode.length} of {lines.length} line(s) have no HS code recorded — this declaration
            cannot be lodged with customs until every line has a valid HS classification.
          </Text>
        )}

        <Text style={styles.footerNote}>
          I, the undersigned, declare that the information given in this declaration is true and complete to the best
          of my knowledge, and that the goods described are as stated.
        </Text>

        <View style={styles.signRow}>
          <View style={styles.signBlock}>
            <View style={styles.signLine} />
            <Text style={styles.signLabel}>{extras.declarantName || "Declarant"} · Signature / Date</Text>
          </View>
          <View style={styles.signBlock}>
            <View style={styles.signLine} />
            <Text style={styles.signLabel}>Customs officer (for official use)</Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}

/**
 * A customs declaration with no HS code (or no weight) on a goods line can't
 * legally be lodged — the HS code is what determines duty/VAT/excise and
 * whether the goods are even permitted. Callers should block generation and
 * show these messages rather than silently produce an incomplete PDF.
 */
export function findMissingCustomsData(shipment: ShipmentDetail): string[] {
  const lines = buildGoodsLines(shipment)
  if (lines.length === 0) return ["This shipment has no cargo lines or purchase-order lines to declare."]

  const problems: string[] = []
  lines.forEach((l, i) => {
    const label = l.description || `Line ${i + 1}`
    if (!l.hsCode || l.hsCode === "—") problems.push(`"${label}" is missing an HS code.`)
    if (l.netWeightKg === null && l.grossWeightKg === null) problems.push(`"${label}" is missing a weight.`)
  })
  return problems
}

export async function buildCommercialInvoicePdf(shipment: ShipmentDetail, extras: TradeDocumentExtras): Promise<Blob> {
  return pdf(<CommercialInvoiceDocument shipment={shipment} extras={extras} />).toBlob()
}

export async function buildCustomsDeclarationPdf(shipment: ShipmentDetail, extras: TradeDocumentExtras): Promise<Blob> {
  return pdf(<CustomsDeclarationDocument shipment={shipment} extras={extras} />).toBlob()
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
