import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer"

// Same styling tokens as lib/trade-documents.tsx / lib/export-pdf.tsx, kept
// deliberately server-side only (renderToBuffer, not pdf().toBlob()) since
// this is generated inside an API route to attach to an outbound email —
// see lib/email.tsx's sendRfqInviteEmail().
const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 8, fontFamily: "Helvetica", color: "#1A1A1A" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 },
  brand: { fontSize: 11, fontWeight: 700, color: "#F5541D" },
  title: { fontSize: 15, fontWeight: 700, color: "#1A1A1A", textAlign: "right" },
  meta: { fontSize: 8, color: "#6B6660", textAlign: "right", marginTop: 2 },
  rule: { borderBottomWidth: 1, borderBottomColor: "#1A1A1A", marginBottom: 10 },
  box: { borderWidth: 1, borderColor: "#E8E4DD", borderRadius: 4, padding: 8, marginBottom: 10 },
  boxLabel: { fontSize: 7, fontWeight: 700, textTransform: "uppercase", color: "#6B6660", marginBottom: 4 },
  boxLine: { fontSize: 8, color: "#3A3630", marginBottom: 1 },
  metaGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 10, borderWidth: 1, borderColor: "#E8E4DD", borderRadius: 4 },
  metaCell: { width: "33.33%", padding: 6, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#E8E4DD" },
  metaCellLabel: { fontSize: 6.5, fontWeight: 700, textTransform: "uppercase", color: "#6B6660" },
  metaCellValue: { fontSize: 8, marginTop: 1 },
  tableHeaderRow: { flexDirection: "row", backgroundColor: "#F4F1EC", borderBottomWidth: 1, borderBottomColor: "#1A1A1A", paddingVertical: 5 },
  tableRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#E8E4DD", paddingVertical: 5 },
  th: { fontSize: 6.5, fontWeight: 700, textTransform: "uppercase", color: "#6B6660", paddingHorizontal: 4 },
  td: { fontSize: 8, paddingHorizontal: 4 },
  footerNote: { fontSize: 7.5, color: "#6B6660", marginTop: 16, lineHeight: 1.4 },
  linkBlock: { marginTop: 10, borderWidth: 1, borderColor: "#F5541D", borderRadius: 4, padding: 8, backgroundColor: "#FDE9E0" },
  linkText: { fontSize: 8, color: "#C7420F", fontWeight: 700 },
})

export interface RfqPdfLine {
  description: string
  specification: string | null
  qty: string
  uom: string
}

export interface RfqPdfData {
  title: string
  dueDate: string | null
  deliveryLocation: string | null
  requiredDeliveryDate: string | null
  paymentTermsRequested: string | null
  incoterm: string | null
  quotationValidityDays: number | null
  orgName: string
  orgAddress: string | null
  orgEmail: string | null
  orgPhone: string | null
  lines: RfqPdfLine[]
  supplierName: string
  publicUrl: string
}

function fmtDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString() : "—"
}

function RfqDocument({ rfq }: { rfq: RfqPdfData }) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>{rfq.orgName}</Text>
            {rfq.orgAddress && <Text style={styles.boxLine}>{rfq.orgAddress}</Text>}
            {rfq.orgEmail && <Text style={styles.boxLine}>{rfq.orgEmail}</Text>}
            {rfq.orgPhone && <Text style={styles.boxLine}>{rfq.orgPhone}</Text>}
          </View>
          <View>
            <Text style={styles.title}>REQUEST FOR QUOTATION</Text>
            <Text style={styles.meta}>{rfq.title}</Text>
          </View>
        </View>
        <View style={styles.rule} />

        <View style={styles.box}>
          <Text style={styles.boxLabel}>Addressed to</Text>
          <Text style={styles.boxLine}>{rfq.supplierName}</Text>
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaCell}>
            <Text style={styles.metaCellLabel}>Quotation due date</Text>
            <Text style={styles.metaCellValue}>{fmtDate(rfq.dueDate)}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaCellLabel}>Delivery location</Text>
            <Text style={styles.metaCellValue}>{rfq.deliveryLocation ?? "—"}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaCellLabel}>Required delivery date</Text>
            <Text style={styles.metaCellValue}>{fmtDate(rfq.requiredDeliveryDate)}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaCellLabel}>Payment terms requested</Text>
            <Text style={styles.metaCellValue}>{rfq.paymentTermsRequested ?? "—"}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaCellLabel}>Incoterm</Text>
            <Text style={styles.metaCellValue}>{rfq.incoterm ?? "—"}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaCellLabel}>Quotation validity required</Text>
            <Text style={styles.metaCellValue}>{rfq.quotationValidityDays != null ? `${rfq.quotationValidityDays} days` : "—"}</Text>
          </View>
        </View>

        <View style={styles.tableHeaderRow}>
          <Text style={[styles.th, { width: "40%" }]}>Description</Text>
          <Text style={[styles.th, { width: "30%" }]}>Specification</Text>
          <Text style={[styles.th, { width: "15%" }]}>Qty</Text>
          <Text style={[styles.th, { width: "15%" }]}>UOM</Text>
        </View>
        {rfq.lines.map((line, i) => (
          <View style={styles.tableRow} key={i}>
            <Text style={[styles.td, { width: "40%" }]}>{line.description}</Text>
            <Text style={[styles.td, { width: "30%" }]}>{line.specification ?? "—"}</Text>
            <Text style={[styles.td, { width: "15%" }]}>{line.qty}</Text>
            <Text style={[styles.td, { width: "15%" }]}>{line.uom}</Text>
          </View>
        ))}

        <View style={styles.linkBlock}>
          <Text style={styles.linkText}>Submit your quotation online: {rfq.publicUrl}</Text>
        </View>

        <Text style={styles.footerNote}>
          Please submit your quotation for the above items using the link shown. Quote your unit price, lead time, and minimum order
          quantity for each line. This document is generated for your reference — the online form is the official channel for
          submitting your response.
        </Text>
      </Page>
    </Document>
  )
}

export async function buildRfqPdfBuffer(rfq: RfqPdfData): Promise<Buffer> {
  return renderToBuffer(<RfqDocument rfq={rfq} />)
}
