import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { computeDeclarationTaxes, buildAssessmentSnapshot, type TaxableLineInput, type AssessmentSnapshot } from "@/lib/customs-tax"
import { validateDeclaration, type ValidationItem } from "@/lib/customs-validation"
import { computeDocumentStatus } from "@/lib/document-status"
import { enrichProductFromLine } from "@/lib/products"
import type { CustomsDeclarationInput, CustomsDeclarationUpdateInput, CustomsDeclarationLineInput } from "@/lib/validations/customs"

export class CustomsDeclarationError extends Error {
  status: number
  constructor(message: string, status: 404 | 400 | 409 = 400) {
    super(message)
    this.status = status
  }
}

const EDITABLE_STATUSES = ["DRAFT", "DOCUMENTS_ATTACHED", "VALIDATED"]
const DECLARATION_PREFIX: Record<string, string> = { IMPORT: "IM", EXPORT: "EX", TRANSIT: "TR" }

const DECLARATION_INCLUDE = {
  lines: { orderBy: { itemNumber: "asc" as const } },
  documents: { orderBy: { createdAt: "desc" as const } },
  exporterSupplier: { select: { id: true, name: true, country: true } },
  declarantAgent: { select: { id: true, name: true, carrierType: true } },
  transporterCarrier: { select: { id: true, name: true } },
  shipment: { select: { id: true, referenceNumber: true, mode: true, originPort: true, destPort: true } },
  createdBy: { select: { id: true, name: true } },
  org: { select: { name: true } },
}

/** Counts only logical declarations (version 1) of the given type — counting version rows would break the sequence under amendments. */
export async function nextDeclarationNumber(orgId: string, declarationType: string) {
  const db = tenantDb(orgId)
  const year = new Date().getFullYear()
  const prefix = DECLARATION_PREFIX[declarationType] ?? "CD"
  const count = await db.customsDeclaration.count({ where: { version: 1, declarationType: declarationType as never } })
  return `${prefix}-${year}-${String(count + 1).padStart(6, "0")}`
}

function toTaxableLine(line: { id: string; itemNumber: number; description: string; invoiceValue: unknown; dutyRatePercent: unknown; vatRatePercent: unknown; exciseRatePercent: unknown; otherLevyRatePercent: unknown; otherLevyLabel: string | null }): TaxableLineInput {
  return {
    id: line.id,
    itemNumber: line.itemNumber,
    description: line.description,
    invoiceValue: Number(line.invoiceValue ?? 0),
    dutyRatePercent: Number(line.dutyRatePercent ?? 0),
    vatRatePercent: Number(line.vatRatePercent ?? 0),
    exciseRatePercent: Number(line.exciseRatePercent ?? 0),
    otherLevyRatePercent: Number(line.otherLevyRatePercent ?? 0),
    otherLevyLabel: line.otherLevyLabel,
  }
}

/** Computes and returns per-line tax-amount data for a set of not-yet-persisted lines, so create/update can store a live preview without a second round trip. */
function computeLineAmounts(
  lines: CustomsDeclarationLineInput[],
  charges: { freightAmount?: number; insuranceAmount?: number; otherChargesAmount?: number; apportionmentBasis?: "VALUE" | "WEIGHT" }
) {
  const taxableLines: TaxableLineInput[] = lines.map((l, i) => ({
    id: String(i),
    itemNumber: l.itemNumber,
    description: l.description,
    invoiceValue: l.invoiceValue ?? 0,
    dutyRatePercent: l.dutyRatePercent ?? 0,
    vatRatePercent: l.vatRatePercent ?? 0,
    exciseRatePercent: l.exciseRatePercent ?? 0,
    otherLevyRatePercent: l.otherLevyRatePercent ?? 0,
    otherLevyLabel: l.otherLevyLabel ?? null,
  }))
  const weights = Object.fromEntries(lines.map((l, i) => [String(i), l.grossWeightKg ?? 0]))
  const { results } = computeDeclarationTaxes(
    taxableLines,
    {
      freight: charges.freightAmount ?? 0,
      insurance: charges.insuranceAmount ?? 0,
      otherCharges: charges.otherChargesAmount ?? 0,
      basis: charges.apportionmentBasis ?? "VALUE",
    },
    weights
  )
  return results
}

