import { opsvisionUrl } from "@/lib/opsvision-config"

/**
 * SupplyX follows the same rule as every OPSVision app: a new company gets a 2-day trial, then
 * subscribes on OPSVision (ops-vision.com), where the OPSVision Super Admin approves the payment.
 *
 * The trial's end is stored in Organization.opsAccessUntil, the "access until" date SupplyX
 * already enforces everywhere (pages, API, API keys). When the company subscribes on OPSVision,
 * signing in with OPSVision replaces it with OPSVision's paid-until date.
 */
export const TRIAL_DAYS = 2

export const opsRegisterUrl = `${opsvisionUrl}/register`

/** Status and access date for a company that is starting its trial now. */
export function trialStart(now: Date = new Date()) {
  return { status: "TRIAL" as const, opsAccessUntil: new Date(now.getTime() + TRIAL_DAYS * 86_400_000) }
}

/** Whether this company's own 2-day trial (not an OPSVision plan) has ended. */
export function isTrialEnded(org: { status: string; opsTenantId?: string | null; opsAccessUntil?: Date | null }, now: Date = new Date()): boolean {
  return org.status === "TRIAL" && !org.opsTenantId && Boolean(org.opsAccessUntil) && org.opsAccessUntil! <= now
}
