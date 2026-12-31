/**
 * Pure completeness/consistency validation for a customs declaration — the
 * ✓/⚠/✕ checklist shown in the UI while filling the form, and the
 * authoritative gate `POST /submit` runs server-side before allowing
 * submission. Deliberately separate from the zod schema in
 * lib/validations/customs.ts: zod validates *shape* on the wire (is this a
 * string, is this required), this validates *completeness and cross-field
 * consistency* against the customs-specific checklist from the brief. Keep
 * these two concerns separate rather than duplicating rules across both.
 */

export type ValidationSeverity = "error" | "warning"

export interface ValidationItem {
  code: string
  severity: ValidationSeverity
  section: string
  field?: string
  message: string
}

export interface ValidationLineInput {
  description: string
  hsCode: string | null
  countryOfOrigin: string | null
  numberOfPackages: number | null
  netWeightKg: number | null
  grossWeightKg: number | null
  qty: number
  invoiceValue: number | null
  invoiceCurrency: string | null
  exchangeRate: number | null
}

export interface ValidationDeclarationInput {
  declarationType: string
  exporterName: string | null
  exporterSupplierId: string | null
  consigneeName: string | null
  declarantName: string | null
  declarantAgentId: string | null
  declarantRepresentationType: string | null
  countryOfOrigin: string | null
  countryOfDestination: string | null
  countryOfExport: string | null
  modeOfTransport: string | null
  vehicleRegistration: string | null
  vesselName: string | null
  flightNumber: string | null
  invoiceCurrency: string | null
  declarationCurrency: string | null
  exchangeRate: number | null
  invoiceAmount: number | null
  lines: ValidationLineInput[]
  attachedDocumentTypes: string[]
  expiredPermitLabels: string[]
}

const HS_CODE_PATTERN = /^\d{4}(\.?\d{2}){1,4}$/

function requireField(value: string | null | undefined, section: string, field: string, message: string): ValidationItem | null {
  if (value && value.trim().length > 0) return null
  return { code: `missing_${field}`, severity: "error", section, field, message }
}

/** Mandatory-document sets by declaration type — a minimal, sensible baseline; orgs can attach more, but these are the ones that block submission if absent. */
const MANDATORY_DOCUMENTS: Record<string, string[]> = {
  IMPORT: ["commercial_invoice", "bill_of_lading"],
  EXPORT: ["commercial_invoice"],
  TRANSIT: ["bill_of_lading"],
}