function buildLineCreateData(lines: CustomsDeclarationLineInput[], amounts: ReturnType<typeof computeLineAmounts>) {
  return lines.map((line, i) => {
    const amount = amounts[i]
    return {
      itemNumber: line.itemNumber,
      productId: line.productId || null,
      poLineId: line.poLineId || null,
      shipmentCargoLineId: line.shipmentCargoLineId || null,
      description: line.description,
      marksAndNumbers: line.marksAndNumbers || null,
      packageType: line.packageType || null,
      numberOfPackages: line.numberOfPackages ?? null,
      containerNumber: line.containerNumber || null,
      hsCode: line.hsCode || null,
      hsDescription: line.hsDescription || null,
      countryOfOrigin: line.countryOfOrigin || null,
      countryOfExport: line.countryOfExport || null,
      qty: line.qty,
      unit: line.unit,
      grossWeightKg: line.grossWeightKg ?? null,
      netWeightKg: line.netWeightKg ?? null,
      volumeCbm: line.volumeCbm ?? null,
      supplementaryQty: line.supplementaryQty ?? null,
      supplementaryUnit: line.supplementaryUnit || null,
      dangerousGoods: line.dangerousGoods,
      procedureCode: line.procedureCode || null,
      preferenceCode: line.preferenceCode || null,
      quotaCode: line.quotaCode || null,
      previousDocumentRef: line.previousDocumentRef || null,
      supportingDocumentRef: line.supportingDocumentRef || null,
      permitReference: line.permitReference || null,
      requiredPermits: line.requiredPermits || null,
      importRestrictions: line.importRestrictions || null,
      incoterm: line.incoterm || null,
      invoiceValue: line.invoiceValue ?? null,
      invoiceCurrency: line.invoiceCurrency || null,
      exchangeRate: line.exchangeRate ?? null,
      freightAllocated: null,
      insuranceAllocated: null,
      otherChargesAllocated: null,
      customsValue: amount?.customsValue ?? null,
      statisticalValue: amount?.customsValue ?? null,
      dutyRatePercent: line.dutyRatePercent ?? null,
      vatRatePercent: line.vatRatePercent ?? null,
      exciseRatePercent: line.exciseRatePercent ?? null,
      otherLevyRatePercent: line.otherLevyRatePercent ?? null,
      otherLevyLabel: line.otherLevyLabel || null,
      dutyAmount: amount?.dutyAmount ?? null,
      vatAmount: amount?.vatAmount ?? null,
      exciseAmount: amount?.exciseAmount ?? null,
      otherLevyAmount: amount?.otherLevyAmount ?? null,
      lineTaxTotal: amount?.lineTaxTotal ?? null,
    }
  })
}

function headerRollups(lines: CustomsDeclarationLineInput[]) {
  return {
    totalItems: lines.length,
    totalPackages: lines.reduce((sum, l) => sum + (l.numberOfPackages ?? 0), 0) || null,
    totalGrossWeightKg: lines.reduce((sum, l) => sum + (l.grossWeightKg ?? 0), 0) || null,
    totalNetWeightKg: lines.reduce((sum, l) => sum + (l.netWeightKg ?? 0), 0) || null,
  }
}

