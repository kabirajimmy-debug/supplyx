import type { ReactNode } from "react"

import type { CustomsDeclarationDetail, CustomsDeclarationLineDetail } from "@/hooks/use-customs-declarations"
import { StatusBadge, type StatusTone } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"

/** Read-only, per-topic display sections for a customs declaration's detail page — mirrors components/logistics/shipment-detail-sections.tsx. */

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{label}</p>
      <p className="text-sm text-ink">{value ?? "—"}</p>
    </div>
  )
}

function PartyBox({ title, fields }: { title: string; fields: { label: string; value: ReactNode }[] }) {
  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <p className="text-sm font-semibold text-ink">{title}</p>
      <div className="space-y-2">
        {fields.map((f) => (
          <Field key={f.label} label={f.label} value={f.value} />
        ))}
      </div>
    </div>
  )
}

export function DeclarationPartiesSection({ declaration }: { declaration: CustomsDeclarationDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Parties</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-3">
        <PartyBox
          title="Exporter"
          fields={[
            { label: "Name", value: declaration.exporterSupplier?.name ?? declaration.exporterName },
            { label: "Address", value: declaration.exporterAddress },
            { label: "City", value: declaration.exporterCity },
            { label: "Country", value: declaration.exporterCountry },
            { label: "Tax ID", value: declaration.exporterTaxId },
            { label: "Contact", value: declaration.exporterContact },
          ]}
        />
        <PartyBox
          title="Consignee"
          fields={[
            { label: "Name", value: declaration.consigneeName },
            { label: "Address", value: declaration.consigneeAddress },
            { label: "City", value: declaration.consigneeCity },
            { label: "Country", value: declaration.consigneeCountry },
            { label: "Tax ID", value: declaration.consigneeTaxId },
            { label: "Contact", value: declaration.consigneeContact },
          ]}
        />
        <PartyBox
          title="Declarant"
          fields={[
            { label: "Name", value: declaration.declarantAgent?.name ?? declaration.declarantName },
            { label: "Address", value: declaration.declarantAddress },
            { label: "Tax ID", value: declaration.declarantTaxId },
            { label: "Representation", value: declaration.declarantRepresentationType },
            { label: "License number", value: declaration.declarantLicenseNumber },
            { label: "Declared at", value: declaration.declarationPlace },
          ]}
        />
      </CardContent>
    </Card>
  )
}

export function DeclarationRouteSection({ declaration }: { declaration: CustomsDeclarationDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Route</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-3">
        <Field label="Country of origin" value={declaration.countryOfOrigin} />
        <Field label="Country of export" value={declaration.countryOfExport} />
        <Field label="Country of destination" value={declaration.countryOfDestination} />
        <Field label="Office of entry" value={declaration.officeOfEntry} />
        <Field
          label="Office of destination"
          value={
            declaration.officeOfDestination
              ? `${declaration.officeOfDestination}${declaration.officeOfDestinationCode ? ` (${declaration.officeOfDestinationCode})` : ""}`
              : null
          }
        />
        <Field label="Border crossing" value={declaration.borderCrossing} />
        <Field label="Port of loading" value={declaration.portOfLoading} />
        <Field label="Port of discharge" value={declaration.portOfDischarge} />
        <Field label="Place of loading" value={declaration.placeOfLoading} />
        <Field label="Place of unloading" value={declaration.placeOfUnloading} />
        <Field label="Customs procedure code" value={declaration.customsProcedureCode} />
        <Field label="Previous document reference" value={declaration.previousDocumentReference} />
      </CardContent>
    </Card>
  )
}

export function DeclarationTransportSection({ declaration }: { declaration: CustomsDeclarationDetail }) {
  const mode = declaration.modeOfTransport

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Transport</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-3">
        <Field label="Mode of transport" value={mode ? mode.toUpperCase() : null} />
        <Field label="Inland mode" value={declaration.inlandModeOfTransport} />
        <Field label="Carrier" value={declaration.transporterCarrier?.name} />

        {mode === "road" && (
          <>
            <Field label="Vehicle registration" value={declaration.vehicleRegistration} />
            <Field label="Trailer number" value={declaration.trailerNumber} />
            <Field label="Driver name" value={declaration.driverName} />
            <Field label="Driver ID number" value={declaration.driverIdNumber} />
            <Field label="Transport nationality" value={declaration.transportNationality} />
            <Field label="CMR number" value={declaration.cmrNumber} />
          </>
        )}

        {mode === "sea" && (
          <>
            <Field label="Vessel name" value={declaration.vesselName} />
            <Field label="Voyage number" value={declaration.voyageNumber} />
            <Field label="Master B/L number" value={declaration.masterBlNumber} />
            <Field label="House B/L number" value={declaration.houseBlNumber} />
            <Field label="Container numbers" value={declaration.containerNumbers} />
            <Field label="Seal numbers" value={declaration.sealNumbers} />
          </>
        )}

        {mode === "air" && (
          <>
            <Field label="Flight number" value={declaration.flightNumber} />
            <Field label="Air waybill number" value={declaration.airWaybillNumber} />
          </>
        )}

        {mode === "rail" && (
          <>
            <Field label="Container numbers" value={declaration.containerNumbers} />
            <Field label="Seal numbers" value={declaration.sealNumbers} />
          </>
        )}
      </CardContent>
    </Card>
  )
}

