import type { Organization, SubscriptionPlan, OrganizationStatus } from "@/generated/prisma/client"

/**
 * Pure, dependency-free entitlement/access-state helpers — deliberately with
 * zero imports from lib/session.ts or lib/api-auth.ts so those two can import
 * from here without any risk of a circular import. Each caller (a page
 * layout, an API route) does its own redirect/throw using the plain
 * booleans/strings these return.
 */

export type OrgWithPlan = Organization & { subscriptionPlan: SubscriptionPlan | null }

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

/** Whether an org's OrganizationStatus currently allows normal app access at all (independent of per-module entitlements). */
export function resolveOrgAccessState(status: OrganizationStatus): OrgAccessState {
  if (status === "PENDING") return "pending"
  if (RESTRICTED_STATUSES.includes(status)) return "restricted"
  return "ok"
}

export const ACCESS_RESTRICTED_MESSAGES: Partial<Record<OrganizationStatus, string>> = {
  SUSPENDED: "Your organization's access has been suspended. Contact your account administrator or Global Supply Chain Cloud support.",
  CANCELLED: "Your organization's subscription has been cancelled. Your data is preserved — contact support to reactivate.",
  EXPIRED: "Your organization's subscription has expired. Contact your account administrator to renew access.",
}
