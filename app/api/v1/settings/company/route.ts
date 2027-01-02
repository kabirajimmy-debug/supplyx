import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { companyProfileSchema } from "@/lib/validations/organization"

export const GET = withApiErrors(async () => {
  const { orgId, org } = await requireApiSession()
  const logo = await tenantDb(orgId).organization.findUnique({ where: { id: orgId }, select: { documentLogo: true } })
  return NextResponse.json({ ...org, documentLogo: logo?.documentLogo ?? null })
})

export const PATCH = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org: before } = await requireApiSession()
  const body = await request.json()
  const data = companyProfileSchema.parse(body)

  const org = await tenantDb(orgId).organization.update({
    where: { id: orgId },
    data: {
      name: data.name,
      address: data.address || null,
      country: data.country || null,
      phone: data.phone || null,
      email: data.email || null,
      taxId: data.taxId || null,
      legalName: data.legalName || null,
      city: data.city || null,
      postalCode: data.postalCode || null,
      website: data.website || null,
      ...(data.currency ? { currency: data.currency.toUpperCase() } : {}),
      documentLocale: data.documentLocale || null,
      defaultPaymentTerms: data.defaultPaymentTerms || null,
      bankName: data.bankName || null,
      bankAccountName: data.bankAccountName || null,
      bankAccountNumber: data.bankAccountNumber || null,
      bankIban: data.bankIban || null,
      bankSwiftCode: data.bankSwiftCode || null,
      bankCountry: data.bankCountry || null,
      documentFooter: data.documentFooter || null,
      businessRegNumber: data.businessRegNumber || null,
      tradeName: data.tradeName || null,
      invoiceFormat: data.invoiceFormat || null,
      ...(data.allowSelfApproval !== undefined ? { allowSelfApproval: data.allowSelfApproval } : {}),
      ...(data.documentLogo !== undefined ? { documentLogo: data.documentLogo || null } : {}),
    },
  })

  await logAudit({ orgId, userId: user.id, action: "update", entityType: "Organization", entityId: orgId, before, after: org })

  return NextResponse.json(org)
})
