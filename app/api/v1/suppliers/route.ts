import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { getCachedOrFetch, invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { supplierSchema } from "@/lib/validations/supplier"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)

  const page = Math.max(1, Number(searchParams.get("page") ?? "1"))
  const pageSize = Math.min(200, Math.max(1, Number(searchParams.get("pageSize") ?? "100")))
  const status = searchParams.get("status") ?? undefined
  const q = searchParams.get("q")?.trim() ?? undefined

  const cacheKey = `suppliers:list:${page}:${pageSize}:${status ?? "all"}:${q ?? ""}`

  const result = await getCachedOrFetch(
    orgId,
    cacheKey,
    async () => {
      const db = tenantDb(orgId)
      const where = {
        ...(status ? { status: status as never } : {}),
        ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
      }

      const [suppliers, total] = await Promise.all([
        db.supplier.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: { contacts: { select: { id: true, name: true, isPrimary: true } }, _count: { select: { products: true } } },
        }),
        db.supplier.count({ where }),
      ])

      return { suppliers, total, page, pageSize }
    },
    { ttlSeconds: 60, tags: ["suppliers"] }
  )

  return NextResponse.json(result)
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = supplierSchema.parse(body)

  const db = tenantDb(orgId)
  const supplier = await db.supplier.create({
    data: {
      // tenantDb() also stamps orgId at runtime; passed explicitly here only
      // to satisfy the static Prisma input type (see lib/audit.ts).
      orgId,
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
    action: "create",
    entityType: "Supplier",
    entityId: supplier.id,
    after: supplier,
  })

  await invalidateTag(orgId, "suppliers")

  return NextResponse.json(supplier, { status: 201 })
})
