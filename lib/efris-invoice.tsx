import { Document, Font, Image, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer"
import QRCode from "qrcode"

import { lineAmounts, round2 } from "@/lib/commerce"
import { amountInWords, currencyFractionDigits } from "@/lib/amount-in-words"
import type { SalesInvoiceDetail } from "@/hooks/use-sales"
import type { CompanyProfile } from "@/hooks/use-organization"

/**
 * Tax invoice in the layout of a URA EFRIS e-invoice (Uganda): Sections A-F,
 * tax-inclusive line prices, tax category per line, tax breakdown by category,
 * amount in words and the fiscal QR code.
 *
 * The fiscal data (FDN, verification code, device number, QR) is issued by URA
 * EFRIS and is copied onto the invoice by the user; this app does not fiscalise
 * invoices itself. Until an FDN is recorded those fields are simply left blank.
 */

export function usesEfrisLayout(org: Pick<CompanyProfile, "invoiceFormat" | "country">) {
  const c = (org.country ?? "").trim().toLowerCase()
  if (org.invoiceFormat === "URA_EFRIS") return true
  if (org.invoiceFormat === "STANDARD") return false
  return c === "uganda" || c === "ug" || c === "uga"
}

/** URA tax categories, derived from the line's tax rate: blank = exempt, 0 = zero-rated, > 0 = standard. */
export function taxCategory(rate: string | number | null | undefined) {
  // The line break matches URA's e-invoice, where the rate sits under the category name.
  if (rate === null || rate === undefined || rate === "") return { code: "C", label: "C: Exempt\n(-)" }
  const r = Number(rate)
  if (r === 0) return { code: "B", label: "B: Zero-rated\n(0%)" }
  return { code: "A", label: `A: VAT-Standard\n(${r}%)` }
}

// Only "PP-Piece" is confirmed from a real EFRIS invoice; other units print as plain names.
const UNIT_LABELS: Record<string, string> = {
  EA: "PP-Piece",
  PCS: "PP-Piece",
  SET: "Set",
  BOX: "Box",
  CTN: "Carton",
  PAL: "Pallet",
  KG: "Kilogram",
  G: "Gram",
  MT: "Tonne",
  L: "Litre",
  ML: "Millilitre",
  M: "Metre",
  M2: "Square metre",
  M3: "Cubic metre",
  HR: "Hour",
  DAY: "Day",
}

const B = "#000000"
const s = StyleSheet.create({
  page: { paddingTop: 24, paddingBottom: 32, paddingHorizontal: 48, fontSize: 9, fontFamily: "Helvetica", color: "#000" },
  pageNo: { textAlign: "right", fontSize: 8, marginBottom: 4 },
  table: { borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, borderColor: B },
  row: { flexDirection: "row", borderBottomWidth: 1, borderColor: B },
  title: { paddingVertical: 8, textAlign: "center", fontSize: 11, fontFamily: "Helvetica-Bold" },
  section: { paddingVertical: 2, textAlign: "center", fontFamily: "Helvetica-Bold", width: "100%" },
  label: { width: "34%", paddingHorizontal: 3, paddingVertical: 2, borderRightWidth: 1, borderColor: B },
  value: { width: "66%", paddingHorizontal: 3, paddingVertical: 2 },
  sumLabel: { width: "20%", paddingHorizontal: 3, paddingVertical: 2, borderRightWidth: 1, borderColor: B },
  sumValue: { width: "80%", paddingHorizontal: 3, paddingVertical: 2 },
  cell: { paddingHorizontal: 3, paddingVertical: 2, borderRightWidth: 1, borderColor: B },
  head: { fontFamily: "Helvetica-Bold" },
  notice: { paddingHorizontal: 3, paddingVertical: 3, width: "100%", fontSize: 8, textAlign: "center" },
  qrBox: { alignItems: "center", paddingVertical: 8, width: "100%" },
  qr: { width: 76, height: 76 }, // about the size of the QR on URA's e-invoice
  end: { paddingVertical: 3, textAlign: "center", fontFamily: "Helvetica-Bold", width: "100%" },
  watermark: { position: "absolute", top: 360, left: 60, fontSize: 64, color: "#EEEEEE", transform: "rotate(-30deg)", fontFamily: "Helvetica-Bold" },
})

// Section D column widths (sum 100%)
const COLS = { no: "6%", item: "28%", qty: "11%", uom: "12%", price: "13%", total: "13%", cat: "17%" }

// Never split words across lines (react-pdf hyphenates by default, e.g. "Unit Mea-sure").
Font.registerHyphenationCallback((word) => [word])

function Row({ label, value, summary }: { label: string; value?: string | null; summary?: boolean }) {
  return (
    <View style={s.row} wrap={false}>
      <Text style={summary ? s.sumLabel : s.label}>{label}</Text>
      <Text style={summary ? s.sumValue : s.value}>{value ?? ""}</Text>
    </View>
  )
}

/** Table cell whose text is vertically centred, like URA's (single-line cells sit mid-height beside two-line ones). */
function Cell({ width, head, last, children }: { width: string; head?: boolean; last?: boolean; children: string }) {
  return (
    <View style={[s.cell, { width, justifyContent: "center" }, last ? { borderRightWidth: 0 } : {}]}>
      <Text style={head ? s.head : undefined}>{children}</Text>
    </View>
  )
}

function SectionRow({ children }: { children: string }) {
  return (
    <View style={s.row} wrap={false}>
      <Text style={s.section}>{children}</Text>
    </View>
  )
}

function ddmmyyyy(d: Date) {
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`
}
function hhmmss(d: Date) {
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":")
}

export interface EfrisInvoiceData {
  title: string
  watermark: string | null
  fiscalised: boolean
  proforma: boolean
  seller: { brn: string | null; tin: string | null; legalName: string; tradeName: string; address: string; reference: string; servedBy: string | null }
  ura: { documentType: string; date: string; time: string; deviceNumber: string | null; fdn: string | null; verificationCode: string | null }
  buyer: { tin: string | null; name: string }
  lines: { no: number; item: string; qty: string; uom: string; unitPrice: string; total: string; category: string }[]
  taxes: { category: string; net: string; tax: string; gross: string }[]
  summary: { net: string; tax: string; other: string | null; gross: string; words: string; currency: string; items: number; mode: string; remarks: string | null }
  /** Fiscal QR from URA when recorded; otherwise our own QR with the document's key details */
  qrCode: string
  qrIsFiscal: boolean
  logo: string | null
}

/** Maps a sales invoice to the EFRIS layout (pure; easy to test). */
export function efrisInvoiceData(inv: SalesInvoiceDetail, org: CompanyProfile): EfrisInvoiceData {
  const digits = currencyFractionDigits(inv.currency)
  const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })
  const fmtQty = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 })
  const isCredit = inv.type === "CREDIT_NOTE"
  const isProforma = inv.type === "PROFORMA"
  const fiscalised = !isProforma && !!inv.fiscalDocumentNumber
  // Invoice dates are stored without a time; until URA's issue time is recorded, use the time the document was created.
  const issued = inv.fiscalIssuedAt ? new Date(inv.fiscalIssuedAt) : new Date(inv.issueDate)
  if (!inv.fiscalIssuedAt && inv.createdAt) {
    const created = new Date(inv.createdAt)
    issued.setHours(created.getHours(), created.getMinutes(), created.getSeconds())
  }

  const byCategory = new Map<string, { net: number; tax: number }>()
  const lines = inv.lines.map((l, i) => {
    const a = lineAmounts(l)
    const cat = taxCategory(l.taxRatePercent)
    const entry = byCategory.get(cat.label) ?? { net: 0, tax: 0 }
    entry.net += a.net
    entry.tax += a.tax
    byCategory.set(cat.label, entry)
    const qty = Number(l.qty)
    const uom = l.uom ? (UNIT_LABELS[l.uom.toUpperCase()] ?? l.uom) : "PP-Piece"
    return {
      no: i + 1,
      item: l.description,
      qty: fmtQty(qty),
      uom,
      // EFRIS shows tax-inclusive prices (after any discount)
      unitPrice: fmt(qty ? round2(a.total / qty) : 0),
      total: fmt(a.total),
      category: cat.code,
    }
  })
  const taxes = [...byCategory.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, v]) => ({ category, net: fmt(round2(v.net)), tax: fmt(round2(v.tax)), gross: fmt(round2(v.net + v.tax)) }))
  const net = round2([...byCategory.values()].reduce((x, v) => x + v.net, 0))
  const tax = round2([...byCategory.values()].reduce((x, v) => x + v.tax, 0))
  const shipping = Number(inv.shippingAmount)
  const gross = round2(net + tax + shipping)

  const addressParts = [org.address, org.city, org.country].filter(Boolean)
  const remarks = [isCredit && inv.creditedInvoice ? `Credit note against invoice ${inv.creditedInvoice.invoiceNumber}` : null, inv.customerReference ? `Your reference: ${inv.customerReference}` : null, inv.notes]
    .filter(Boolean)
    .join(". ")

  return {
    title: isProforma ? "PROFORMA INVOICE" : isCredit ? "e-CREDIT NOTE" : "e-INVOICE/TAX INVOICE",
    watermark: inv.status === "DRAFT" ? "DRAFT" : inv.status === "VOID" ? "VOID" : null,
    fiscalised,
    proforma: isProforma,
    seller: {
      brn: org.businessRegNumber,
      tin: inv.sellerTaxId ?? org.taxId,
      legalName: (org.legalName || org.name).toUpperCase(),
      tradeName: (org.tradeName || org.name).toUpperCase(),
      address: addressParts.join(" ").toUpperCase(),
      reference: inv.invoiceNumber,
      servedBy: inv.servedBy,
    },
    ura: {
      documentType: isProforma ? "Proforma" : isCredit ? "Credit Note" : "Original",
      date: ddmmyyyy(issued),
      time: hhmmss(issued),
      deviceNumber: inv.fiscalDeviceNumber,
      fdn: inv.fiscalDocumentNumber,
      verificationCode: inv.fiscalVerificationCode,
    },
    buyer: { tin: inv.buyerTaxId ?? inv.customer.taxId, name: (inv.customer.legalName || inv.customer.name).toUpperCase() },
    lines,
    taxes,
    summary: {
      net: fmt(net),
      tax: fmt(tax),
      other: shipping ? fmt(shipping) : null,
      gross: fmt(gross),
      words: amountInWords(gross, inv.currency),
      currency: inv.currency,
      items: lines.length,
      mode: fiscalised && inv.fiscalSource !== "INTERNAL" ? (inv.fiscalMode ?? "Online") : "",
      remarks: remarks || null,
    },
    qrCode:
      inv.fiscalQrCode ||
      [
        `${isProforma ? "PROFORMA INVOICE" : isCredit ? "CREDIT NOTE" : "TAX INVOICE"} ${inv.invoiceNumber}`,
        `Seller: ${org.legalName || org.name}${(inv.sellerTaxId ?? org.taxId) ? ` TIN ${inv.sellerTaxId ?? org.taxId}` : ""}`,
        `Buyer: ${inv.customer.legalName || inv.customer.name}${(inv.buyerTaxId ?? inv.customer.taxId) ? ` TIN ${inv.buyerTaxId ?? inv.customer.taxId}` : ""}`,
        `Date: ${ddmmyyyy(issued)}`,
        `Total: ${inv.currency} ${fmt(gross)}`,
        inv.fiscalDocumentNumber ? `FDN: ${inv.fiscalDocumentNumber}` : null,
        inv.fiscalVerificationCode ? `Verification code: ${inv.fiscalVerificationCode}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    qrIsFiscal: !!inv.fiscalQrCode,
    logo: org.documentLogo ?? null,
  }
}

