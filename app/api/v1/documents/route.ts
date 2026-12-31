import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { ingestDocument } from "@/lib/ai/knowledge"
import { z } from "zod"

const createDocumentSchema = z.object({
  category: z.string().min(1).default("General"),
  fileUrl: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z.string().optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
})

export interface DocumentRow {
  id: string
  source: "general" | "supplier" | "carrier" | "customs" | "transport_job" | "permit" | "customs_declaration"
  category: string
  fileName: string
  fileUrl: string
  linkedLabel: string | null
  linkedHref: string | null
  createdAt: string
  uploadedBy: string | null
  deletable: boolean
}

/**
 * A read-only aggregation across every place a document can already be
 * attached in this app (supplier/carrier/customs/transport-job documents,
 * trade permits) plus the general-purpose Document table for anything not
 * tied to one of those. Nothing is duplicated or re-stored — this just
 * reads each source table (through its tenant-scoped parent, per the
 * SupplierDocument/CarrierDocument/etc. convention in lib/tenant-db.ts) and
 * flattens them into one shape. Only "general" rows can be deleted here —
 * the specialized ones are managed from their own module.
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const [generalDocs, suppliers, carriers, shipments, transportJobs, permits, customsDeclarations] = await Promise.all([
    db.document.findMany({ include: { uploadedBy: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    db.supplier.findMany({
      where: { documents: { some: {} } },
      select: { id: true, name: true, documents: true },
    }),
    db.carrier.findMany({
      where: { documents: { some: { fileUrl: { not: null } } } },
      select: { id: true, name: true, documents: true },
    }),
    db.shipment.findMany({
      where: { documents: { some: {} } },
      select: { id: true, referenceNumber: true, documents: true },
    }),
    db.transportJob.findMany({
      where: { documents: { some: {} } },
      select: { id: true, jobNumber: true, documents: true },
    }),
    db.tradePermit.findMany({ where: { fileUrl: { not: null } } }),
    db.customsDeclaration.findMany({
      where: { documents: { some: {} }, isCurrentVersion: true },
      select: { id: true, declarationNumber: true, documents: true },
    }),
  ])

  const rows: DocumentRow[] = []

  for (const doc of generalDocs) {
    rows.push({
      id: doc.id,
      source: "general",
      category: doc.entityType,
      fileName: doc.fileName,
      fileUrl: doc.fileUrl,
      linkedLabel: null,
      linkedHref: null,
      createdAt: doc.createdAt.toISOString(),
      uploadedBy: doc.uploadedBy.name,
      deletable: true,
    })
  }

  for (const supplier of suppliers) {
    for (const d of supplier.documents) {
      rows.push({
        id: d.id,
        source: "supplier",
        category: d.type.replaceAll("_", " "),
        fileName: d.fileName,
        fileUrl: d.fileUrl,
        linkedLabel: supplier.name,
        linkedHref: `/dashboard/suppliers/${supplier.id}`,
        createdAt: d.createdAt.toISOString(),
        uploadedBy: null,
        deletable: false,
      })
    }
  }

  for (const carrier of carriers) {
    for (const d of carrier.documents) {
      if (!d.fileUrl) continue
      rows.push({
        id: d.id,
        source: "carrier",
        category: d.type.replaceAll("_", " "),
        fileName: d.fileName ?? d.type,
        fileUrl: d.fileUrl,
        linkedLabel: carrier.name,
        linkedHref: `/dashboard/logistics/carriers/${carrier.id}`,
        createdAt: d.createdAt.toISOString(),
        uploadedBy: null,
        deletable: false,
      })
    }
  }

  for (const shipment of shipments) {
    for (const d of shipment.documents) {
      rows.push({
        id: d.id,
        source: "customs",
        category: d.type.replaceAll("_", " "),
        fileName: d.fileName,
        fileUrl: d.fileUrl,
        linkedLabel: shipment.referenceNumber ?? shipment.id,
        linkedHref: `/dashboard/logistics/shipments/${shipment.id}`,
        createdAt: d.createdAt.toISOString(),
        uploadedBy: null,
        deletable: false,
      })
    }
  }

  for (const job of transportJobs) {
    for (const d of job.documents) {
      rows.push({
        id: d.id,
        source: "transport_job",
        category: d.type.replaceAll("_", " "),
        fileName: d.fileName,
        fileUrl: d.fileUrl,
        linkedLabel: job.jobNumber ?? job.id,
        linkedHref: `/dashboard/logistics/transport/${job.id}`,
        createdAt: d.createdAt.toISOString(),
        uploadedBy: null,
        deletable: false,
      })
    }
  }

  for (const permit of permits) {
    if (!permit.fileUrl) continue
    rows.push({
      id: permit.id,
      source: "permit",
      category: permit.type.replaceAll("_", " "),
      fileName: permit.fileName ?? permit.type,
      fileUrl: permit.fileUrl,
      linkedLabel: permit.permitNumber,
      linkedHref: `/dashboard/logistics/permits`,
      createdAt: permit.createdAt.toISOString(),
      uploadedBy: null,
      deletable: false,
    })
  }

  for (const declaration of customsDeclarations) {
    for (const d of declaration.documents) {
      rows.push({
        id: d.id,
        source: "customs_declaration",
        category: d.type.replaceAll("_", " "),
        fileName: d.fileName,
        fileUrl: d.fileUrl,
        linkedLabel: declaration.declarationNumber,
        linkedHref: `/dashboard/logistics/customs/declarations/${declaration.id}`,
        createdAt: d.createdAt.toISOString(),
        uploadedBy: null,
        deletable: false,
      })
    }
  }

  rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  return NextResponse.json({ documents: rows })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = createDocumentSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const document = await db.document.create({
    data: {
      orgId,
      entityType: data.category,
      entityId: "general",
      fileUrl: data.fileUrl,
      fileName: data.fileName,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
      uploadedById: user.id,
    },
  })

  await logAudit({ orgId, userId: user.id, action: "upload", entityType: "Document", entityId: document.id, after: document })

  // Best-effort: SupplyX AI's Knowledge Engine ingestion. Awaited (not
  // fire-and-forget) since this may run on a serverless function that
  // terminates once the response is sent, same reasoning as
  // lib/rfqs.ts's sendRfqToSuppliers() — but a failure here never fails
  // the upload itself, which has already succeeded.
  try {
    await ingestDocument(orgId, document.id)
  } catch (error) {
    console.error("Document ingestion failed:", error)
  }

  return NextResponse.json(document, { status: 201 })
})
