"use client"

import { useState } from "react"
import { useForm, useFieldArray, type Control, type FieldPath, type UseFormSetValue } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2, ChevronDown, ChevronUp } from "lucide-react"

import {
  customsDeclarationSchema,
  CUSTOMS_DECLARATION_TYPES,
  DECLARANT_REPRESENTATION_TYPES,
  type CustomsDeclarationInput,
} from "@/lib/validations/customs"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateCustomsDeclaration, useUpdateCustomsDeclaration, type CustomsDeclarationDetail, type CustomsDeclarationLineDetail } from "@/hooks/use-customs-declarations"
import { useSuppliersOptions } from "@/hooks/use-suppliers"
import { useCarrierOptions } from "@/hooks/use-carriers"
import { useShipments } from "@/hooks/use-shipments"
import { useProductsOptions, type ProductListItem } from "@/hooks/use-products"
import { useHsCodesOptions, type HsCode, type HsCodeLookupResult } from "@/hooks/use-hs-codes"
import { HsCodeInput } from "@/components/logistics/hs-code-input"

type LineInput = CustomsDeclarationInput["lines"][number]

function emptyLine(itemNumber: number): LineInput {
  return {
    itemNumber,
    productId: "",
    poLineId: "",
    shipmentCargoLineId: "",
    description: "",
    marksAndNumbers: "",
    packageType: "",
    numberOfPackages: undefined,
    containerNumber: "",
    hsCode: "",
    hsDescription: "",
    countryOfOrigin: "",
    countryOfExport: "",
    qty: 1,
    unit: "PCS",
    grossWeightKg: undefined,
    netWeightKg: undefined,
    volumeCbm: undefined,
    supplementaryQty: undefined,
    supplementaryUnit: "",
    dangerousGoods: false,
    procedureCode: "",
    preferenceCode: "",
    quotaCode: "",
    previousDocumentRef: "",
    supportingDocumentRef: "",
    permitReference: "",
    requiredPermits: "",
    importRestrictions: "",
    incoterm: "",
    invoiceValue: undefined,
    invoiceCurrency: "",
    exchangeRate: undefined,
    dutyRatePercent: undefined,
    vatRatePercent: undefined,
    exciseRatePercent: undefined,
    otherLevyRatePercent: undefined,
    otherLevyLabel: "",
  }
}

const num = (v: string | number | null | undefined) => (v == null || v === "" ? undefined : Number(v))
const str = (v: string | null | undefined) => v ?? ""

/** Converts an existing declaration line (Decimal-as-string wire shape) back into the form's edit shape. */
function lineToFormValues(line: CustomsDeclarationLineDetail): LineInput {
  return {
    itemNumber: line.itemNumber,
    productId: str(line.productId),
    poLineId: str(line.poLineId),
    shipmentCargoLineId: str(line.shipmentCargoLineId),
    description: line.description,
    marksAndNumbers: str(line.marksAndNumbers),
    packageType: str(line.packageType),
    numberOfPackages: line.numberOfPackages ?? undefined,
    containerNumber: str(line.containerNumber),
    hsCode: str(line.hsCode),
    hsDescription: str(line.hsDescription),
    countryOfOrigin: str(line.countryOfOrigin),
    countryOfExport: str(line.countryOfExport),
    qty: Number(line.qty),
    unit: line.unit,
    grossWeightKg: num(line.grossWeightKg),
    netWeightKg: num(line.netWeightKg),
    volumeCbm: num(line.volumeCbm),
    supplementaryQty: num(line.supplementaryQty),
    supplementaryUnit: str(line.supplementaryUnit),
    dangerousGoods: line.dangerousGoods,
    procedureCode: str(line.procedureCode),
    preferenceCode: str(line.preferenceCode),
    quotaCode: str(line.quotaCode),
    previousDocumentRef: str(line.previousDocumentRef),
    supportingDocumentRef: str(line.supportingDocumentRef),
    permitReference: str(line.permitReference),
    requiredPermits: str(line.requiredPermits),
    importRestrictions: str(line.importRestrictions),
    incoterm: str(line.incoterm),
    invoiceValue: num(line.invoiceValue),
    invoiceCurrency: str(line.invoiceCurrency),
    exchangeRate: num(line.exchangeRate),
    dutyRatePercent: num(line.dutyRatePercent),
    vatRatePercent: num(line.vatRatePercent),
    exciseRatePercent: num(line.exciseRatePercent),
    otherLevyRatePercent: num(line.otherLevyRatePercent),
    otherLevyLabel: str(line.otherLevyLabel),
  }
}

