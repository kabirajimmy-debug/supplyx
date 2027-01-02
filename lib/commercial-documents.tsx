import { Document, Image, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer"
import { formatDate, formatMoney, lineAmounts, type DocumentTotals } from "@/lib/commerce"

/**
 * One printable layout for every commercial document the app issues:
 * purchase orders, sales order confirmations / proformas, sales invoices,
 * credit notes and contracts. Each document type is mapped to a `PdfDoc`
 * (see the builders in components that call `buildCommercialPdf`).
 * Styling follows lib/trade-documents.tsx so all exports look the same.
 */

export interface PdfParty {
  name: string
  lines: (string | null | undefined)[]
}

export interface PdfLine {
  description: string
  detail?: string | null
  qty: number
  uom?: string | null
  unitPrice: number
  discountPercent?: number | null
  taxRatePercent?: number | null
}

export interface PdfDoc {
  title: string
  number: string
  subtitle?: string | null
  watermark?: string | null
  locale?: string | null
  currency: string
  issuer: PdfParty
  counterpartyLabel: string
  counterparty: PdfParty
  extraParty?: { label: string; party: PdfParty } | null
  meta: { label: string; value: string | null | undefined }[]
  lines?: PdfLine[]
  totals?: DocumentTotals
  showWithholding?: boolean
  amountPaid?: number
  sections?: { title: string; body: string | null | undefined }[]
  bank?: (string | null | undefined)[]
  signatures?: { label: string; name?: string | null; title?: string | null }[]
  footer?: string | null
  /** Company logo as a PNG/JPEG data URL */
  logo?: string | null
  /** Delivery notes and similar: show quantities only, no prices */
  quantityOnly?: boolean
}

const styles = StyleSheet.create({
  page: { paddingTop: 32, paddingBottom: 48, paddingHorizontal: 32, fontSize: 8, fontFamily: "Helvetica", color: "#1A1A1A" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 },
  issuerName: { fontSize: 13, fontWeight: 700 },
  logo: { maxWidth: 160, maxHeight: 56, objectFit: "contain", objectPositionX: 0, marginBottom: 6 },
  issuerLine: { fontSize: 8, color: "#3A3630", marginTop: 1 },
  titleBlock: { alignItems: "flex-end" },
  title: { fontSize: 16, fontWeight: 700, letterSpacing: 1 },
  number: { fontSize: 10, marginTop: 2 },
  subtitle: { fontSize: 8, color: "#6B6660", marginTop: 2 },
  rule: { borderBottomWidth: 1, borderBottomColor: "#1A1A1A", marginBottom: 10 },
  partiesRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  box: { flex: 1, borderWidth: 1, borderColor: "#E8E4DD", borderRadius: 4, padding: 8 },
  boxLabel: { fontSize: 6.5, fontWeight: 700, textTransform: "uppercase", color: "#6B6660", marginBottom: 3 },
  boxTitle: { fontSize: 9, fontWeight: 700, marginBottom: 2 },
  boxLine: { fontSize: 8, color: "#3A3630", marginBottom: 1 },
  metaGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 10, borderTopWidth: 1, borderLeftWidth: 1, borderColor: "#E8E4DD" },
  metaCell: { width: "25%", padding: 5, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#E8E4DD" },
  metaLabel: { fontSize: 6, fontWeight: 700, textTransform: "uppercase", color: "#6B6660" },
  metaValue: { fontSize: 8, marginTop: 1 },
  thRow: { flexDirection: "row", backgroundColor: "#F4F1EC", borderBottomWidth: 1, borderBottomColor: "#1A1A1A", paddingVertical: 4 },
  tr: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#E8E4DD", paddingVertical: 4 },
  th: { fontSize: 6.5, fontWeight: 700, textTransform: "uppercase", color: "#6B6660", paddingHorizontal: 3 },
  td: { fontSize: 8, paddingHorizontal: 3 },
  tdDetail: { fontSize: 6.5, color: "#6B6660", paddingHorizontal: 3, marginTop: 1 },
  totals: { marginTop: 8, alignSelf: "flex-end", width: 240 },
  totalsRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 1.5 },
  totalsLabel: { color: "#6B6660" },
  grandRow: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "#1A1A1A", marginTop: 3, paddingTop: 3 },
  grand: { fontSize: 9.5, fontWeight: 700 },
  section: { marginTop: 10 },
  sectionTitle: { fontSize: 7, fontWeight: 700, textTransform: "uppercase", color: "#6B6660", marginBottom: 3 },
  sectionBody: { fontSize: 8, color: "#3A3630", lineHeight: 1.4 },
  bankBox: { marginTop: 10, borderWidth: 1, borderColor: "#E8E4DD", borderRadius: 4, padding: 8 },
  signRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 30 },
  signBlock: { width: "45%" },
  signLine: { borderTopWidth: 1, borderTopColor: "#1A1A1A", marginTop: 28, paddingTop: 3 },
  signLabel: { fontSize: 7, color: "#6B6660" },
  footer: { position: "absolute", bottom: 20, left: 32, right: 32, flexDirection: "row", justifyContent: "space-between", fontSize: 6.5, color: "#9A9488" },
  watermark: { position: "absolute", top: 330, left: 90, fontSize: 90, color: "#EFEAE2", transform: "rotate(-30deg)", fontWeight: 700 },
})