export async function listDeclarations(
  orgId: string,
  filters: { declarationType?: string; status?: string; q?: string; shipmentId?: string; includeAllVersions?: boolean }
) {
  const db = tenantDb(orgId)
  return db.customsDeclaration.findMany({
    where: {
      isCurrentVersion: filters.includeAllVersions ? undefined : true,
      declarationType: filters.declarationType ? (filters.declarationType as never) : undefined,
      status: filters.status || undefined,
      shipmentId: filters.shipmentId || undefined,
      ...(filters.q
        ? {
            OR: [
              { declarationNumber: { contains: filters.q, mode: "insensitive" as const } },
              { exporterName: { contains: filters.q, mode: "insensitive" as const } },
              { consigneeName: { contains: filters.q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      declarationNumber: true,
      version: true,
      declarationType: true,
      status: true,
      onHold: true,
      exporterName: true,
      consigneeName: true,
      countryOfOrigin: true,
      countryOfDestination: true,
      totalPayable: true,
      totalItems: true,
      shipmentId: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: "desc" },
  })
}

export async function getDeclaration(orgId: string, id: string) {
  const db = tenantDb(orgId)
  const declaration = await db.customsDeclaration.findUnique({ where: { id }, include: DECLARATION_INCLUDE })
  if (!declaration) throw new CustomsDeclarationError("Customs declaration not found", 404)
  return declaration
}

export async function getDeclarationVersions(orgId: string, id: string) {
  const db = tenantDb(orgId)
  const current = await db.customsDeclaration.findUnique({ where: { id }, select: { rootDeclarationId: true, id: true } })
  if (!current) throw new CustomsDeclarationError("Customs declaration not found", 404)
  const rootId = current.rootDeclarationId ?? current.id
  return db.customsDeclaration.findMany({
    where: { OR: [{ id: rootId }, { rootDeclarationId: rootId }] },
    select: { id: true, version: true, isCurrentVersion: true, status: true, amendmentReason: true, createdAt: true, supersededAt: true },
    orderBy: { version: "asc" },
  })
}

/**
 * Authoritative completeness/consistency check — called by both the
 * live-preview /validate route and the /submit route (the real gate; the
 * client-side call to the same underlying lib/customs-validation.ts engine
 * is UX only, never trusted as the guard).
 */
export async function runValidation(orgId: string, id: string): Promise<{ items: ValidationItem[]; canSubmit: boolean }> {
  const db = tenantDb(orgId)
  const declaration = await db.customsDeclaration.findUnique({ where: { id }, include: { lines: true, documents: true } })
  if (!declaration) throw new CustomsDeclarationError("Customs declaration not found", 404)

  let expiredPermitLabels: string[] = []
  if (declaration.shipmentId) {
    const permits = await db.tradePermit.findMany({ where: { shipmentId: declaration.shipmentId }, select: { type: true, expiryDate: true } })
    expiredPermitLabels = permits.filter((p) => ["expired", "expiring_soon"].includes(computeDocumentStatus(p.expiryDate))).map((p) => p.type)
  }

  return validateDeclaration({
    declarationType: declaration.declarationType,
    exporterName: declaration.exporterName,
    exporterSupplierId: declaration.exporterSupplierId,
    consigneeName: declaration.consigneeName,
    declarantName: declaration.declarantName,
    declarantAgentId: declaration.declarantAgentId,
    declarantRepresentationType: declaration.declarantRepresentationType,
    countryOfOrigin: declaration.countryOfOrigin,
    countryOfDestination: declaration.countryOfDestination,
    countryOfExport: declaration.countryOfExport,
    modeOfTransport: declaration.modeOfTransport,
    vehicleRegistration: declaration.vehicleRegistration,
    vesselName: declaration.vesselName,
    flightNumber: declaration.flightNumber,
    invoiceCurrency: declaration.invoiceCurrency,
    declarationCurrency: declaration.declarationCurrency,
    exchangeRate: declaration.exchangeRate ? Number(declaration.exchangeRate) : null,
    invoiceAmount: declaration.invoiceAmount ? Number(declaration.invoiceAmount) : null,
    lines: declaration.lines.map((l) => ({
      description: l.description,
      hsCode: l.hsCode,
      countryOfOrigin: l.countryOfOrigin,
      numberOfPackages: l.numberOfPackages,
      netWeightKg: l.netWeightKg ? Number(l.netWeightKg) : null,
      grossWeightKg: l.grossWeightKg ? Number(l.grossWeightKg) : null,
      qty: Number(l.qty),
      invoiceValue: l.invoiceValue ? Number(l.invoiceValue) : null,
      invoiceCurrency: l.invoiceCurrency,
      exchangeRate: l.exchangeRate ? Number(l.exchangeRate) : null,
    })),
    attachedDocumentTypes: declaration.documents.map((d) => d.type),
    expiredPermitLabels,
  })
}

export async function createDeclaration(orgId: string, userId: string, input: CustomsDeclarationInput) {
  const db = tenantDb(orgId)
  const declarationNumber = await nextDeclarationNumber(orgId, input.declarationType)
  const amounts = computeLineAmounts(input.lines, input)
  const rollups = headerRollups(input.lines)

  const created = await db.customsDeclaration.create({
    data: {
      orgId,
      declarationNumber,
      version: 1,
      isCurrentVersion: true,
      declarationType: input.declarationType,
      declarationModel: input.declarationModel || null,
      shipmentId: input.shipmentId || null,
      poId: input.poId || null,

      officeOfDestination: input.officeOfDestination || null,
      officeOfDestinationCode: input.officeOfDestinationCode || null,
      officeOfEntry: input.officeOfEntry || null,
      borderCrossing: input.borderCrossing || null,
      portOfLoading: input.portOfLoading || null,
      portOfDischarge: input.portOfDischarge || null,
      placeOfLoading: input.placeOfLoading || null,
      placeOfUnloading: input.placeOfUnloading || null,
      countryOfExport: input.countryOfExport || null,
      countryOfOrigin: input.countryOfOrigin || null,
      countryOfDestination: input.countryOfDestination || null,
      customsProcedureCode: input.customsProcedureCode || null,
      previousDocumentReference: input.previousDocumentReference || null,

      exporterSupplierId: input.exporterSupplierId || null,
      exporterName: input.exporterName || null,
      exporterAddress: input.exporterAddress || null,
      exporterCity: input.exporterCity || null,
      exporterCountry: input.exporterCountry || null,
      exporterTaxId: input.exporterTaxId || null,
      exporterContact: input.exporterContact || null,

      consigneeName: input.consigneeName || null,
      consigneeAddress: input.consigneeAddress || null,
      consigneeCity: input.consigneeCity || null,
      consigneeCountry: input.consigneeCountry || null,
      consigneeTaxId: input.consigneeTaxId || null,
      consigneeContact: input.consigneeContact || null,

      declarantAgentId: input.declarantAgentId || null,
      declarantName: input.declarantName || null,
      declarantAddress: input.declarantAddress || null,
      declarantTaxId: input.declarantTaxId || null,
      declarantRepresentationType: input.declarantRepresentationType || null,
      declarantLicenseNumber: input.declarantLicenseNumber || null,
      declarationPlace: input.declarationPlace || null,
      declarationDate: input.declarationDate ? new Date(input.declarationDate) : null,

      modeOfTransport: input.modeOfTransport || null,
      inlandModeOfTransport: input.inlandModeOfTransport || null,
      vehicleRegistration: input.vehicleRegistration || null,
      trailerNumber: input.trailerNumber || null,
      driverName: input.driverName || null,
      driverIdNumber: input.driverIdNumber || null,
      transportNationality: input.transportNationality || null,
      vesselName: input.vesselName || null,
      voyageNumber: input.voyageNumber || null,
      flightNumber: input.flightNumber || null,
      masterBlNumber: input.masterBlNumber || null,
      houseBlNumber: input.houseBlNumber || null,
      airWaybillNumber: input.airWaybillNumber || null,
      cmrNumber: input.cmrNumber || null,
      containerNumbers: input.containerNumbers || null,
      sealNumbers: input.sealNumbers || null,
      transporterCarrierId: input.transporterCarrierId || null,

      incoterm: input.incoterm || null,
      incotermLocation: input.incotermLocation || null,
      natureOfTransaction: input.natureOfTransaction || null,
      invoiceNumber: input.invoiceNumber || null,
      invoiceDate: input.invoiceDate ? new Date(input.invoiceDate) : null,
      invoiceCurrency: input.invoiceCurrency || null,
      invoiceAmount: input.invoiceAmount ?? null,
      declarationCurrency: input.declarationCurrency || null,
      exchangeRate: input.exchangeRate ?? null,
      freightAmount: input.freightAmount ?? null,
      insuranceAmount: input.insuranceAmount ?? null,
      otherChargesAmount: input.otherChargesAmount ?? null,
      apportionmentBasis: input.apportionmentBasis || "VALUE",

      ...rollups,
      notes: input.notes || null,
      createdById: userId,

      lines: { create: buildLineCreateData(input.lines, amounts) },
    },
    include: DECLARATION_INCLUDE,
  })

  // rootDeclarationId points at v1's own id, which isn't known until after insert.
  const withRoot = await db.customsDeclaration.update({
    where: { id: created.id },
    data: { rootDeclarationId: created.id },
    include: DECLARATION_INCLUDE,
  })

  await logAudit({ orgId, userId, action: "create", entityType: "CustomsDeclaration", entityId: created.id, after: { declarationNumber, declarationType: input.declarationType } })
  await invalidateTag(orgId, "customs-declarations")

  await Promise.all(
    input.lines
      .filter((l) => l.productId)
      .map((l) => enrichProductFromLine(orgId, l.productId!, { hsCode: l.hsCode, countryOfOrigin: l.countryOfOrigin, weightKg: l.netWeightKg, uom: l.unit }))
  )

  return withRoot
}

export async function updateDeclaration(orgId: string, userId: string, id: string, input: CustomsDeclarationUpdateInput) {
  const db = tenantDb(orgId)
  const existing = await db.customsDeclaration.findUnique({ where: { id }, select: { status: true, isCurrentVersion: true, freightAmount: true, insuranceAmount: true, otherChargesAmount: true, apportionmentBasis: true } })
  if (!existing) throw new CustomsDeclarationError("Customs declaration not found", 404)
  if (!existing.isCurrentVersion) throw new CustomsDeclarationError("This is a superseded version and cannot be edited", 409)
  if (!EDITABLE_STATUSES.includes(existing.status)) {
    throw new CustomsDeclarationError("This declaration has been submitted and is locked — use Amend to create a new version", 409)
  }

  const data: Record<string, unknown> = { ...input }
  delete data.lines
  delete data.declarationDate
  delete data.invoiceDate
  if (input.declarationDate) data.declarationDate = new Date(input.declarationDate)
  if (input.invoiceDate) data.invoiceDate = new Date(input.invoiceDate)
  // Convert every "" sentinel from optional-string-or-empty-literal fields back to null for storage.
  for (const key of Object.keys(data)) {
    if (data[key] === "") data[key] = null
  }

  let lineUpdate = {}
  if (input.lines) {
    const charges = {
      freightAmount: input.freightAmount ?? Number(existing.freightAmount ?? 0),
      insuranceAmount: input.insuranceAmount ?? Number(existing.insuranceAmount ?? 0),
      otherChargesAmount: input.otherChargesAmount ?? Number(existing.otherChargesAmount ?? 0),
      apportionmentBasis: (input.apportionmentBasis ?? existing.apportionmentBasis) as "VALUE" | "WEIGHT",
    }
    const amounts = computeLineAmounts(input.lines, charges)
    lineUpdate = { lines: { deleteMany: {}, create: buildLineCreateData(input.lines, amounts) } }
    Object.assign(data, headerRollups(input.lines))
  }

  const updated = await db.customsDeclaration.update({
    where: { id },
    data: { ...data, ...lineUpdate },
    include: DECLARATION_INCLUDE,
  })

  await logAudit({ orgId, userId, action: "update", entityType: "CustomsDeclaration", entityId: id })
  await invalidateTag(orgId, "customs-declarations")

  if (input.lines) {
    await Promise.all(
      input.lines
        .filter((l) => l.productId)
        .map((l) => enrichProductFromLine(orgId, l.productId!, { hsCode: l.hsCode, countryOfOrigin: l.countryOfOrigin, weightKg: l.netWeightKg, uom: l.unit }))
    )
  }
  return updated
}

/** Version fork: the submitted original is left untouched (status, content) and flagged isCurrentVersion:false; a new DRAFT row carries the edits forward under the same declarationNumber. */
export async function amendDeclaration(orgId: string, userId: string, id: string, amendmentReason: string) {
  const db = tenantDb(orgId)
  const original = await db.customsDeclaration.findUnique({ where: { id }, include: { lines: true, documents: true } })
  if (!original) throw new CustomsDeclarationError("Customs declaration not found", 404)
  if (!original.isCurrentVersion) throw new CustomsDeclarationError("Only the current version can be amended", 409)
  if (EDITABLE_STATUSES.includes(original.status)) {
    throw new CustomsDeclarationError("This declaration is still editable — amend is only needed after submission", 400)
  }

  const rootId = original.rootDeclarationId ?? original.id

  const [forked] = await db.$transaction([
    db.customsDeclaration.create({
      data: {
        orgId,
        declarationNumber: original.declarationNumber,
        version: original.version + 1,
        isCurrentVersion: true,
        previousVersionId: original.id,
        rootDeclarationId: rootId,
        amendmentReason,
        declarationType: original.declarationType,
        declarationModel: original.declarationModel,
        status: "DRAFT",
        shipmentId: original.shipmentId,
        poId: original.poId,
        officeOfDestination: original.officeOfDestination,
        officeOfDestinationCode: original.officeOfDestinationCode,
        officeOfEntry: original.officeOfEntry,
        borderCrossing: original.borderCrossing,
        portOfLoading: original.portOfLoading,
        portOfDischarge: original.portOfDischarge,
        placeOfLoading: original.placeOfLoading,
        placeOfUnloading: original.placeOfUnloading,
        countryOfExport: original.countryOfExport,
        countryOfOrigin: original.countryOfOrigin,
        countryOfDestination: original.countryOfDestination,
        customsProcedureCode: original.customsProcedureCode,
        previousDocumentReference: original.declarationNumber,
        exporterSupplierId: original.exporterSupplierId,
        exporterName: original.exporterName,
        exporterAddress: original.exporterAddress,
        exporterCity: original.exporterCity,
        exporterCountry: original.exporterCountry,
        exporterTaxId: original.exporterTaxId,
        exporterContact: original.exporterContact,
        consigneeName: original.consigneeName,
        consigneeAddress: original.consigneeAddress,
        consigneeCity: original.consigneeCity,
        consigneeCountry: original.consigneeCountry,
        consigneeTaxId: original.consigneeTaxId,
        consigneeContact: original.consigneeContact,
        declarantAgentId: original.declarantAgentId,
        declarantName: original.declarantName,
        declarantAddress: original.declarantAddress,
        declarantTaxId: original.declarantTaxId,
        declarantRepresentationType: original.declarantRepresentationType,
        declarantLicenseNumber: original.declarantLicenseNumber,
        declarationPlace: original.declarationPlace,
        modeOfTransport: original.modeOfTransport,
        inlandModeOfTransport: original.inlandModeOfTransport,
        vehicleRegistration: original.vehicleRegistration,
        trailerNumber: original.trailerNumber,
        driverName: original.driverName,
        driverIdNumber: original.driverIdNumber,
        transportNationality: original.transportNationality,
        vesselName: original.vesselName,
        voyageNumber: original.voyageNumber,
        flightNumber: original.flightNumber,
        masterBlNumber: original.masterBlNumber,
        houseBlNumber: original.houseBlNumber,
        airWaybillNumber: original.airWaybillNumber,
        cmrNumber: original.cmrNumber,
        containerNumbers: original.containerNumbers,
        sealNumbers: original.sealNumbers,
        transporterCarrierId: original.transporterCarrierId,
        incoterm: original.incoterm,
        incotermLocation: original.incotermLocation,
        natureOfTransaction: original.natureOfTransaction,
        invoiceNumber: original.invoiceNumber,
        invoiceDate: original.invoiceDate,
        invoiceCurrency: original.invoiceCurrency,
        invoiceAmount: original.invoiceAmount,
        declarationCurrency: original.declarationCurrency,
        exchangeRate: original.exchangeRate,
        freightAmount: original.freightAmount,
        insuranceAmount: original.insuranceAmount,
        otherChargesAmount: original.otherChargesAmount,
        apportionmentBasis: original.apportionmentBasis,
        totalItems: original.totalItems,
        totalPackages: original.totalPackages,
        totalGrossWeightKg: original.totalGrossWeightKg,
        totalNetWeightKg: original.totalNetWeightKg,
        notes: original.notes,
        createdById: userId,
        lines: {
          create: original.lines.map((l) => ({
            itemNumber: l.itemNumber,
            productId: l.productId,
            poLineId: l.poLineId,
            shipmentCargoLineId: l.shipmentCargoLineId,
            description: l.description,
            marksAndNumbers: l.marksAndNumbers,
            packageType: l.packageType,
            numberOfPackages: l.numberOfPackages,
            containerNumber: l.containerNumber,
            hsCode: l.hsCode,
            hsDescription: l.hsDescription,
            countryOfOrigin: l.countryOfOrigin,
            countryOfExport: l.countryOfExport,
            qty: l.qty,
            unit: l.unit,
            grossWeightKg: l.grossWeightKg,
            netWeightKg: l.netWeightKg,
            volumeCbm: l.volumeCbm,
            supplementaryQty: l.supplementaryQty,
            supplementaryUnit: l.supplementaryUnit,
            dangerousGoods: l.dangerousGoods,
            procedureCode: l.procedureCode,
            preferenceCode: l.preferenceCode,
            quotaCode: l.quotaCode,
            previousDocumentRef: l.previousDocumentRef,
            supportingDocumentRef: l.supportingDocumentRef,
            permitReference: l.permitReference,
            requiredPermits: l.requiredPermits,
            importRestrictions: l.importRestrictions,
            incoterm: l.incoterm,
            invoiceValue: l.invoiceValue,
            invoiceCurrency: l.invoiceCurrency,
            exchangeRate: l.exchangeRate,
            customsValue: l.customsValue,
            statisticalValue: l.statisticalValue,
            dutyRatePercent: l.dutyRatePercent,
            vatRatePercent: l.vatRatePercent,
            exciseRatePercent: l.exciseRatePercent,
            otherLevyRatePercent: l.otherLevyRatePercent,
            otherLevyLabel: l.otherLevyLabel,
          })),
        },
        // Document rows point at the same R2 keys — never re-uploaded, never deleted when a version is superseded.
        documents: {
          create: original.documents.map((d) => ({
            type: d.type,
            fileUrl: d.fileUrl,
            fileName: d.fileName,
            documentNumber: d.documentNumber,
            issuingAuthority: d.issuingAuthority,
            issueDate: d.issueDate,
            expiryDate: d.expiryDate,
            isMandatory: d.isMandatory,
            notes: d.notes,
            uploadedById: d.uploadedById,
          })),
        },
      },
      include: DECLARATION_INCLUDE,
    }),
    db.customsDeclaration.update({ where: { id: original.id }, data: { isCurrentVersion: false, supersededAt: new Date() } }),
  ])

  await logAudit({ orgId, userId, action: "amend", entityType: "CustomsDeclaration", entityId: original.id, before: { version: original.version }, after: { newVersionId: forked.id, version: forked.version, amendmentReason } })
  return forked
}

async function transition(
  orgId: string,
  userId: string,
  id: string,
  guard: (declaration: { status: string; onHold: boolean }) => string | null,
  data: Record<string, unknown>,
  action: string
) {
  const db = tenantDb(orgId)
  const declaration = await db.customsDeclaration.findUnique({ where: { id } })
  if (!declaration) throw new CustomsDeclarationError("Customs declaration not found", 404)
  const guardError = guard(declaration)
  if (guardError) throw new CustomsDeclarationError(guardError, 400)

  const updated = await db.customsDeclaration.update({ where: { id }, data, include: DECLARATION_INCLUDE })
  await logAudit({ orgId, userId, action, entityType: "CustomsDeclaration", entityId: id, before: { status: declaration.status }, after: { status: updated.status } })
  await invalidateTag(orgId, "customs-declarations")
  return updated
}

export async function submitDeclaration(orgId: string, userId: string, id: string) {
  return transition(
    orgId,
    userId,
    id,
    (d) => (["DRAFT", "DOCUMENTS_ATTACHED", "VALIDATED"].includes(d.status) ? null : "Only a draft, documents-attached, or validated declaration can be submitted"),
    { status: "SUBMITTED", submittedById: userId, submittedAt: new Date() },
    "submit"
  )
}

export async function markDocumentsAttached(orgId: string, userId: string, id: string) {
  return transition(orgId, userId, id, (d) => (d.status === "DRAFT" ? null : "Only a draft declaration can move to documents-attached"), { status: "DOCUMENTS_ATTACHED" }, "documents_attached")
}

export async function markValidated(orgId: string, userId: string, id: string) {
  return transition(
    orgId,
    userId,
    id,
    (d) => (["DRAFT", "DOCUMENTS_ATTACHED", "VALIDATED"].includes(d.status) ? null : "Only a draft, documents-attached, or already-validated declaration can be (re-)validated"),
    { status: "VALIDATED", validatedById: userId, validatedAt: new Date() },
    "validate"
  )
}

/** Freezes the tax table into assessmentSnapshot plus per-line amounts — the moment a declaration's numbers stop moving. */
export async function assessDeclaration(orgId: string, userId: string, id: string) {
  const db = tenantDb(orgId)
  const declaration = await db.customsDeclaration.findUnique({ where: { id }, include: { lines: true } })
  if (!declaration) throw new CustomsDeclarationError("Customs declaration not found", 404)
  if (declaration.status !== "SUBMITTED") throw new CustomsDeclarationError("Only a submitted declaration can be assessed", 400)

  const taxableLines = declaration.lines.map(toTaxableLine)
  const weights = Object.fromEntries(declaration.lines.map((l) => [l.id, Number(l.grossWeightKg ?? 0)]))
  const { results, taxTableRows, totals } = computeDeclarationTaxes(
    taxableLines,
    {
      freight: Number(declaration.freightAmount ?? 0),
      insurance: Number(declaration.insuranceAmount ?? 0),
      otherCharges: Number(declaration.otherChargesAmount ?? 0),
      basis: (declaration.apportionmentBasis as "VALUE" | "WEIGHT") ?? "VALUE",
    },
    weights
  )
  const snapshot: AssessmentSnapshot = buildAssessmentSnapshot(taxTableRows, totals, {
    exchangeRate: declaration.exchangeRate ? Number(declaration.exchangeRate) : null,
    declarationCurrency: declaration.declarationCurrency,
    apportionmentBasis: (declaration.apportionmentBasis as "VALUE" | "WEIGHT") ?? "VALUE",
  })

  await Promise.all(
    results.map((r) =>
      db.customsDeclarationLine.update({
        where: { id: r.id },
        data: { customsValue: r.customsValue, dutyAmount: r.dutyAmount, vatAmount: r.vatAmount, exciseAmount: r.exciseAmount, otherLevyAmount: r.otherLevyAmount, lineTaxTotal: r.lineTaxTotal },
      })
    )
  )

  const updated = await db.customsDeclaration.update({
    where: { id },
    data: {
      status: "AWAITING_PAYMENT",
      assessmentSnapshot: snapshot as never,
      totalCustomsValue: totals.totalCustomsValue,
      totalDuty: totals.totalDuty,
      totalVat: totals.totalVat,
      totalExcise: totals.totalExcise,
      totalOtherLevies: totals.totalOtherLevies,
      totalTaxes: totals.totalTaxes,
      totalPayable: totals.totalPayable,
      assessedAt: new Date(),
      assessedById: userId,
      paymentStatus: "ASSESSED",
    },
    include: DECLARATION_INCLUDE,
  })

  await logAudit({ orgId, userId, action: "assess", entityType: "CustomsDeclaration", entityId: id, after: { totals } })
  await invalidateTag(orgId, "customs-declarations")
  return updated
}

export async function recordPayment(orgId: string, userId: string, id: string, payment: { paymentMode?: string; bankName?: string; paymentReference?: string; receiptNumber?: string; paidAmount?: number }) {
  return transition(
    orgId,
    userId,
    id,
    (d) => (d.status === "AWAITING_PAYMENT" ? null : "Only a declaration awaiting payment can have payment recorded"),
    {
      status: "UNDER_REVIEW",
      paymentStatus: "PAID",
      paymentMode: payment.paymentMode || null,
      bankName: payment.bankName || null,
      paymentReference: payment.paymentReference || null,
      receiptNumber: payment.receiptNumber || null,
      paidAmount: payment.paidAmount ?? null,
      paidAt: new Date(),
      paidById: userId,
      reviewStartedAt: new Date(),
    },
    "record_payment"
  )
}

export async function releaseDeclaration(orgId: string, userId: string, id: string) {
  return transition(orgId, userId, id, (d) => (d.status === "UNDER_REVIEW" ? null : "Only a declaration under review can be released"), { status: "RELEASED", releasedAt: new Date(), paymentStatus: "RELEASED" }, "release")
}

export async function clearDeclaration(orgId: string, userId: string, id: string) {
  const updated = await transition(orgId, userId, id, (d) => (d.status === "RELEASED" ? null : "Only a released declaration can be cleared"), { status: "CLEARED", clearedAt: new Date() }, "clear")
  await writeBackToShipment(orgId, updated)
  return updated
}

export async function holdDeclaration(orgId: string, userId: string, id: string, holdReason: string) {
  return transition(orgId, userId, id, (d) => (d.onHold ? "Declaration is already on hold" : null), { onHold: true, holdReason, heldAt: new Date() }, "hold")
}

export async function unholdDeclaration(orgId: string, userId: string, id: string) {
  return transition(orgId, userId, id, (d) => (d.onHold ? null : "Declaration is not on hold"), { onHold: false, holdReleasedAt: new Date() }, "unhold")
}

export async function cancelDeclaration(orgId: string, userId: string, id: string, cancelReason: string) {
  return transition(orgId, userId, id, (d) => (["RELEASED", "CLEARED", "CANCELLED"].includes(d.status) ? "This declaration can no longer be cancelled" : null), { status: "CANCELLED", cancelledAt: new Date(), cancelReason }, "cancel")
}

export async function deleteDeclaration(orgId: string, userId: string, id: string) {
  const db = tenantDb(orgId)
  const declaration = await db.customsDeclaration.findUnique({ where: { id }, select: { status: true } })
  if (!declaration) throw new CustomsDeclarationError("Customs declaration not found", 404)
  if (declaration.status !== "DRAFT") throw new CustomsDeclarationError("Only a draft declaration can be deleted — submitted declarations must be cancelled instead", 400)
  await db.customsDeclaration.delete({ where: { id } })
  await logAudit({ orgId, userId, action: "delete", entityType: "CustomsDeclaration", entityId: id })
  await invalidateTag(orgId, "customs-declarations")
}

/** One-way sync onto the linked Shipment (never the reverse) plus a FreightCost row so the existing landed-cost view picks up the cleared duty/tax total for free. */
async function writeBackToShipment(orgId: string, declaration: { shipmentId: string | null; declarationNumber: string; status: string; totalDuty: unknown; totalTaxes: unknown }) {
  if (!declaration.shipmentId) return
  const db = tenantDb(orgId)
  await db.shipment.update({
    where: { id: declaration.shipmentId },
    data: {
      customsDeclarationNumber: declaration.declarationNumber,
      customsStatus: "CUSTOMS_RELEASED",
      dutiesAmount: declaration.totalDuty ?? undefined,
      taxesAmount: declaration.totalTaxes ?? undefined,
    },
  })
  if (declaration.totalDuty != null) {
    await db.freightCost.create({ data: { shipmentId: declaration.shipmentId, type: "duty", amount: declaration.totalDuty as never, currency: "USD" } })
  }
  const otherTaxes = Number(declaration.totalTaxes ?? 0) - Number(declaration.totalDuty ?? 0)
  if (otherTaxes > 0) {
    await db.freightCost.create({ data: { shipmentId: declaration.shipmentId, type: "tax", amount: otherTaxes, currency: "USD" } })
  }
}

/** Maps a Shipment (+ cargo lines, PO, supplier, org) into a create-payload-shaped prefill — the anti-retyping requirement. Returned data is not persisted; the caller merges it with any explicit overrides before createDeclaration(). */
export async function prefillFromShipment(orgId: string, shipmentId: string, declarationType: string): Promise<Partial<CustomsDeclarationInput>> {
  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({
    where: { id: shipmentId },
    include: {
      org: { select: { name: true, address: true, country: true, taxId: true, currency: true } },
      po: { include: { supplier: { select: { id: true, name: true, address: true, country: true, taxId: true, currency: true } } } },
      cargoLines: true,
      carrier: { select: { id: true, name: true } },
    },
  })
  if (!shipment) throw new CustomsDeclarationError("Shipment not found", 404)

  const supplier = shipment.po?.supplier ?? null

  const lines: CustomsDeclarationLineInput[] = shipment.cargoLines.map((cl, i) => ({
    itemNumber: i + 1,
    productId: cl.productId ?? undefined,
    poLineId: cl.poLineId ?? undefined,
    shipmentCargoLineId: cl.id,
    description: cl.description,
    packageType: cl.packageType ?? undefined,
    numberOfPackages: cl.numberOfPackages ?? undefined,
    hsCode: cl.hsCode ?? undefined,
    hsDescription: cl.hsDescription ?? undefined,
    countryOfOrigin: cl.countryOfOrigin ?? undefined,
    qty: Number(cl.qty),
    unit: cl.unit,
    grossWeightKg: cl.grossWeightKg ? Number(cl.grossWeightKg) : undefined,
    netWeightKg: cl.netWeightKg ? Number(cl.netWeightKg) : undefined,
    volumeCbm: cl.volumeCbm ? Number(cl.volumeCbm) : undefined,
    dangerousGoods: cl.dangerousGoods,
    requiredPermits: cl.requiredPermits ?? undefined,
    importRestrictions: cl.importRestrictions ?? undefined,
    dutyRatePercent: cl.dutyRatePercent ? Number(cl.dutyRatePercent) : undefined,
    vatRatePercent: cl.vatRatePercent ? Number(cl.vatRatePercent) : undefined,
    exciseRatePercent: cl.exciseRatePercent ? Number(cl.exciseRatePercent) : undefined,
    invoiceCurrency: shipment.org.currency,
  }))

  return {
    declarationType: declarationType as CustomsDeclarationInput["declarationType"],
    shipmentId: shipment.id,
    poId: shipment.poId ?? undefined,
    portOfLoading: shipment.originPort,
    portOfDischarge: shipment.destPort,
    countryOfOrigin: shipment.originCountry ?? undefined,
    countryOfDestination: shipment.destCountry ?? undefined,
    modeOfTransport: shipment.mode as CustomsDeclarationInput["modeOfTransport"],
    masterBlNumber: shipment.masterBlNumber ?? undefined,
    houseBlNumber: shipment.houseBlNumber ?? undefined,
    customsProcedureCode: shipment.customsProcedureCode ?? undefined,
    incoterm: shipment.incoterm ?? undefined,
    incotermLocation: shipment.incotermLocation ?? undefined,
    exchangeRate: shipment.exchangeRate ? Number(shipment.exchangeRate) : undefined,
    transporterCarrierId: shipment.carrierId ?? undefined,
    declarationCurrency: shipment.org.currency,

    exporterSupplierId: supplier?.id,
    exporterName: supplier?.name,
    exporterAddress: supplier?.address ?? undefined,
    exporterCountry: supplier?.country,
    exporterTaxId: supplier?.taxId ?? undefined,

    consigneeName: declarationType === "IMPORT" ? shipment.org.name : (shipment.customerName ?? undefined),
    consigneeAddress: declarationType === "IMPORT" ? (shipment.org.address ?? undefined) : undefined,
    consigneeCountry: declarationType === "IMPORT" ? (shipment.org.country ?? undefined) : undefined,
    consigneeTaxId: declarationType === "IMPORT" ? (shipment.org.taxId ?? undefined) : undefined,

    lines,
  }
}

/** Public "scan to verify" lookup — no session, no orgId, plain prisma with an explicit field allowlist. Returns null below SUBMITTED so a QR on a draft printout can never "verify" as genuine. */
export async function getPublicDeclarationVerification(token: string) {
  const declaration = await prisma.customsDeclaration.findUnique({
    where: { verifyToken: token },
    select: {
      declarationNumber: true,
      version: true,
      declarationType: true,
      status: true,
      createdAt: true,
      org: { select: { name: true } },
    },
  })
  if (!declaration) return null
  if (declaration.status === "DRAFT" || declaration.status === "DOCUMENTS_ATTACHED" || declaration.status === "VALIDATED") return null

  return {
    declarationNumber: declaration.declarationNumber,
    version: declaration.version,
    declarationType: declaration.declarationType,
    status: declaration.status,
    issuingOrganization: declaration.org.name,
    createdAt: declaration.createdAt,
    disclaimer: "This confirms a declaration exists in the issuing organization's system. It is not a customs authority clearance.",
  }
}