/** Converts a full existing declaration back into the form's edit shape, for the DRAFT/DOCUMENTS_ATTACHED/VALIDATED edit path. */
function declarationToFormValues(d: CustomsDeclarationDetail): CustomsDeclarationInput {
  return {
    declarationType: d.declarationType as CustomsDeclarationInput["declarationType"],
    declarationModel: str(d.declarationModel),
    shipmentId: str(d.shipmentId),

    officeOfDestination: str(d.officeOfDestination),
    officeOfDestinationCode: str(d.officeOfDestinationCode),
    officeOfEntry: str(d.officeOfEntry),
    borderCrossing: str(d.borderCrossing),
    portOfLoading: str(d.portOfLoading),
    portOfDischarge: str(d.portOfDischarge),
    placeOfLoading: str(d.placeOfLoading),
    placeOfUnloading: str(d.placeOfUnloading),
    countryOfExport: str(d.countryOfExport),
    countryOfOrigin: str(d.countryOfOrigin),
    countryOfDestination: str(d.countryOfDestination),
    customsProcedureCode: str(d.customsProcedureCode),
    previousDocumentReference: str(d.previousDocumentReference),

    exporterSupplierId: str(d.exporterSupplierId),
    exporterName: str(d.exporterName),
    exporterAddress: str(d.exporterAddress),
    exporterCity: str(d.exporterCity),
    exporterCountry: str(d.exporterCountry),
    exporterTaxId: str(d.exporterTaxId),
    exporterContact: str(d.exporterContact),

    consigneeName: str(d.consigneeName),
    consigneeAddress: str(d.consigneeAddress),
    consigneeCity: str(d.consigneeCity),
    consigneeCountry: str(d.consigneeCountry),
    consigneeTaxId: str(d.consigneeTaxId),
    consigneeContact: str(d.consigneeContact),

    declarantAgentId: str(d.declarantAgentId),
    declarantName: str(d.declarantName),
    declarantAddress: str(d.declarantAddress),
    declarantTaxId: str(d.declarantTaxId),
    declarantRepresentationType: (d.declarantRepresentationType as CustomsDeclarationInput["declarantRepresentationType"]) ?? "SELF",
    declarantLicenseNumber: str(d.declarantLicenseNumber),
    declarationPlace: str(d.declarationPlace),
    declarationDate: d.declarationDate ? d.declarationDate.slice(0, 10) : "",

    modeOfTransport: (d.modeOfTransport as CustomsDeclarationInput["modeOfTransport"]) ?? "",
    inlandModeOfTransport: str(d.inlandModeOfTransport),
    vehicleRegistration: str(d.vehicleRegistration),
    trailerNumber: str(d.trailerNumber),
    driverName: str(d.driverName),
    driverIdNumber: str(d.driverIdNumber),
    transportNationality: str(d.transportNationality),
    vesselName: str(d.vesselName),
    voyageNumber: str(d.voyageNumber),
    flightNumber: str(d.flightNumber),
    masterBlNumber: str(d.masterBlNumber),
    houseBlNumber: str(d.houseBlNumber),
    airWaybillNumber: str(d.airWaybillNumber),
    cmrNumber: str(d.cmrNumber),
    containerNumbers: str(d.containerNumbers),
    sealNumbers: str(d.sealNumbers),
    transporterCarrierId: str(d.transporterCarrierId),

    incoterm: str(d.incoterm),
    incotermLocation: str(d.incotermLocation),
    natureOfTransaction: str(d.natureOfTransaction),
    invoiceNumber: str(d.invoiceNumber),
    invoiceDate: d.invoiceDate ? d.invoiceDate.slice(0, 10) : "",
    invoiceCurrency: str(d.invoiceCurrency),
    invoiceAmount: num(d.invoiceAmount),
    declarationCurrency: str(d.declarationCurrency),
    exchangeRate: num(d.exchangeRate),
    freightAmount: num(d.freightAmount),
    insuranceAmount: num(d.insuranceAmount),
    otherChargesAmount: num(d.otherChargesAmount),
    apportionmentBasis: (d.apportionmentBasis as CustomsDeclarationInput["apportionmentBasis"]) ?? "VALUE",

    poId: str(d.poId),
    notes: str(d.notes),

    lines: d.lines.length > 0 ? d.lines.map(lineToFormValues) : [emptyLine(1)],
  }
}