export function validateDeclaration(input: ValidationDeclarationInput): { items: ValidationItem[]; canSubmit: boolean } {
  const items: ValidationItem[] = []
  const push = (item: ValidationItem | null) => {
    if (item) items.push(item)
  }

  // Parties
  if (!input.exporterName && !input.exporterSupplierId) {
    push({ code: "missing_exporter", severity: "error", section: "Exporter", message: "Select or enter an exporter" })
  }
  push(requireField(input.consigneeName, "Consignee", "consigneeName", "Consignee name is required"))
  if (!input.declarantName && !input.declarantAgentId && input.declarantRepresentationType !== "SELF") {
    push({ code: "missing_declarant", severity: "error", section: "Declarant", message: "Select a declarant/agent, or set representation type to Self" })
  }

  // Origin / destination
  push(requireField(input.countryOfOrigin, "Route", "countryOfOrigin", "Country of origin is required"))
  if (input.declarationType !== "TRANSIT") {
    push(requireField(input.countryOfDestination, "Route", "countryOfDestination", "Country of destination is required"))
  }
  if (input.declarationType === "EXPORT") {
    push(requireField(input.countryOfExport, "Route", "countryOfExport", "Country of export is required"))
  }

  // Transport — mode-conditional
  if (!input.modeOfTransport) {
    push({ code: "missing_mode", severity: "error", section: "Transport", field: "modeOfTransport", message: "Mode of transport is required" })
  } else if (input.modeOfTransport === "road" && !input.vehicleRegistration) {
    push({ code: "missing_vehicle", severity: "warning", section: "Transport", field: "vehicleRegistration", message: "Vehicle registration is recommended for road shipments" })
  } else if (input.modeOfTransport === "sea" && !input.vesselName) {
    push({ code: "missing_vessel", severity: "warning", section: "Transport", field: "vesselName", message: "Vessel name is recommended for sea shipments" })
  } else if (input.modeOfTransport === "air" && !input.flightNumber) {
    push({ code: "missing_flight", severity: "warning", section: "Transport", field: "flightNumber", message: "Flight number is recommended for air shipments" })
  }

  // Currency consistency
  if (input.invoiceCurrency && input.declarationCurrency && input.invoiceCurrency !== input.declarationCurrency && !input.exchangeRate) {
    push({ code: "missing_exchange_rate", severity: "error", section: "Valuation", field: "exchangeRate", message: "Exchange rate is required when invoice and declaration currencies differ" })
  }

  // Goods lines
  if (input.lines.length === 0) {
    push({ code: "no_lines", severity: "error", section: "Goods", message: "Add at least one goods item" })
  }

  const currenciesSeen = new Set<string>()
  input.lines.forEach((line, i) => {
    const label = `Item ${i + 1}`
    if (!line.description) push({ code: `line_${i}_description`, severity: "error", section: "Goods", field: `lines.${i}.description`, message: `${label}: description is required` })
    if (!line.hsCode) {
      push({ code: `line_${i}_hscode`, severity: "error", section: "Goods", field: `lines.${i}.hsCode`, message: `${label}: HS code is required` })
    } else if (!HS_CODE_PATTERN.test(line.hsCode.trim())) {
      push({ code: `line_${i}_hscode_format`, severity: "warning", section: "Goods", field: `lines.${i}.hsCode`, message: `${label}: HS code "${line.hsCode}" doesn't look like a valid format` })
    }
    if (!line.countryOfOrigin) push({ code: `line_${i}_origin`, severity: "error", section: "Goods", field: `lines.${i}.countryOfOrigin`, message: `${label}: country of origin is required` })
    if (!line.numberOfPackages) push({ code: `line_${i}_packages`, severity: "warning", section: "Goods", field: `lines.${i}.numberOfPackages`, message: `${label}: number of packages not set` })
    if (!line.netWeightKg && !line.grossWeightKg) push({ code: `line_${i}_weight`, severity: "error", section: "Goods", field: `lines.${i}.netWeightKg`, message: `${label}: net or gross weight is required` })
    if (line.qty <= 0) push({ code: `line_${i}_qty`, severity: "error", section: "Goods", field: `lines.${i}.qty`, message: `${label}: quantity must be positive` })
    if (line.invoiceValue == null || line.invoiceValue <= 0) push({ code: `line_${i}_value`, severity: "error", section: "Goods", field: `lines.${i}.invoiceValue`, message: `${label}: invoice value is required` })
    if (line.invoiceCurrency) currenciesSeen.add(line.invoiceCurrency)
  })
  if (currenciesSeen.size > 1) {
    push({ code: "mixed_currencies", severity: "warning", section: "Goods", message: `Goods items use ${currenciesSeen.size} different currencies (${[...currenciesSeen].join(", ")}) — confirm each has the right exchange rate` })
  }

  // Documents
  const mandatory = MANDATORY_DOCUMENTS[input.declarationType] ?? []
  for (const docType of mandatory) {
    if (!input.attachedDocumentTypes.includes(docType)) {
      push({ code: `missing_document_${docType}`, severity: "error", section: "Documents", message: `${docType.replaceAll("_", " ")} is required for ${input.declarationType.toLowerCase()} declarations` })
    }
  }
  for (const label of input.expiredPermitLabels) {
    push({ code: `expired_permit_${label}`, severity: "warning", section: "Documents", message: `Attached permit "${label}" is expired or expiring soon` })
  }

  const canSubmit = !items.some((i) => i.severity === "error")
  return { items, canSubmit }
}
