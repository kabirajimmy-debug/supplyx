// Light country -> code mapping used for human-readable internal codes
// (carrier codes, warehouse codes). Not a full ISO-3166 table — falls back
// to the first two letters of whatever the user typed, which is good
// enough for an internal ID and never blocks record creation on getting
// the "official" code exactly right.
export const COUNTRY_CODES: Record<string, string> = {
  Uganda: "UG",
  Kenya: "KE",
  Tanzania: "TZ",
  Rwanda: "RW",
  Burundi: "BI",
  "South Sudan": "SS",
  "DR Congo": "CD",
  "Democratic Republic of the Congo": "CD",
  Ethiopia: "ET",
  Somalia: "SO",
  Nigeria: "NG",
  "South Africa": "ZA",
  Egypt: "EG",
  China: "CN",
  India: "IN",
  "United States": "US",
  "United Kingdom": "GB",
  Germany: "DE",
  "United Arab Emirates": "AE",
  UAE: "AE",
}

export function countryCode(country?: string | null) {
  if (!country) return "XX"
  return COUNTRY_CODES[country] ?? (country.replace(/[^a-zA-Z]/g, "").slice(0, 2).toUpperCase() || "XX")
}