// Column widths (percent of the table)
const COLS = { n: "5%", desc: "37%", qty: "9%", uom: "7%", price: "13%", disc: "7%", tax: "7%", total: "15%" }

function Party({ label, party }: { label: string; party: PdfParty }) {
  return (
    <View style={styles.box}>
      <Text style={styles.boxLabel}>{label}</Text>
      <Text style={styles.boxTitle}>{party.name}</Text>
      {party.lines.filter(Boolean).map((line, i) => (
        <Text key={i} style={styles.boxLine}>
          {line}
        </Text>
      ))}
    </View>
  )
}

function CommercialDocument({ doc }: { doc: PdfDoc }) {
  const money = (n: number) => formatMoney(n, doc.currency, doc.locale)
  const meta = doc.meta.filter((m) => m.value)
  const sections = (doc.sections ?? []).filter((s) => s.body && s.body.trim())
  const t = doc.totals

  return (
    <Document title={`${doc.title} ${doc.number}`}>
      <Page size="A4" style={styles.page}>
        {doc.watermark && (
          <Text style={styles.watermark} fixed>
            {doc.watermark}
          </Text>
        )}

        <View style={styles.header}>
          <View style={{ maxWidth: "55%" }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
            {doc.logo && <Image src={doc.logo} style={styles.logo} />}
            <Text style={styles.issuerName}>{doc.issuer.name}</Text>
            {doc.issuer.lines.filter(Boolean).map((line, i) => (
              <Text key={i} style={styles.issuerLine}>
                {line}
              </Text>
            ))}
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.title}>{doc.title}</Text>
            <Text style={styles.number}>{doc.number}</Text>
            {doc.subtitle && <Text style={styles.subtitle}>{doc.subtitle}</Text>}
          </View>
        </View>
        <View style={styles.rule} />

        <View style={styles.partiesRow}>
          <Party label={doc.counterpartyLabel} party={doc.counterparty} />
          {doc.extraParty && <Party label={doc.extraParty.label} party={doc.extraParty.party} />}
        </View>

        {meta.length > 0 && (
          <View style={styles.metaGrid}>
            {meta.map((m) => (
              <View key={m.label} style={styles.metaCell}>
                <Text style={styles.metaLabel}>{m.label}</Text>
                <Text style={styles.metaValue}>{m.value}</Text>
              </View>
            ))}
          </View>
        )}

        {doc.lines && doc.lines.length > 0 && doc.quantityOnly && (
          <View>
            <View style={styles.thRow} fixed>
              <Text style={[styles.th, { width: "6%" }]}>#</Text>
              <Text style={[styles.th, { width: "64%" }]}>Description</Text>
              <Text style={[styles.th, { width: "15%", textAlign: "right" }]}>Qty</Text>
              <Text style={[styles.th, { width: "15%", paddingLeft: 8 }]}>Unit</Text>
            </View>
            {doc.lines.map((l, i) => (
              <View key={i} style={styles.tr} wrap={false}>
                <Text style={[styles.td, { width: "6%" }]}>{i + 1}</Text>
                <View style={{ width: "64%" }}>
                  <Text style={styles.td}>{l.description}</Text>
                  {l.detail && <Text style={styles.tdDetail}>{l.detail}</Text>}
                </View>
                <Text style={[styles.td, { width: "15%", textAlign: "right" }]}>{l.qty}</Text>
                <Text style={[styles.td, { width: "15%", paddingLeft: 8 }]}>{l.uom ?? ""}</Text>
              </View>
            ))}
          </View>
        )}

        {doc.lines && doc.lines.length > 0 && !doc.quantityOnly && (
          <View>
            <View style={styles.thRow} fixed>
              <Text style={[styles.th, { width: COLS.n }]}>#</Text>
              <Text style={[styles.th, { width: COLS.desc }]}>Description</Text>
              <Text style={[styles.th, { width: COLS.qty, textAlign: "right" }]}>Qty</Text>
              <Text style={[styles.th, { width: COLS.uom }]}>Unit</Text>
              <Text style={[styles.th, { width: COLS.price, textAlign: "right" }]}>Unit price</Text>
              <Text style={[styles.th, { width: COLS.disc, textAlign: "right" }]}>Disc.</Text>
              <Text style={[styles.th, { width: COLS.tax, textAlign: "right" }]}>Tax</Text>
              <Text style={[styles.th, { width: COLS.total, textAlign: "right" }]}>Amount</Text>
            </View>
            {doc.lines.map((l, i) => {
              const a = lineAmounts(l)
              return (
                <View key={i} style={styles.tr} wrap={false}>
                  <Text style={[styles.td, { width: COLS.n }]}>{i + 1}</Text>
                  <View style={{ width: COLS.desc }}>
                    <Text style={styles.td}>{l.description}</Text>
                    {l.detail && <Text style={styles.tdDetail}>{l.detail}</Text>}
                  </View>
                  <Text style={[styles.td, { width: COLS.qty, textAlign: "right" }]}>{l.qty}</Text>
                  <Text style={[styles.td, { width: COLS.uom }]}>{l.uom ?? ""}</Text>
                  <Text style={[styles.td, { width: COLS.price, textAlign: "right" }]}>{l.unitPrice.toFixed(2)}</Text>
                  <Text style={[styles.td, { width: COLS.disc, textAlign: "right" }]}>{l.discountPercent ? `${l.discountPercent}%` : ""}</Text>
                  <Text style={[styles.td, { width: COLS.tax, textAlign: "right" }]}>{l.taxRatePercent ? `${l.taxRatePercent}%` : ""}</Text>
                  <Text style={[styles.td, { width: COLS.total, textAlign: "right" }]}>{a.net.toFixed(2)}</Text>
                </View>
              )
            })}
          </View>
        )}

        {t && (
          <View style={styles.totals} wrap={false}>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Subtotal</Text>
              <Text>{money(t.subtotal)}</Text>
            </View>
            {t.discount > 0 && (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Discount</Text>
                <Text>-{money(t.discount)}</Text>
              </View>
            )}
            {t.taxBreakdown.map((b) => (
              <View key={b.ratePercent} style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>
                  Tax {b.ratePercent}% on {money(b.taxable)}
                </Text>
                <Text>{money(b.tax)}</Text>
              </View>
            ))}
            {t.shipping > 0 && (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Shipping & freight</Text>
                <Text>{money(t.shipping)}</Text>
              </View>
            )}
            <View style={styles.grandRow}>
              <Text style={styles.grand}>Total {doc.currency}</Text>
              <Text style={styles.grand}>{money(t.total)}</Text>
            </View>
            {doc.showWithholding && t.withholding > 0 && (
              <>
                <View style={styles.totalsRow}>
                  <Text style={styles.totalsLabel}>Withholding tax</Text>
                  <Text>-{money(t.withholding)}</Text>
                </View>
                <View style={styles.grandRow}>
                  <Text style={styles.grand}>Net payable</Text>
                  <Text style={styles.grand}>{money(t.payable)}</Text>
                </View>
              </>
            )}
            {doc.amountPaid !== undefined && doc.amountPaid > 0 && (
              <>
                <View style={styles.totalsRow}>
                  <Text style={styles.totalsLabel}>Paid</Text>
                  <Text>-{money(doc.amountPaid)}</Text>
                </View>
                <View style={styles.grandRow}>
                  <Text style={styles.grand}>Balance due</Text>
                  <Text style={styles.grand}>{money(t.total - doc.amountPaid)}</Text>
                </View>
              </>
            )}
          </View>
        )}

        {doc.bank && doc.bank.filter(Boolean).length > 0 && (
          <View style={styles.bankBox} wrap={false}>
            <Text style={styles.sectionTitle}>Payment details</Text>
            {doc.bank.filter(Boolean).map((line, i) => (
              <Text key={i} style={styles.boxLine}>
                {line}
              </Text>
            ))}
          </View>
        )}

        {sections.map((s) => (
          <View key={s.title} style={styles.section} wrap={(s.body ?? "").length > 600}>
            <Text style={styles.sectionTitle}>{s.title}</Text>
            <Text style={styles.sectionBody}>{s.body}</Text>
          </View>
        ))}

        {doc.signatures && doc.signatures.length > 0 && (
          <View style={styles.signRow} wrap={false}>
            {doc.signatures.map((sig) => (
              <View key={sig.label} style={styles.signBlock}>
                <View style={styles.signLine}>
                  <Text style={styles.signLabel}>{sig.label}</Text>
                  {sig.name && <Text>{sig.name}</Text>}
                  {sig.title && <Text style={styles.signLabel}>{sig.title}</Text>}
                  <Text style={styles.signLabel}>Date: ____________________</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={styles.footer} fixed>
          <Text>{doc.footer ?? doc.issuer.name}</Text>
          <Text render={({ pageNumber, totalPages }) => `${doc.number} · Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}

export async function buildCommercialPdf(doc: PdfDoc): Promise<Blob> {
  return pdf(<CommercialDocument doc={doc} />).toBlob()
}

/** Issuer block lines for the organization (letterhead). */
export function orgParty(org: {
  name: string
  legalName?: string | null
  address?: string | null
  city?: string | null
  postalCode?: string | null
  country?: string | null
  phone?: string | null
  email?: string | null
  website?: string | null
  taxId?: string | null
}): PdfParty {
  const cityLine = [org.postalCode, org.city].filter(Boolean).join(" ")
  return {
    name: org.legalName || org.name,
    lines: [
      org.address,
      [cityLine, org.country].filter(Boolean).join(", ") || null,
      [org.phone, org.email].filter(Boolean).join(" · ") || null,
      org.website,
      org.taxId ? `Tax / VAT ID: ${org.taxId}` : null,
    ],
  }
}

export function orgBankLines(org: {
  bankName?: string | null
  bankAccountName?: string | null
  bankAccountNumber?: string | null
  bankIban?: string | null
  bankSwiftCode?: string | null
  bankCountry?: string | null
}) {
  return [
    org.bankName ? `Bank: ${org.bankName}${org.bankCountry ? `, ${org.bankCountry}` : ""}` : null,
    org.bankAccountName ? `Account name: ${org.bankAccountName}` : null,
    org.bankAccountNumber ? `Account number: ${org.bankAccountNumber}` : null,
    org.bankIban ? `IBAN: ${org.bankIban}` : null,
    org.bankSwiftCode ? `SWIFT / BIC: ${org.bankSwiftCode}` : null,
  ]
}

export { formatDate }