/** Plain text input bound to any string-valued path of the declaration form. */
function TextField({
  control,
  name,
  label,
  placeholder,
  type = "text",
  className,
}: {
  control: Control<CustomsDeclarationInput>
  name: FieldPath<CustomsDeclarationInput>
  label: string
  placeholder?: string
  type?: string
  className?: string
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const value = typeof field.value === "string" ? field.value : ""
        return (
          <FormItem className={className}>
            <FormLabel>{label}</FormLabel>
            <FormControl>
              <Input type={type} placeholder={placeholder} {...field} value={value} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )
      }}
    />
  )
}

/** Numeric input bound to any number-valued path of the declaration form — converts to Number on change. */
function NumberField({
  control,
  name,
  label,
  placeholder,
  step,
  className,
}: {
  control: Control<CustomsDeclarationInput>
  name: FieldPath<CustomsDeclarationInput>
  label: string
  placeholder?: string
  step?: string
  className?: string
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const value = typeof field.value === "number" ? field.value : ""
        return (
          <FormItem className={className}>
            <FormLabel>{label}</FormLabel>
            <FormControl>
              <Input
                type="number"
                step={step}
                placeholder={placeholder}
                {...field}
                value={value}
                onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )
      }}
    />
  )
}

/** Select bound to any string-valued path, with a "none" sentinel mapped to "". */
function SelectField({
  control,
  name,
  label,
  options,
  placeholder = "Select...",
  allowNone = true,
  className,
}: {
  control: Control<CustomsDeclarationInput>
  name: FieldPath<CustomsDeclarationInput>
  label: string
  options: readonly { value: string; label: string }[]
  placeholder?: string
  allowNone?: boolean
  className?: string
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const value = typeof field.value === "string" && field.value ? field.value : "__none"
        return (
          <FormItem className={className}>
            <FormLabel>{label}</FormLabel>
            <Select value={value} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
              <FormControl>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={placeholder} />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {allowNone && <SelectItem value="__none">{placeholder}</SelectItem>}
                {options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )
      }}
    />
  )
}

const MODE_OPTIONS = [
  { value: "sea", label: "Sea" },
  { value: "air", label: "Air" },
  { value: "road", label: "Road" },
  { value: "rail", label: "Rail" },
] as const

const APPORTIONMENT_OPTIONS = [
  { value: "VALUE", label: "Value" },
  { value: "WEIGHT", label: "Weight" },
] as const

function titleCase(s: string) {
  return s.charAt(0) + s.slice(1).toLowerCase()
}

