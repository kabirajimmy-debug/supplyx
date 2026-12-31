import type { ReactNode } from "react"
import { Document, Page, Text, View, Image, StyleSheet, pdf, renderToBuffer } from "@react-pdf/renderer"
import type { CustomsDeclarationDetail, CustomsDeclarationLineDetail } from "@/hooks/use-customs-declarations"
import { resolveTaxTable, type AssessmentSnapshot, type TaxableLineInput } from "@/lib/customs-tax"

// Deliberately denser and more form-accurate than lib/trade-documents.tsx's
// invoice-style customs PDF — this mirrors a real numbered-box customs entry
// form (e.g. an ASYCUDA-style IM4), not a commercial document. Base font is
// smaller than the rest of the app's PDFs (6.5 vs 8) because a reference-form
// layout packs many labeled cells per row.
const styles = StyleSheet.create({
  page: { padding: 20, fontSize: 6.5, fontFamily: "Helvetica", color: "#1A1A1A" },

  headerRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  headerLeft: { flex: 1, paddingRight: 8 },
  formTitle: { fontSize: 13, fontWeight: 700 },
  orgName: { fontSize: 9, fontWeight: 700, marginTop: 2, color: "#3A3630" },
  subLine: { fontSize: 7, color: "#6B6660", marginTop: 2 },

  headerRight: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  headerBox: { borderWidth: 1, borderColor: "#1A1A1A" },
  headerBoxRow: { flexDirection: "row" },
  headerBoxCell: { width: 130, padding: 3, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#1A1A1A" },
  headerBoxCellLast: { width: 130, padding: 3, borderBottomWidth: 1, borderColor: "#1A1A1A" },
  headerCellLabel: { fontSize: 5.5, fontWeight: 700, textTransform: "uppercase", color: "#6B6660" },
  headerCellValue: { fontSize: 7, marginTop: 1 },
  qrBlock: { alignItems: "center", width: 64 },
  qrCaption: { fontSize: 4.8, textTransform: "uppercase", color: "#6B6660", marginTop: 2, textAlign: "center" },

  numberedBox: { borderWidth: 1, borderColor: "#1A1A1A", marginBottom: 4 },
  numberedBoxHeader: { flexDirection: "row", backgroundColor: "#F4F1EC", borderBottomWidth: 1, borderBottomColor: "#1A1A1A", paddingVertical: 2, paddingHorizontal: 4 },
  numberedBoxNumber: { fontSize: 6.5, fontWeight: 700, marginRight: 4 },
  numberedBoxLabel: { fontSize: 6.5, fontWeight: 700, textTransform: "uppercase" },
  numberedBoxBody: { padding: 4 },
  numberedBoxLine: { fontSize: 6.5, marginBottom: 1 },
  numberedBoxRow: { flexDirection: "row" },
  numberedBoxCol: { flex: 1 },

  twoBoxRow: { flexDirection: "row", gap: 4 },
  twoBoxCol: { flex: 1 },

  grid: { flexDirection: "row", flexWrap: "wrap", borderWidth: 1, borderColor: "#1A1A1A", marginBottom: 4 },
  gridCell: { padding: 3, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#1A1A1A" },
  gridCellLabel: { fontSize: 5.3, fontWeight: 700, textTransform: "uppercase", color: "#6B6660" },
  gridCellValue: { fontSize: 6.8, marginTop: 1 },

  sectionLabel: { fontSize: 7, fontWeight: 700, textTransform: "uppercase", marginBottom: 2, marginTop: 4 },

  table: { borderWidth: 1, borderColor: "#1A1A1A", marginBottom: 4 },
  tableHeaderRow: { flexDirection: "row", backgroundColor: "#F4F1EC", borderBottomWidth: 1, borderBottomColor: "#1A1A1A", paddingVertical: 3 },
  tableRow: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#C9C4BC", paddingVertical: 2 },
  tableTotalsRow: { flexDirection: "row", borderTopWidth: 1, borderTopColor: "#1A1A1A", paddingVertical: 3, backgroundColor: "#F4F1EC" },
  th: { fontSize: 5.3, fontWeight: 700, textTransform: "uppercase", paddingHorizontal: 2 },
  td: { fontSize: 6.3, paddingHorizontal: 2 },

  officialBox: { borderWidth: 1.5, borderColor: "#1A1A1A", marginBottom: 4, padding: 4, minHeight: 60 },
  officialLabel: { fontSize: 7.5, fontWeight: 700, textTransform: "uppercase", marginBottom: 4 },
  officialLine: { fontSize: 6.8, marginBottom: 2 },
  officialPlaceholder: { fontSize: 6.8, color: "#6B6660", marginBottom: 2 },

  freezeNote: { fontSize: 5.8, color: "#6B6660", marginTop: 2, marginBottom: 2 },

  footerRow: { position: "absolute", bottom: 14, left: 20, right: 20, flexDirection: "row", justifyContent: "space-between", fontSize: 5.8, color: "#6B6660", borderTopWidth: 0.5, borderTopColor: "#C9C4BC", paddingTop: 3 },

  watermark: { position: "absolute", top: 340, left: 90, fontSize: 90, fontWeight: 700, color: "#C9401F", opacity: 0.14, transform: "rotate(-35deg)" },
})

/** All numeric/money fields on the client-serialized declaration shape arrive as `string | null` (Decimal over JSON); on a server Prisma object they arrive as Decimal. This is the single place that normalizes any of those (plus number/undefined) down to a plain number. */
function toNumber(value: string | number | { toString(): string } | null | undefined): number {
  if (value === null || value === undefined) return 0
  if (typeof value === "number") return value
  const n = Number(typeof value === "string" ? value : value.toString())
  return Number.isFinite(n) ? n : 0
}

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function fmtDate(value: string | null | undefined) {
  if (!value) return "—"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString()
}

function dash(value: string | null | undefined) {
  return value && value.trim() !== "" ? value : "—"
}

export interface CustomsEntryPdfData {
  declaration: CustomsDeclarationDetail
  issuingOrgName: string
  qrDataUrl: string
  generatedAt: string
}

const DRAFT_STATUSES = new Set(["DRAFT", "DOCUMENTS_ATTACHED", "VALIDATED"])

function NumberedBox({ number, label, children }: { number: string; label: string; children: ReactNode }) {
  return (
    <View style={styles.numberedBox}>
      <View style={styles.numberedBoxHeader}>
        <Text style={styles.numberedBoxNumber}>{number}</Text>
        <Text style={styles.numberedBoxLabel}>{label}</Text>
      </View>
      <View style={styles.numberedBoxBody}>{children}</View>
    </View>
  )
}

function GridCell({ label, value, width }: { label: string; value: string; width: string }) {
  return (
    <View style={[styles.gridCell, { width }]}>
      <Text style={styles.gridCellLabel}>{label}</Text>
      <Text style={styles.gridCellValue}>{value || "—"}</Text>
    </View>
  )
}

function HeaderCell({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={last ? styles.headerBoxCellLast : styles.headerBoxCell}>
      <Text style={styles.headerCellLabel}>{label}</Text>
      <Text style={styles.headerCellValue}>{value || "—"}</Text>
    </View>
  )
}

/** Transport fields shown depend on modeOfTransport — a road entry has no vessel/voyage, a sea entry has no vehicle reg, etc. */
function transportFields(d: CustomsDeclarationDetail): { label: string; value: string }[] {
  const mode = (d.modeOfTransport ?? "").toLowerCase()
  if (mode === "road") {
    return [
      { label: "Vehicle registration", value: d.vehicleRegistration ?? "" },
      { label: "Trailer number", value: d.trailerNumber ?? "" },
      { label: "Driver name", value: d.driverName ?? "" },
      { label: "Driver ID number", value: d.driverIdNumber ?? "" },
      { label: "CMR number", value: d.cmrNumber ?? "" },
    ]
  }
  if (mode === "sea") {
    return [
      { label: "Vessel name", value: d.vesselName ?? "" },
      { label: "Voyage number", value: d.voyageNumber ?? "" },
      { label: "Master B/L number", value: d.masterBlNumber ?? "" },
      { label: "House B/L number", value: d.houseBlNumber ?? "" },
      { label: "Container numbers", value: d.containerNumbers ?? "" },
      { label: "Seal numbers", value: d.sealNumbers ?? "" },
    ]
  }
  if (mode === "air") {
    return [
      { label: "Flight number", value: d.flightNumber ?? "" },
      { label: "Air waybill number", value: d.airWaybillNumber ?? "" },
    ]
  }
  if (mode === "rail") {
    return [
      { label: "Inland mode", value: d.inlandModeOfTransport ?? "" },
      { label: "Container numbers", value: d.containerNumbers ?? "" },
      { label: "Seal numbers", value: d.sealNumbers ?? "" },
    ]
  }
  return [
    { label: "Vehicle registration", value: d.vehicleRegistration ?? "" },
    { label: "Vessel name", value: d.vesselName ?? "" },
    { label: "Flight number", value: d.flightNumber ?? "" },
  ]
}

/** Builds the TaxableLineInput[] resolveTaxTable() needs from the declaration's own lines — same shape lib/customs-tax.ts expects everywhere else it's called. */
function toTaxableLines(lines: CustomsDeclarationLineDetail[]): TaxableLineInput[] {
  return lines.map((l) => ({
    id: l.id,
    itemNumber: l.itemNumber,
    description: l.description,
    invoiceValue: toNumber(l.invoiceValue),
    dutyRatePercent: toNumber(l.dutyRatePercent),
    vatRatePercent: toNumber(l.vatRatePercent),
    exciseRatePercent: toNumber(l.exciseRatePercent),
    otherLevyRatePercent: toNumber(l.otherLevyRatePercent),
    otherLevyLabel: l.otherLevyLabel,
  }))
}

function CustomsEntryDocument({ declaration: d, issuingOrgName, qrDataUrl, generatedAt }: CustomsEntryPdfData) {
  const weights: Record<string, number> = {}
  for (const l of d.lines) weights[l.id] = toNumber(l.grossWeightKg)

  const assessmentSnapshot = (d.assessmentSnapshot ?? null) as AssessmentSnapshot | null
  const { taxTableRows, totals, isFrozen } = resolveTaxTable(
    assessmentSnapshot,
    toTaxableLines(d.lines),
    {
      freight: toNumber(d.freightAmount),
      insurance: toNumber(d.insuranceAmount),
      otherCharges: toNumber(d.otherChargesAmount),
      basis: d.apportionmentBasis === "WEIGHT" ? "WEIGHT" : "VALUE",
    },
    weights
  )

  const showWatermark = DRAFT_STATUSES.has(d.status)
  const transportRows = transportFields(d)

  const hasOfficialUse = Boolean(d.authorityReferenceNumber || d.authorityReferenceSource || d.authorityResponseAt || d.officialUseNotes)

  return (
    <Document>
      <Page size="A4" style={styles.page} wrap>
        {showWatermark && (
          <Text style={styles.watermark} fixed>
            DRAFT
          </Text>
        )}

        {/* Header band */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={styles.formTitle}>CUSTOMS DECLARATION</Text>
            <Text style={styles.orgName}>{issuingOrgName}</Text>
            <Text style={styles.subLine}>Declaration model: {dash(d.declarationModel)} · Type: {dash(d.declarationType)}</Text>
          </View>
          <View style={styles.headerRight}>
            <View style={styles.headerBox}>
              <View style={styles.headerBoxRow}>
                <HeaderCell label="Office of destination" value={d.officeOfDestination ?? d.officeOfDestinationCode ?? ""} />
                <HeaderCell label="Customs reference" value={d.officeOfDestinationCode ?? ""} last />
              </View>
              <View style={styles.headerBoxRow}>
                <HeaderCell label="Declaration number" value={d.declarationNumber} />
                <HeaderCell label="Version" value={String(d.version)} last />
              </View>
              <View style={styles.headerBoxRow}>
                <HeaderCell label="Declaration type" value={d.declarationType} />
                <HeaderCell label="Status" value={d.status.replaceAll("_", " ")} last />
              </View>
              <View style={styles.headerBoxRow}>
                <HeaderCell label="Declaration date" value={fmtDate(d.declarationDate)} />
                <HeaderCell label="Declaration place" value={d.declarationPlace ?? ""} last />
              </View>
            </View>
            <View style={styles.qrBlock}>
              {/* eslint-disable-next-line jsx-a11y/alt-text -- this is react-pdf's PDF-canvas Image primitive, not an HTML img element */}
              <Image src={qrDataUrl} style={{ width: 50, height: 50 }} />
              <Text style={styles.qrCaption}>Scan to verify document</Text>
            </View>
          </View>
        </View>

        {/* Exporter / consignee */}
        <View style={styles.twoBoxRow}>
          <View style={styles.twoBoxCol}>
            <NumberedBox number="2" label="Exporter">
              <Text style={styles.numberedBoxLine}>{dash(d.exporterName ?? d.exporterSupplier?.name)}</Text>
              <Text style={styles.numberedBoxLine}>{dash(d.exporterAddress)}</Text>
              <Text style={styles.numberedBoxLine}>{[d.exporterCity, d.exporterCountry].filter(Boolean).join(", ") || "—"}</Text>
              <Text style={styles.numberedBoxLine}>Tax ID: {dash(d.exporterTaxId)}</Text>
              <Text style={styles.numberedBoxLine}>Contact: {dash(d.exporterContact)}</Text>
            </NumberedBox>
          </View>
          <View style={styles.twoBoxCol}>
            <NumberedBox number="8" label="Consignee">
              <Text style={styles.numberedBoxLine}>{dash(d.consigneeName)}</Text>
              <Text style={styles.numberedBoxLine}>{dash(d.consigneeAddress)}</Text>
              <Text style={styles.numberedBoxLine}>{[d.consigneeCity, d.consigneeCountry].filter(Boolean).join(", ") || "—"}</Text>
              <Text style={styles.numberedBoxLine}>Tax ID: {dash(d.consigneeTaxId)}</Text>
              <Text style={styles.numberedBoxLine}>Contact: {dash(d.consigneeContact)}</Text>
            </NumberedBox>
          </View>
        </View>

        {/* Declarant / representative */}
        <NumberedBox number="14" label="Declarant / Representative">
          <View style={styles.numberedBoxRow}>
            <View style={styles.numberedBoxCol}>
              <Text style={styles.numberedBoxLine}>{dash(d.declarantName)}</Text>
              <Text style={styles.numberedBoxLine}>{dash(d.declarantAddress)}</Text>
              <Text style={styles.numberedBoxLine}>Tax ID: {dash(d.declarantTaxId)}</Text>
            </View>
            <View style={styles.numberedBoxCol}>
              <Text style={styles.numberedBoxLine}>Representation: {dash(d.declarantRepresentationType)}</Text>
              <Text style={styles.numberedBoxLine}>License number: {dash(d.declarantLicenseNumber)}</Text>
              <Text style={styles.numberedBoxLine}>Agent: {dash(d.declarantAgent?.name)}</Text>
            </View>
          </View>
        </NumberedBox>

        {/* Dense metadata grid */}
        <View style={styles.grid}>
          <GridCell label="Country of export" value={d.countryOfExport ?? ""} width="20%" />
          <GridCell label="Country of origin" value={d.countryOfOrigin ?? ""} width="20%" />
          <GridCell label="Country of destination" value={d.countryOfDestination ?? ""} width="20%" />
          <GridCell label="Office of entry" value={d.officeOfEntry ?? ""} width="20%" />
          <GridCell label="Border crossing" value={d.borderCrossing ?? ""} width="20%" />

          <GridCell label="Port of loading" value={d.portOfLoading ?? ""} width="20%" />
          <GridCell label="Port of discharge" value={d.portOfDischarge ?? ""} width="20%" />
          <GridCell label="Place of loading" value={d.placeOfLoading ?? ""} width="20%" />
          <GridCell label="Place of unloading" value={d.placeOfUnloading ?? ""} width="20%" />
          <GridCell label="Customs procedure code" value={d.customsProcedureCode ?? ""} width="20%" />

          <GridCell label="Previous document ref." value={d.previousDocumentReference ?? ""} width="20%" />
          <GridCell label="Incoterm" value={d.incoterm ?? ""} width="20%" />
          <GridCell label="Incoterm location" value={d.incotermLocation ?? ""} width="20%" />
          <GridCell label="Nature of transaction" value={d.natureOfTransaction ?? ""} width="20%" />
          <GridCell label="Mode of transport" value={d.modeOfTransport ?? ""} width="20%" />

          <GridCell label="Invoice number" value={d.invoiceNumber ?? ""} width="20%" />
          <GridCell label="Invoice date" value={fmtDate(d.invoiceDate)} width="20%" />
          <GridCell label="Invoice currency" value={d.invoiceCurrency ?? ""} width="20%" />
          <GridCell label="Invoice amount" value={d.invoiceAmount ? fmt(toNumber(d.invoiceAmount)) : ""} width="20%" />
          <GridCell label="Exchange rate" value={d.exchangeRate ?? ""} width="20%" />

          <GridCell label="Freight amount" value={d.freightAmount ? fmt(toNumber(d.freightAmount)) : ""} width="20%" />
          <GridCell label="Insurance amount" value={d.insuranceAmount ? fmt(toNumber(d.insuranceAmount)) : ""} width="20%" />
          <GridCell label="Other charges" value={d.otherChargesAmount ? fmt(toNumber(d.otherChargesAmount)) : ""} width="20%" />
          <GridCell label="Total packages" value={d.totalPackages != null ? String(d.totalPackages) : ""} width="20%" />
          <GridCell label="Total gross weight (kg)" value={d.totalGrossWeightKg ? fmt(toNumber(d.totalGrossWeightKg)) : ""} width="20%" />

          <GridCell label="Total net weight (kg)" value={d.totalNetWeightKg ? fmt(toNumber(d.totalNetWeightKg)) : ""} width="20%" />
          {transportRows.map((f, i) => (
            <GridCell key={i} label={f.label} value={f.value} width="20%" />
          ))}
        </View>

        {/* Goods declaration table */}
        <Text style={styles.sectionLabel}>Goods declaration</Text>
        <View style={styles.table}>
          <View style={styles.tableHeaderRow} fixed>
            <Text style={[styles.th, { width: "4%" }]}>Item</Text>
            <Text style={[styles.th, { width: "10%" }]}>Marks &amp; nos.</Text>
            <Text style={[styles.th, { width: "8%" }]}>Pkg type / count</Text>
            <Text style={[styles.th, { width: "9%" }]}>Container no.</Text>
            <Text style={[styles.th, { width: "7%" }]}>HS code</Text>
            <Text style={[styles.th, { width: "20%" }]}>Description</Text>
            <Text style={[styles.th, { width: "8%" }]}>Origin</Text>
            <Text style={[styles.th, { width: "7%", textAlign: "right" }]}>Gross (kg)</Text>
            <Text style={[styles.th, { width: "7%", textAlign: "right" }]}>Net (kg)</Text>
            <Text style={[styles.th, { width: "8%", textAlign: "right" }]}>Qty / unit</Text>
            <Text style={[styles.th, { width: "12%", textAlign: "right" }]}>Customs value</Text>
          </View>
          {d.lines.length === 0 ? (
            <View style={styles.tableRow}>
              <Text style={styles.td}>No goods lines recorded on this declaration.</Text>
            </View>
          ) : (
            d.lines.map((l) => (
              <View style={styles.tableRow} key={l.id} wrap={false}>
                <Text style={[styles.td, { width: "4%" }]}>{l.itemNumber}</Text>
                <Text style={[styles.td, { width: "10%" }]}>{dash(l.marksAndNumbers)}</Text>
                <Text style={[styles.td, { width: "8%" }]}>
                  {dash(l.packageType)}{l.numberOfPackages != null ? ` × ${l.numberOfPackages}` : ""}
                </Text>
                <Text style={[styles.td, { width: "9%" }]}>{dash(l.containerNumber)}</Text>
                <Text style={[styles.td, { width: "7%" }]}>{dash(l.hsCode)}</Text>
                <Text style={[styles.td, { width: "20%" }]}>{l.description}</Text>
                <Text style={[styles.td, { width: "8%" }]}>{dash(l.countryOfOrigin)}</Text>
                <Text style={[styles.td, { width: "7%", textAlign: "right" }]}>{l.grossWeightKg ? fmt(toNumber(l.grossWeightKg)) : "—"}</Text>
                <Text style={[styles.td, { width: "7%", textAlign: "right" }]}>{l.netWeightKg ? fmt(toNumber(l.netWeightKg)) : "—"}</Text>
                <Text style={[styles.td, { width: "8%", textAlign: "right" }]}>{fmt(toNumber(l.qty))} {l.unit}</Text>
                <Text style={[styles.td, { width: "12%", textAlign: "right" }]}>{l.customsValue ? fmt(toNumber(l.customsValue)) : "—"}</Text>
              </View>
            ))
          )}
        </View>

        {/* Tax calculation table */}
        <Text style={styles.sectionLabel}>Tax calculation</Text>
        <Text style={styles.freezeNote}>
          {isFrozen ? "Assessed — figures frozen at assessment." : "Provisional — not yet assessed. Figures are computed live and may change before final assessment."}
        </Text>
        <View style={styles.table}>
          <View style={styles.tableHeaderRow} fixed>
            <Text style={[styles.th, { width: "8%" }]}>Item</Text>
            <Text style={[styles.th, { width: "22%" }]}>Tax type</Text>
            <Text style={[styles.th, { width: "25%", textAlign: "right" }]}>Tax base</Text>
            <Text style={[styles.th, { width: "15%", textAlign: "right" }]}>Rate %</Text>
            <Text style={[styles.th, { width: "30%", textAlign: "right" }]}>Amount</Text>
          </View>
          {taxTableRows.length === 0 ? (
            <View style={styles.tableRow}>
              <Text style={styles.td}>No taxable lines.</Text>
            </View>
          ) : (
            taxTableRows.map((row, i) => (
              <View style={styles.tableRow} key={i} wrap={false}>
                <Text style={[styles.td, { width: "8%" }]}>{row.itemNumber}</Text>
                <Text style={[styles.td, { width: "22%" }]}>{row.taxType}</Text>
                <Text style={[styles.td, { width: "25%", textAlign: "right" }]}>{fmt(row.taxBase)}</Text>
                <Text style={[styles.td, { width: "15%", textAlign: "right" }]}>{row.ratePercent}%</Text>
                <Text style={[styles.td, { width: "30%", textAlign: "right" }]}>{fmt(row.amount)}</Text>
              </View>
            ))
          )}
          <View style={styles.tableTotalsRow}>
            <Text style={[styles.td, { width: "8%", fontWeight: 700 }]} />
            <Text style={[styles.td, { width: "22%", fontWeight: 700 }]}>Totals</Text>
            <Text style={[styles.td, { width: "25%", textAlign: "right", fontWeight: 700 }]}>Customs value {fmt(totals.totalCustomsValue)}</Text>
            <Text style={[styles.td, { width: "15%" }]} />
            <Text style={[styles.td, { width: "30%", textAlign: "right", fontWeight: 700 }]}>Total payable {fmt(totals.totalPayable)}</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={[styles.td, { width: "8%" }]} />
            <Text style={[styles.td, { width: "22%" }]}>Duty {fmt(totals.totalDuty)}</Text>
            <Text style={[styles.td, { width: "25%" }]}>VAT {fmt(totals.totalVat)}</Text>
            <Text style={[styles.td, { width: "15%" }]}>Excise {fmt(totals.totalExcise)}</Text>
            <Text style={[styles.td, { width: "30%" }]}>Other levies {fmt(totals.totalOtherLevies)} · Total taxes {fmt(totals.totalTaxes)}</Text>
          </View>
        </View>

        {/* Accounting / payment box */}
        <NumberedBox number="47" label="Accounting / Payment">
          <View style={styles.numberedBoxRow}>
            <View style={styles.numberedBoxCol}>
              <Text style={styles.numberedBoxLine}>Mode of payment: {dash(d.paymentMode)}</Text>
              <Text style={styles.numberedBoxLine}>Bank name: {dash(d.bankName)}</Text>
              <Text style={styles.numberedBoxLine}>Payment reference: {dash(d.paymentReference)}</Text>
              <Text style={styles.numberedBoxLine}>Assessment number: {dash(d.assessmentNumber)}</Text>
            </View>
            <View style={styles.numberedBoxCol}>
              <Text style={styles.numberedBoxLine}>Receipt number: {dash(d.receiptNumber)}</Text>
              <Text style={styles.numberedBoxLine}>Guarantee: {dash(d.guarantee)} {d.guaranteeReference ? `(${d.guaranteeReference})` : ""}</Text>
              <Text style={styles.numberedBoxLine}>Total fees: {d.totalFees ? fmt(toNumber(d.totalFees)) : "—"}</Text>
              <Text style={styles.numberedBoxLine}>
                Payment status: {d.paymentStatus} {d.paidAmount ? `· Paid ${fmt(toNumber(d.paidAmount))} on ${fmtDate(d.paidAt)}` : ""}
              </Text>
            </View>
          </View>
        </NumberedBox>

        {/* Customs official use — never fabricate a stamp/signature mark, only real fields or a plain reserved placeholder */}
        <View style={styles.officialBox}>
          <Text style={styles.officialLabel}>Customs official use</Text>
          {hasOfficialUse ? (
            <>
              <Text style={styles.officialLine}>Authority reference number: {dash(d.authorityReferenceNumber)}</Text>
              <Text style={styles.officialLine}>Authority reference source: {dash(d.authorityReferenceSource)}</Text>
              <Text style={styles.officialLine}>Authority response received: {fmtDate(d.authorityResponseAt)}</Text>
              <Text style={styles.officialLine}>Notes: {dash(d.officialUseNotes)}</Text>
            </>
          ) : (
            <>
              <Text style={styles.officialPlaceholder}>OFFICIAL STAMP: [Reserved for authorized authority]</Text>
              <Text style={styles.officialPlaceholder}>SIGNATURE: [Reserved for authorized officer]</Text>
            </>
          )}
        </View>

        {/* Footer */}
        <View style={styles.footerRow} fixed>
          <Text>Generated {fmtDate(generatedAt)} · Status: {d.status.replaceAll("_", " ")} · Version {d.version}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}

export async function buildCustomsEntryPdfBlob(data: CustomsEntryPdfData): Promise<Blob> {
  return pdf(<CustomsEntryDocument {...data} />).toBlob()
}

export async function renderCustomsEntryPdfBuffer(data: CustomsEntryPdfData): Promise<Buffer> {
  return renderToBuffer(<CustomsEntryDocument {...data} />)
}
