import { Document, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer"

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 9, fontFamily: "Helvetica" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  brand: { fontSize: 12, fontWeight: 700, color: "#F5541D" },
  title: { fontSize: 14, fontWeight: 700, color: "#1A1A1A" },
  meta: { fontSize: 8, color: "#6B6660", marginBottom: 16 },
  rule: { borderBottomWidth: 1, borderBottomColor: "#E8E4DD", marginBottom: 12 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#E8E4DD", paddingVertical: 6 },
  headerRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#1A1A1A", paddingBottom: 6, marginBottom: 2 },
  cell: { flex: 1, paddingRight: 6 },
  headerCell: { flex: 1, paddingRight: 6, fontWeight: 700, textTransform: "uppercase", fontSize: 7, color: "#6B6660" },
})

interface ListPdfColumn {
  key: string
  label: string
}

function ListPdfDocument({ title, columns, rows }: { title: string; columns: ListPdfColumn[]; rows: Record<string, unknown>[] }) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.brand}>Global Supply Chain Cloud</Text>
          <Text style={styles.title}>{title}</Text>
        </View>
        <Text style={styles.meta}>Generated {new Date().toLocaleString()}</Text>
        <View style={styles.rule} />

        <View style={styles.headerRow}>
          {columns.map((col) => (
            <Text key={col.key} style={styles.headerCell}>
              {col.label}
            </Text>
          ))}
        </View>

        {rows.map((row, i) => (
          <View key={i} style={styles.row}>
            {columns.map((col) => (
              <Text key={col.key} style={styles.cell}>
                {String(row[col.key] ?? "")}
              </Text>
            ))}
          </View>
        ))}
      </Page>
    </Document>
  )
}

/** Generates a simple tabular PDF client-side and triggers a browser download. */
export async function exportToPdf(title: string, columns: ListPdfColumn[], rows: Record<string, unknown>[], filename: string) {
  const blob = await pdf(<ListPdfDocument title={title} columns={columns} rows={rows} />).toBlob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`
  link.click()
  URL.revokeObjectURL(url)
}