function DeclarationLineFields({
  control,
  setValue,
  index,
  onRemove,
  canRemove,
  products,
  hsCodes,
}: {
  control: Control<CustomsDeclarationInput>
  setValue: UseFormSetValue<CustomsDeclarationInput>
  index: number
  onRemove: () => void
  canRemove: boolean
  products: ProductListItem[]
  hsCodes: HsCode[]
}) {
  const [expanded, setExpanded] = useState(false)

  function handleProductChange(v: string | null) {
    const productId = !v || v === "__none" ? "" : v
    setValue(`lines.${index}.productId`, productId)
    const product = products.find((p) => p.id === productId)
    if (product) {
      setValue(`lines.${index}.description`, product.name)
      if (product.hsCode) setValue(`lines.${index}.hsCode`, product.hsCode)
      if (product.countryOfOrigin) setValue(`lines.${index}.countryOfOrigin`, product.countryOfOrigin)
      if (product.weightKg) setValue(`lines.${index}.netWeightKg`, Number(product.weightKg))
      if (product.uom) setValue(`lines.${index}.unit`, product.uom)
    }
  }

  function handleHsCodeChange(value: string) {
    setValue(`lines.${index}.hsCode`, value)
    const match = hsCodes.find((h) => h.code === value)
    if (match) {
      setValue(`lines.${index}.hsDescription`, match.description)
      if (match.dutyRatePercent) setValue(`lines.${index}.dutyRatePercent`, Number(match.dutyRatePercent))
      if (match.vatRatePercent) setValue(`lines.${index}.vatRatePercent`, Number(match.vatRatePercent))
      if (match.exciseRatePercent) setValue(`lines.${index}.exciseRatePercent`, Number(match.exciseRatePercent))
    }
  }

  /** Picking a live USITC search result only autofills the description — its U.S. duty rate is never silently written into this org's own duty field (that's still Duty %, entered from their own confirmed schedule). */
  function handleHsCodeLookupPick(result: HsCodeLookupResult) {
    setValue(`lines.${index}.hsDescription`, result.description)
  }

  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Item {index + 1}</span>
        {canRemove && (
          <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove}>
            <Trash2 className="size-4 text-danger" />
          </Button>
        )}
      </div>

      <FormField
        control={control}
        name={`lines.${index}.productId`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Product (optional)</FormLabel>
            <Select value={field.value || "__none"} onValueChange={handleProductChange}>
              <FormControl>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Link to a product to auto-fill HS code, origin, weight" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="__none">Freeform — no linked product</SelectItem>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormItem>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <TextField control={control} name={`lines.${index}.description`} label="Description" className="sm:col-span-2" />
        <FormField
          control={control}
          name={`lines.${index}.hsCode`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>HS Code</FormLabel>
              <FormControl>
                <HsCodeInput
                  value={field.value ?? ""}
                  onChange={handleHsCodeChange}
                  onBlur={field.onBlur}
                  onPick={handleHsCodeLookupPick}
                  list={`declaration-hs-code-suggestions-${index}`}
                />
              </FormControl>
              <datalist id={`declaration-hs-code-suggestions-${index}`}>
                {hsCodes.map((h) => (
                  <option key={h.id} value={h.code}>
                    {h.description}
                  </option>
                ))}
              </datalist>
            </FormItem>
          )}
        />
        <TextField control={control} name={`lines.${index}.hsDescription`} label="HS Description" />
        <TextField control={control} name={`lines.${index}.countryOfOrigin`} label="Country of origin" />
        <NumberField control={control} name={`lines.${index}.qty`} label="Qty" />
        <TextField control={control} name={`lines.${index}.unit`} label="Unit" />
        <NumberField control={control} name={`lines.${index}.numberOfPackages`} label="# Packages" />
        <TextField control={control} name={`lines.${index}.packageType`} label="Package type" />
        <NumberField control={control} name={`lines.${index}.grossWeightKg`} label="Gross weight (kg)" step="0.01" />
        <NumberField control={control} name={`lines.${index}.netWeightKg`} label="Net weight (kg)" step="0.01" />
        <NumberField control={control} name={`lines.${index}.invoiceValue`} label="Invoice value" step="0.01" />
        <TextField control={control} name={`lines.${index}.invoiceCurrency`} label="Invoice currency" />
        <NumberField control={control} name={`lines.${index}.dutyRatePercent`} label="Duty %" step="0.01" />
        <NumberField control={control} name={`lines.${index}.vatRatePercent`} label="VAT %" step="0.01" />
        <NumberField control={control} name={`lines.${index}.exciseRatePercent`} label="Excise %" step="0.01" />
        <FormField
          control={control}
          name={`lines.${index}.dangerousGoods`}
          render={({ field }) => (
            <FormItem className="flex flex-row items-center gap-2 self-end pb-1.5">
              <FormControl>
                <Checkbox checked={!!field.value} onCheckedChange={(checked) => field.onChange(!!checked)} />
              </FormControl>
              <FormLabel className="!mt-0 font-normal">Dangerous goods</FormLabel>
            </FormItem>
          )}
        />
      </div>

      <Button type="button" variant="ghost" size="sm" onClick={() => setExpanded((e) => !e)}>
        {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        {expanded ? "Hide more fields" : "More fields"}
      </Button>

      {expanded && (
        <div className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-4">
          <TextField control={control} name={`lines.${index}.marksAndNumbers`} label="Marks & numbers" />
          <TextField control={control} name={`lines.${index}.containerNumber`} label="Container #" />
          <NumberField control={control} name={`lines.${index}.supplementaryQty`} label="Supplementary qty" />
          <TextField control={control} name={`lines.${index}.supplementaryUnit`} label="Supplementary unit" />
          <TextField control={control} name={`lines.${index}.procedureCode`} label="Procedure code" />
          <TextField control={control} name={`lines.${index}.preferenceCode`} label="Preference code" />
          <TextField control={control} name={`lines.${index}.quotaCode`} label="Quota code" />
          <TextField control={control} name={`lines.${index}.previousDocumentRef`} label="Previous document ref" />
          <TextField control={control} name={`lines.${index}.supportingDocumentRef`} label="Supporting document ref" />
          <TextField control={control} name={`lines.${index}.permitReference`} label="Permit reference" />
          <TextField control={control} name={`lines.${index}.requiredPermits`} label="Required permits" />
          <TextField control={control} name={`lines.${index}.importRestrictions`} label="Import restrictions" />
          <NumberField control={control} name={`lines.${index}.otherLevyRatePercent`} label="Other levy %" step="0.01" />
          <TextField control={control} name={`lines.${index}.otherLevyLabel`} label="Other levy label" />
        </div>
      )}
    </div>
  )
}

