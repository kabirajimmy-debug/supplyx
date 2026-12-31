// Pure, no server imports — safe to use from both server lib code and client components.
export type DocumentStatus = "active" | "expiring_soon" | "expired" | "no_expiry"

/** Computed live from expiryDate — never stored, so it's always accurate without a background job. */
export function computeDocumentStatus(expiryDate: Date | null, warningDays = 30): DocumentStatus {
  if (!expiryDate) return "no_expiry"
  const daysLeft = (expiryDate.getTime() - Date.now()) / 86_400_000
  if (daysLeft < 0) return "expired"
  if (daysLeft <= warningDays) return "expiring_soon"
  return "active"
}
