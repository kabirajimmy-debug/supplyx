import { getCachedOrFetch } from "@/lib/cache"
import { isValidHsCodeFormat } from "@/lib/hs-codes"

/**
 * Live HS/HTS code search against the U.S. International Trade Commission's
 * own public Harmonized Tariff Schedule API — the same REST endpoint
 * (https://hts.usitc.gov/reststop/search) that backs the USITC's own
 * official HTS search tool at hts.usitc.gov, discovered from that tool's
 * own published JS bundle. No API key, free, public-domain U.S. government
 * data — real results, not a static list this app maintains or guesses.
 *
 * IMPORTANT scope note: this is the U.S. Harmonized TARIFF Schedule (HTS),
 * a 10-digit U.S.-specific extension. Per the Maersk source cited in
 * lib/hs-codes.ts, only the first 6 digits of any HTS number are the
 * internationally standardized HS subheading — the 7th-10th digits and the
 * duty rates below are specifically the U.S. schedule and may not apply
 * outside U.S. import/export. Every UI surface using this must say so.
 */

export interface UsitcHtsResult {
  htsno: string
  description: string
  indent: number
  generalRate: string | null
  specialRate: string | null
  otherRate: string | null
  units: string[]
}

interface UsitcRawResult {
  htsno: string
  description: string
  indent: string
  general: string | null
  special: string | null
  other: string | null
  units: string[] | null
}

const USITC_SEARCH_URL = "https://hts.usitc.gov/reststop/search"

export function isHsLookupAvailable() {
  // No API key needed (it's a public government endpoint) — this only
  // exists so a future outage/deprecation has one place to flip off,
  // matching this app's isAiConfigured()/isEmbeddingConfigured() pattern.
  return true
}

/**
 * Searches the live USITC schedule by keyword or partial code. Network
 * failures degrade to an empty result (never thrown to the caller) — a
 * government API being briefly unreachable must never break the HS code
 * form, it should just fall back to manual entry.
 */
export async function searchUsitcHtsCodes(orgId: string, query: string, limit: number = 15): Promise<UsitcHtsResult[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  try {
    return await getCachedOrFetch(
      orgId,
      `hs-lookup:${trimmed.toLowerCase()}`,
      async () => {
        const res = await fetch(`${USITC_SEARCH_URL}?keyword=${encodeURIComponent(trimmed)}`, {
          signal: AbortSignal.timeout(8000),
        })
        if (!res.ok) return []

        const raw = (await res.json()) as UsitcRawResult[]
        return raw
          .filter((r) => r.htsno && r.description && isValidHsCodeFormat(r.htsno))
          .slice(0, limit)
          .map((r) => ({
            htsno: r.htsno,
            description: r.description,
            indent: Number(r.indent ?? 0),
            generalRate: r.general || null,
            specialRate: r.special || null,
            otherRate: r.other || null,
            units: r.units ?? [],
          }))
      },
      { ttlSeconds: 60 * 60 * 24, tags: ["hs-lookup"] } // tariff schedules change a few times a year at most — cache generously
    )
  } catch (error) {
    console.error("USITC HTS lookup failed (degrading to empty results):", error)
    return []
  }
}
