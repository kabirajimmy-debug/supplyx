import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { getCachedOrFetch, invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { supplierSchema } from "@/lib/validations/supplier"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const supplier = await getCachedOrFetch(
    orgId,
    `suppliers:detail:${id}`,
    () =>
      tenantDb(orgId).supplier.findUnique({
        where: { id },
        include: {
          contacts: true,
          documents: true,
          certifications: true,
          products: { select: { id: true, sku: true, name: true, status: true } },
        },
      }),
    { ttlSeconds: 60, tags: ["suppliers"] }
  )

  if (!supplier) return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
  return NextResponse.json(supplier)
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  const data = supplierSchema.parse(body)

  const db = tenantDb(orgId)
  const before = await db.supplier.findUnique({ where: { id }, include: { contacts: true } })
  if (!before) return NextResponse.json({ error: "Supplier not found" }, { status: 404 })

  const supplier = await db.supplier.update({
    where: { id },
    data: {
      name: data.name,
      country: data.country,
      address: data.address || null,
      website: data.website || null,
      moq: data.moq,
      leadTimeDays: data.leadTimeDays,
      incoterms: data.incoterms,
      currency: data.currency,
      bankName: data.bankName,
      bankAccountName: data.bankAccountName,
      bankAccountNumber: data.bankAccountNumber,
      bankSwiftCode: data.bankSwiftCode,
      bankCountry: data.bankCountry,
      bankIban: data.bankIban || null,
      paymentTerms: data.paymentTerms || null,
      notes: data.notes,
      contacts: {
        deleteMany: {},
        create: data.contacts.map((c) => ({
          name: c.name,
          title: c.title || null,
          email: c.email || null,
          phone: c.phone || null,
          isPrimary: c.isPrimary,
        })),
      },
    },
    include: { contacts: true },
  })

  await logAudit({
    orgId,
    userId: user.id,
    action: "update",
    entityType: "Supplier",
    entityId: supplier.id,
    before,
    after: supplier,
  })

  await invalidateTag(orgId, "suppliers")

  return NextResponse.json(supplier)
})