export function CustomsDeclarationForm({ existingDeclaration }: { existingDeclaration?: CustomsDeclarationDetail } = {}) {
  const isEditing = !!existingDeclaration
  const router = useRouter()
  const searchParams = useSearchParams()
  const { data: suppliersData } = useSuppliersOptions()
  const { data: carriersData } = useCarrierOptions()
  const { data: shipmentsData } = useShipments()
  const { data: productsData } = useProductsOptions()
  const { data: hsCodesData } = useHsCodesOptions()
  const createMutation = useCreateCustomsDeclaration()
  const updateMutation = useUpdateCustomsDeclaration(existingDeclaration?.id ?? "")
  const saveMutation = isEditing ? updateMutation : createMutation

  // Deep-linked from a shipment's "Create customs declaration" quick action (?shipmentId=...).
  const [selectedShipmentId, setSelectedShipmentId] = useState(() => searchParams.get("shipmentId") ?? "")
  const [isPrefilling, setIsPrefilling] = useState(false)

  const customsAgents = (carriersData?.carriers ?? []).filter((c) => c.carrierType === "CUSTOMS_AGENT")

  const form = useForm<CustomsDeclarationInput>({
    resolver: zodResolver(customsDeclarationSchema),
    defaultValues: existingDeclaration
      ? declarationToFormValues(existingDeclaration)
      : {
      declarationType: "IMPORT",
      declarationModel: "",
      shipmentId: "",

      officeOfDestination: "",
      officeOfDestinationCode: "",
      officeOfEntry: "",
      borderCrossing: "",
      portOfLoading: "",
      portOfDischarge: "",
      placeOfLoading: "",
      placeOfUnloading: "",
      countryOfExport: "",
      countryOfOrigin: "",
      countryOfDestination: "",
      customsProcedureCode: "",
      previousDocumentReference: "",

      exporterSupplierId: "",
      exporterName: "",
      exporterAddress: "",
      exporterCity: "",
      exporterCountry: "",
      exporterTaxId: "",
      exporterContact: "",

      consigneeName: "",
      consigneeAddress: "",
      consigneeCity: "",
      consigneeCountry: "",
      consigneeTaxId: "",
      consigneeContact: "",

      declarantAgentId: "",
      declarantName: "",
      declarantAddress: "",
      declarantTaxId: "",
      declarantRepresentationType: "SELF",
      declarantLicenseNumber: "",
      declarationPlace: "",
      declarationDate: "",

      modeOfTransport: "",
      inlandModeOfTransport: "",
      vehicleRegistration: "",
      trailerNumber: "",
      driverName: "",
      driverIdNumber: "",
      transportNationality: "",
      vesselName: "",
      voyageNumber: "",
      flightNumber: "",
      masterBlNumber: "",
      houseBlNumber: "",
      airWaybillNumber: "",
      cmrNumber: "",
      containerNumbers: "",
      sealNumbers: "",
      transporterCarrierId: "",

      incoterm: "",
      incotermLocation: "",
      natureOfTransaction: "",
      invoiceNumber: "",
      invoiceDate: "",
      invoiceCurrency: "",
      invoiceAmount: undefined,
      declarationCurrency: "",
      exchangeRate: undefined,
      freightAmount: undefined,
      insuranceAmount: undefined,
      otherChargesAmount: undefined,
      apportionmentBasis: "VALUE",

      poId: "",
      notes: "",

      lines: [emptyLine(1)],
    },
  })

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "lines" })
  const modeOfTransport = form.watch("modeOfTransport")
  const declarantRepresentationType = form.watch("declarantRepresentationType")
  const exporterSupplierId = form.watch("exporterSupplierId")

  async function handlePrefillFromShipment() {
    if (!selectedShipmentId) return
    setIsPrefilling(true)
    try {
      const created = await createMutation.mutateAsync({
        fromShipmentId: selectedShipmentId,
        declarationType: form.getValues("declarationType"),
      })
      toast.success("Declaration created from shipment")
      router.push(`/dashboard/logistics/customs/declarations/${created.id}`)
    } catch {
      toast.error("Something went wrong — please try again")
      setIsPrefilling(false)
    }
  }

  async function onSubmit(data: CustomsDeclarationInput) {
    const payload: CustomsDeclarationInput = {
      ...data,
      lines: data.lines.map((line, i) => ({ ...line, itemNumber: i + 1 })),
    }
    try {
      if (isEditing && existingDeclaration) {
        await updateMutation.mutateAsync(payload)
        toast.success("Changes saved")
        router.push(`/dashboard/logistics/customs/declarations/${existingDeclaration.id}`)
      } else {
        const created = await createMutation.mutateAsync(payload)
        toast.success("Customs declaration created")
        router.push(`/dashboard/logistics/customs/declarations/${created.id}`)
      }
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Get started</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {isEditing ? (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Declaration type</p>
                <p className="mt-1 text-sm text-ink">{titleCase(existingDeclaration!.declarationType)} — set at creation, can&apos;t be changed</p>
              </div>
            ) : (
              <SelectField
                control={form.control}
                name="declarationType"
                label="Declaration type"
                allowNone={false}
                options={CUSTOMS_DECLARATION_TYPES.map((t) => ({ value: t, label: titleCase(t) }))}
              />
            )}

            {!isEditing && (
            <div className="rounded-xl border border-dashed border-border p-4">
              <p className="mb-1 text-sm font-medium text-ink">Quick create from a shipment</p>
              <p className="mb-3 text-xs text-ink-muted">
                Pick a shipment to auto-fill the exporter, consignee, transport and goods details from it. This skips
                the manual form below — you can review and edit everything afterwards.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Select
                  value={selectedShipmentId || "__none"}
                  onValueChange={(v) => setSelectedShipmentId(v === "__none" ? "" : String(v))}
                >
                  <SelectTrigger className="w-full sm:w-96">
                    <SelectValue placeholder="Select a shipment" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Select a shipment</SelectItem>
                    {shipmentsData.shipments.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {(s.referenceNumber ?? s.id.slice(0, 8)) + ` · ${s.originPort} → ${s.destPort}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!selectedShipmentId || isPrefilling}
                  onClick={handlePrefillFromShipment}
                >
                  {isPrefilling ? "Creating..." : "Prefill from this shipment"}
                </Button>
              </div>
            </div>
            )}

            {!isEditing && (
              <p className="text-center text-xs font-medium uppercase tracking-wide text-ink-faint">
                Or fill in the full declaration manually below
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Exporter</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="exporterSupplierId"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Link to supplier (optional)</FormLabel>
                  <Select
                    value={(typeof field.value === "string" && field.value) || "__none"}
                    onValueChange={(v) => {
                      const supplierId = v === "__none" ? "" : String(v)
                      field.onChange(supplierId)
                      const supplier = suppliersData?.suppliers.find((s) => s.id === supplierId)
                      if (supplier) {
                        form.setValue("exporterName", supplier.name)
                        form.setValue("exporterCountry", supplier.country)
                      }
                    }}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a supplier" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">No linked supplier</SelectItem>
                      {(suppliersData?.suppliers ?? []).map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} ({s.country})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {exporterSupplierId && (
              <p className="text-xs text-ink-muted sm:col-span-2">
                Fields below were pre-filled from the linked supplier — feel free to edit them.
              </p>
            )}
            <TextField control={form.control} name="exporterName" label="Exporter name" />
            <TextField control={form.control} name="exporterAddress" label="Address" />
            <TextField control={form.control} name="exporterCity" label="City" />
            <TextField control={form.control} name="exporterCountry" label="Country" />
            <TextField control={form.control} name="exporterTaxId" label="Tax ID" />
            <TextField control={form.control} name="exporterContact" label="Contact" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Consignee</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <TextField control={form.control} name="consigneeName" label="Consignee name" />
            <TextField control={form.control} name="consigneeAddress" label="Address" />
            <TextField control={form.control} name="consigneeCity" label="City" />
            <TextField control={form.control} name="consigneeCountry" label="Country" />
            <TextField control={form.control} name="consigneeTaxId" label="Tax ID" />
            <TextField control={form.control} name="consigneeContact" label="Contact" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Declarant / Representative</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <SelectField
              control={form.control}
              name="declarantRepresentationType"
              label="Representation type"
              allowNone={false}
              options={DECLARANT_REPRESENTATION_TYPES.map((t) => ({ value: t, label: titleCase(t) }))}
            />
            {declarantRepresentationType !== "SELF" && (
              <FormField
                control={form.control}
                name="declarantAgentId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Declarant / customs agent</FormLabel>
                    <Select
                      value={(typeof field.value === "string" && field.value) || "__none"}
                      onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a customs agent" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none">No agent selected</SelectItem>
                        {customsAgents.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            <TextField control={form.control} name="declarantName" label="Declarant name" />
            <TextField control={form.control} name="declarantAddress" label="Declarant address" />
            <TextField control={form.control} name="declarantTaxId" label="Declarant tax ID" />
            <TextField control={form.control} name="declarantLicenseNumber" label="License number" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Route & Offices</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <TextField control={form.control} name="countryOfOrigin" label="Country of origin" />
            <TextField control={form.control} name="countryOfExport" label="Country of export" />
            <TextField control={form.control} name="countryOfDestination" label="Country of destination" />
            <TextField control={form.control} name="officeOfDestination" label="Office of destination" />
            <TextField control={form.control} name="officeOfEntry" label="Office of entry" />
            <TextField control={form.control} name="borderCrossing" label="Border crossing" />
            <TextField control={form.control} name="portOfLoading" label="Port of loading" />
            <TextField control={form.control} name="portOfDischarge" label="Port of discharge" />
            <TextField control={form.control} name="customsProcedureCode" label="Customs procedure code" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Transport</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <SelectField control={form.control} name="modeOfTransport" label="Mode of transport" options={MODE_OPTIONS} />

            {modeOfTransport === "road" && (
              <>
                <TextField control={form.control} name="vehicleRegistration" label="Vehicle registration" />
                <TextField control={form.control} name="trailerNumber" label="Trailer number" />
                <TextField control={form.control} name="driverName" label="Driver name" />
              </>
            )}
            {modeOfTransport === "sea" && (
              <>
                <TextField control={form.control} name="vesselName" label="Vessel name" />
                <TextField control={form.control} name="voyageNumber" label="Voyage number" />
                <TextField control={form.control} name="masterBlNumber" label="Master BL number" />
                <TextField control={form.control} name="houseBlNumber" label="House BL number" />
              </>
            )}
            {modeOfTransport === "air" && (
              <>
                <TextField control={form.control} name="flightNumber" label="Flight number" />
                <TextField control={form.control} name="airWaybillNumber" label="Air waybill number" />
              </>
            )}

            <FormField
              control={form.control}
              name="transporterCarrierId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Transporter / carrier</FormLabel>
                  <Select
                    value={(typeof field.value === "string" && field.value) || "__none"}
                    onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a carrier" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">No carrier selected</SelectItem>
                      {(carriersData?.carriers ?? []).map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Commercial & Valuation</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <TextField control={form.control} name="incoterm" label="Incoterm" />
            <TextField control={form.control} name="incotermLocation" label="Incoterm location" />
            <TextField control={form.control} name="natureOfTransaction" label="Nature of transaction" />
            <TextField control={form.control} name="invoiceNumber" label="Invoice number" />
            <TextField control={form.control} name="invoiceDate" label="Invoice date" type="date" />
            <TextField control={form.control} name="invoiceCurrency" label="Invoice currency" />
            <NumberField control={form.control} name="invoiceAmount" label="Invoice amount" step="0.01" />
            <TextField control={form.control} name="declarationCurrency" label="Declaration currency" />
            <NumberField control={form.control} name="exchangeRate" label="Exchange rate" step="0.0001" />
            <NumberField control={form.control} name="freightAmount" label="Freight amount" step="0.01" />
            <NumberField control={form.control} name="insuranceAmount" label="Insurance amount" step="0.01" />
            <NumberField control={form.control} name="otherChargesAmount" label="Other charges" step="0.01" />
            <SelectField
              control={form.control}
              name="apportionmentBasis"
              label="Apportionment basis"
              allowNone={false}
              options={APPORTIONMENT_OPTIONS}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Goods Items</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={() => append(emptyLine(fields.length + 1))}>
              <Plus className="size-4" /> Add item
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field, index) => (
              <DeclarationLineFields
                key={field.id}
                control={form.control}
                setValue={form.setValue}
                index={index}
                onRemove={() => remove(index)}
                canRemove={fields.length > 1}
                products={productsData?.products ?? []}
                hsCodes={hsCodesData?.hsCodes ?? []}
              />
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? "Saving..." : isEditing ? "Save changes" : "Create Declaration"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
