import type { Organization, SubscriptionPlan, OrganizationStatus } from "@/generated/prisma/client"

/**
 * Pure, dependency-free entitlement/access-state helpers — deliberately with
 * zero imports from lib/session.ts or lib/api-auth.ts so those two can import
 * from here without any risk of a circular import. Each caller (a page
 * layout, an API route) does its own redirect/throw using the plain
 * booleans/strings these return.
 */

// documentLogo is left out of session loads (it can be large), so callers never rely on it.
export type OrgWithPlan = Omit<Organization, "documentLogo"> & { documentLogo?: string | null; subscriptionPlan: SubscriptionPlan | null }

/** Every module/feature key this org currently has access to: the plan's defaults, with per-org overrides applied on top (override wins either direction). */
export function resolveEntitlements(org: OrgWithPlan): Set<string> {
  const entitlements = new Set(org.subscriptionPlan?.modules ?? [])
  const overrides = (org.moduleOverrides as Record<string, boolean> | null) ?? {}
  for (const [key, enabled] of Object.entries(overrides)) {
    if (enabled) entitlements.add(key)
    else entitlements.delete(key)
  }
  return entitlements
}

export function hasEntitlement(org: OrgWithPlan, key: string): boolean {
  return resolveEntitlements(org).has(key)
}

export type OrgAccessState = "pending" | "restricted" | "ok"

const RESTRICTED_STATUSES: OrganizationStatus[] = ["SUSPENDED", "CANCELLED", "EXPIRED"]

/**
 * Whether an org currently allows normal app access at all (independent of per-module entitlements).
 * Access ends on opsAccessUntil: OPSVision's paid-until date, or the end of a 2-day trial (lib/trial.ts).
 */
export function resolveOrgAccessState(
  status: OrganizationStatus,
  opsAccessUntil?: Date | null,
  now: Date = new Date(),
): OrgAccessState {
  if (status === "PENDING") return "pending"
  if (RESTRICTED_STATUSES.includes(status)) return "restricted"
  if (opsAccessUntil && opsAccessUntil <= now) return "restricted"
  return "ok"
}

/** The message shown to a restricted org. */
export function restrictedMessage(org: { status: OrganizationStatus; opsTenantId?: string | null; opsAccessUntil?: Date | null }): string {
  if (org.status === "TRIAL" && !org.opsTenantId && org.opsAccessUntil && org.opsAccessUntil <= new Date()) {
    return "Your free trial has ended. Subscribe on OPSVision (ops-vision.com) to keep using SupplyX."
  }
  const status = ACCESS_RESTRICTED_MESSAGES[org.status]
  if (status) return status
  if (org.opsTenantId && org.opsAccessUntil && org.opsAccessUntil <= new Date()) {
    return "Your company's OPSVision plan for SupplyX has ended. Renew it on OPSVision (ops-vision.com/billing), then open SupplyX again from OPSVision."
  }
  return "Your organization's access is currently restricted."
}

export const ACCESS_RESTRICTED_MESSAGES: Partial<Record<OrganizationStatus, string>> = {
  SUSPENDED: "Your organization's access has been suspended. Contact your account administrator or Global Supply Chain Cloud support.",
  CANCELLED: "Your organization's subscription has been cancelled. Your data is preserved — contact support to reactivate.",
  EXPIRED: "Your organization's subscription has expired. Contact your account administrator to renew access.",
}
