import "server-only"
import { prisma } from "@/lib/prisma"
import { SYSTEM_ROLE_ORG_ADMIN } from "@/lib/rbac"
import { opsvisionApiUrl, parseOpsClaims, type OpsClaims } from "@/lib/opsvision-config"

/** Fresh claims for the signed-in person, from OPSVision's userinfo. */
export async function fetchOpsClaims(accessToken: string | null): Promise<OpsClaims | null> {
  if (!accessToken) return null
  const res = await fetch(`${opsvisionApiUrl}/api/auth/oauth2/userinfo`, {
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) return null
  return parseOpsClaims(await res.json().catch(() => null))
}

function slugify(input: string) {
  return input.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "org"
}

export type LinkResult = { ok: true } | { ok: false; reason: "other-company" }

/**
 * Make sure the OPSVision company has an active SupplyX organization whose access runs until
 * OPSVision's paid-until date, and that this person belongs to it. Someone who already has a
 * SupplyX organization of their own brings it along on their first OPSVision sign-in.
 */
export async function linkOpsCompany(userId: string, claims: OpsClaims & { tenant: NonNullable<OpsClaims["tenant"]> }): Promise<LinkResult> {
  const until = claims.accessUntil ? new Date(claims.accessUntil) : null
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, include: { org: true } })
    let org = await tx.organization.findUnique({ where: { opsTenantId: claims.tenant.id } })

    if (!org && user.org) {
      if (user.org.opsTenantId && user.org.opsTenantId !== claims.tenant.id) return { ok: false, reason: "other-company" } as const
      org = user.org // adopt the person's existing organization, data included
    }
    if (org && user.orgId && user.orgId !== org.id) return { ok: false, reason: "other-company" } as const

    const plan =
      (process.env.OPSVISION_PLAN && (await tx.subscriptionPlan.findUnique({ where: { key: process.env.OPSVISION_PLAN } }))) ||
      (await tx.subscriptionPlan.findFirst({ where: { isDefault: true, isActive: true } }))

    if (!org) {
      let slug = slugify(claims.tenant.slug || claims.tenant.name)
      for (let i = 1; await tx.organization.findUnique({ where: { slug } }); i++) slug = `${slugify(claims.tenant.slug || claims.tenant.name)}-${i}`
      org = await tx.organization.create({ data: { name: claims.tenant.name, slug, status: "ACTIVE", subscriptionPlanId: plan?.id } })
    }

    // Access follows OPSVision: active until its paid-until date.
    await tx.organization.update({
      where: { id: org.id },
      data: {
        opsTenantId: claims.tenant.id,
        opsAccessUntil: until,
        status: "ACTIVE",
        plan: "active",
        billingStatus: "active",
        ...(org.subscriptionPlanId || !plan ? {} : { subscriptionPlanId: plan.id }),
      },
    })

    if (!user.orgId) {
      const admin =
        claims.role === "ADMIN" || !(await tx.user.count({ where: { orgId: org.id } }))
          ? await tx.role.findFirst({ where: { isSystem: true, name: SYSTEM_ROLE_ORG_ADMIN, orgId: null } })
          : null
      // Others start without a role; an Org Admin gives them one in SupplyX.
      await tx.user.update({ where: { id: userId }, data: { orgId: org.id, roleId: admin?.id ?? null } })
    }
    return { ok: true } as const
  })
}