function EfrisDocument({ d, qrImage }: { d: EfrisInvoiceData; qrImage: string }) {
  const cell = (width: string, last = false) => [s.cell, { width }, last ? { borderRightWidth: 0 } : {}]
  return (
    <Document title={`${d.title} ${d.seller.reference}`}>
      <Page size="A4" style={s.page}>
        {d.watermark && (
          <Text style={s.watermark} fixed>
            {d.watermark}
          </Text>
        )}
        <Text style={s.pageNo} render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} fixed />
        <View style={s.table}>
          <View style={[s.row, { alignItems: "center", minHeight: 34 }]}>
            <View style={{ width: "25%", paddingLeft: 6, paddingVertical: 3 }}>
              {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
              {d.logo && <Image src={d.logo} style={{ maxWidth: 90, maxHeight: 40, objectFit: "contain", objectPositionX: 0 }} />}
            </View>
            <Text style={[s.title, { width: "50%" }]}>{d.title}</Text>
            <View style={{ width: "25%" }} />
          </View>

          <SectionRow>Section A: Seller&apos;s Details</SectionRow>
          <Row label="BRN:" value={d.seller.brn} />
          <Row label="TIN:" value={d.seller.tin} />
          <Row label="Legal Name:" value={d.seller.legalName} />
          <Row label="Trade Name:" value={d.seller.tradeName} />
          <Row label="Address:" value={d.seller.address} />
          <Row label="Seller's Reference Number:" value={d.seller.reference} />
          <Row label="Served by:" value={d.seller.servedBy} />

          <SectionRow>Section B: URA Information</SectionRow>
          <Row label="Document Type:" value={d.ura.documentType} />
          <Row label="Issued Date:" value={d.ura.date} />
          <Row label="Time:" value={d.ura.time} />
          <Row label="Device Number:" value={d.ura.deviceNumber} />
          <Row label="Fiscal Document Number:" value={d.ura.fdn} />
          <Row label="Verification Code:" value={d.ura.verificationCode} />
          {d.proforma && (
            <View style={s.row}>
              <Text style={s.notice}>Proforma invoice: a quotation, not a tax invoice and not a demand for payment. A fiscalised tax invoice is issued on supply.</Text>
            </View>
          )}

          <SectionRow>Section C: Buyer&apos;s Details</SectionRow>
          <Row label="TIN:" value={d.buyer.tin} />
          <Row label="Name:" value={d.buyer.name} />

          <SectionRow>Section D: Goods &amp; Services Details</SectionRow>
          <View style={s.row} fixed>
            <Cell width={COLS.no} head>No.</Cell>
            <Cell width={COLS.item} head>Item</Cell>
            <Cell width={COLS.qty} head>Quantity</Cell>
            <Cell width={COLS.uom} head>{"Unit\nMeasure"}</Cell>
            <Cell width={COLS.price} head>Unit Price</Cell>
            <Cell width={COLS.total} head>Total</Cell>
            <Cell width={COLS.cat} head last>{"Tax\nCategory"}</Cell>
          </View>
          {d.lines.map((l) => (
            <View key={l.no} style={s.row} wrap={false}>
              <Text style={cell(COLS.no)}>{l.no}.</Text>
              <Text style={cell(COLS.item)}>{l.item}</Text>
              <Text style={cell(COLS.qty)}>{l.qty}</Text>
              <Text style={cell(COLS.uom)}>{l.uom}</Text>
              <Text style={cell(COLS.price)}>{l.unitPrice}</Text>
              <Text style={cell(COLS.total)}>{l.total}</Text>
              <Text style={cell(COLS.cat, true)}>{l.category}</Text>
            </View>
          ))}

          <SectionRow>Section E: Tax Details</SectionRow>
          <View style={s.row} wrap={false}>
            <Text style={[...cell("22%"), s.head]}>Tax Category</Text>
            <Text style={[...cell("26%"), s.head]}>Net Amount</Text>
            <Text style={[...cell("26%"), s.head]}>Tax Amount</Text>
            <Text style={[...cell("26%", true), s.head]}>Gross Amount</Text>
          </View>
          {d.taxes.map((t) => (
            <View key={t.category} style={s.row} wrap={false}>
              <Cell width="22%">{t.category}</Cell>
              <Cell width="26%">{t.net}</Cell>
              <Cell width="26%">{t.tax}</Cell>
              <Cell width="26%" last>{t.gross}</Cell>
            </View>
          ))}

          <SectionRow>Section F: Summary</SectionRow>
          <Row summary label="Net Amount:" value={d.summary.net} />
          <Row summary label="Tax Amount:" value={d.summary.tax} />
          {d.summary.other && <Row summary label="Other Charges:" value={d.summary.other} />}
          <Row summary label="Gross Amount:" value={`${d.summary.gross}\n${d.summary.words}`} />
          <Row summary label="Currency:" value={d.summary.currency} />
          <Row summary label="Number of Items:" value={String(d.summary.items)} />
          <Row summary label="Mode:" value={d.summary.mode} />
          <Row summary label="Remarks:" value={d.summary.remarks} />

          <View style={s.row} wrap={false}>
            <View style={s.qrBox}>
              {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
              <Image src={qrImage} style={s.qr} />
            </View>
          </View>
          <View style={s.row}>
            <Text style={s.end}>*** END OF {d.title} ***</Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}

/**
 * URA's QR is small and fine-grained. Short content would give a coarse
 * 21x21 code that looks out of place, so use at least QR version 8 (49x49
 * modules); longer content grows the version automatically. Rendered large
 * then scaled down so the modules stay sharp when printed.
 */
async function qrDataUrl(content: string) {
  const opts = { margin: 0, width: 600, errorCorrectionLevel: "M" as const }
  try {
    return await QRCode.toDataURL(content, { ...opts, version: 8 })
  } catch {
    return QRCode.toDataURL(content, opts) // too long for version 8: let the library pick
  }
}

export async function buildEfrisInvoicePdf(inv: SalesInvoiceDetail, org: CompanyProfile): Promise<Blob> {
  const d = efrisInvoiceData(inv, org)
  const qrImage = await qrDataUrl(d.qrCode)
  return pdf(<EfrisDocument d={d} qrImage={qrImage} />).toBlob()
}