export function DeclarationGoodsSection({ declaration }: { declaration: CustomsDeclarationDetail }) {
  const columns: SheetColumn<CustomsDeclarationLineDetail>[] = [
    { key: "itemNumber", label: "Item #", render: (l) => l.itemNumber },
    { key: "description", label: "Description" },
    { key: "hsCode", label: "HS Code", render: (l) => l.hsCode ?? "—" },
    { key: "qty", label: "Qty / Unit", align: "right", render: (l) => `${l.qty} ${l.unit}` },
    { key: "weight", label: "Weight (kg)", align: "right", render: (l) => l.grossWeightKg ?? l.netWeightKg ?? "—" },
    { key: "customsValue", label: "Customs value", align: "right", render: (l) => l.customsValue ?? l.invoiceValue ?? "—" },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Goods items</CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        {declaration.lines.length === 0 ? (
          <p className="text-sm text-ink-faint">No goods items recorded.</p>
        ) : (
          <SheetTable columns={columns} rows={declaration.lines} getRowKey={(l) => l.id} />
        )}
      </CardContent>
    </Card>
  )
}

export function DeclarationFinancialSection({ declaration }: { declaration: CustomsDeclarationDetail }) {
  const hasAssessedTotals = !!declaration.assessedAt

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Financial</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Invoice number" value={declaration.invoiceNumber} />
          <Field label="Invoice date" value={declaration.invoiceDate ? new Date(declaration.invoiceDate).toLocaleDateString() : null} />
          <Field label="Invoice amount" value={declaration.invoiceAmount ? `${declaration.invoiceCurrency ?? ""} ${declaration.invoiceAmount}`.trim() : null} />
          <Field label="Declaration currency" value={declaration.declarationCurrency} />
          <Field label="Exchange rate" value={declaration.exchangeRate} />
          <Field label="Incoterm" value={declaration.incoterm ? `${declaration.incoterm}${declaration.incotermLocation ? ` — ${declaration.incotermLocation}` : ""}` : null} />
          <Field label="Freight" value={declaration.freightAmount} />
          <Field label="Insurance" value={declaration.insuranceAmount} />
          <Field label="Other charges" value={declaration.otherChargesAmount} />
          <Field label="Apportionment basis" value={declaration.apportionmentBasis} />
          <Field label="Nature of transaction" value={declaration.natureOfTransaction} />
        </div>

        {hasAssessedTotals && (
          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">Assessed totals</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Total customs value" value={declaration.totalCustomsValue} />
              <Field label="Total duty" value={declaration.totalDuty} />
              <Field label="Total VAT" value={declaration.totalVat} />
              <Field label="Total excise" value={declaration.totalExcise} />
              <Field label="Total other levies" value={declaration.totalOtherLevies} />
              <Field label="Total taxes" value={declaration.totalTaxes} />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

const PAYMENT_STATUS_TONE: Record<string, StatusTone> = {
  UNASSESSED: "faint",
  ASSESSED: "info",
  AWAITING_PAYMENT: "warning",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  HELD: "danger",
  RELEASED: "success",
}

export function DeclarationAccountingSection({ declaration }: { declaration: CustomsDeclarationDetail }) {
  const paymentTone = PAYMENT_STATUS_TONE[declaration.paymentStatus] ?? "faint"

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Accounting</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold tracking-wide text-ink-muted uppercase">Payment status</span>
          <StatusBadge label={declaration.paymentStatus.replaceAll("_", " ")} tone={paymentTone} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Payment mode" value={declaration.paymentMode} />
          <Field label="Bank name" value={declaration.bankName} />
          <Field label="Payment reference" value={declaration.paymentReference} />
          <Field label="Assessment number" value={declaration.assessmentNumber} />
          <Field label="Receipt number" value={declaration.receiptNumber} />
          <Field label="Guarantee" value={declaration.guarantee} />
          <Field label="Guarantee reference" value={declaration.guaranteeReference} />
          <Field label="Total fees" value={declaration.totalFees} />
          <Field label="Paid amount" value={declaration.paidAmount} />
          <Field label="Paid at" value={declaration.paidAt ? new Date(declaration.paidAt).toLocaleString() : null} />
        </div>
      </CardContent>
    </Card>
  )
}
