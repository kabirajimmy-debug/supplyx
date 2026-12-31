// Approximate country-centroid coordinates, used only where a more precise
// location isn't available (e.g. plotting a Supplier on the Global Network
// Map — Supplier has no lat/long of its own, only a country name). This is
// a deliberate approximation, not a real address geocode; the map UI labels
// these markers accordingly rather than implying street-level precision.
// Same country set as lib/country-codes.ts.
export const COUNTRY_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  Uganda: { lat: 1.3733, lng: 32.2903 },
  Kenya: { lat: -0.0236, lng: 37.9062 },
  Tanzania: { lat: -6.369, lng: 34.8888 },
  Rwanda: { lat: -1.9403, lng: 29.8739 },
  Burundi: { lat: -3.3731, lng: 29.9189 },
  "South Sudan": { lat: 6.877, lng: 31.307 },
  "DR Congo": { lat: -4.0383, lng: 21.7587 },
  "Democratic Republic of the Congo": { lat: -4.0383, lng: 21.7587 },
  Ethiopia: { lat: 9.145, lng: 40.4897 },
  Somalia: { lat: 5.1521, lng: 46.1996 },
  Nigeria: { lat: 9.082, lng: 8.6753 },
  "South Africa": { lat: -30.5595, lng: 22.9375 },
  Egypt: { lat: 26.8206, lng: 30.8025 },
  China: { lat: 35.8617, lng: 104.1954 },
  India: { lat: 20.5937, lng: 78.9629 },
  Canada: { lat: 56.1304, lng: -106.3468 },
  "United States": { lat: 37.0902, lng: -95.7129 },
  "United Kingdom": { lat: 55.3781, lng: -3.436 },
  UK: { lat: 55.3781, lng: -3.436 },
  Germany: { lat: 51.1657, lng: 10.4515 },
  "United Arab Emirates": { lat: 23.4241, lng: 53.8478 },
  UAE: { lat: 23.4241, lng: 53.8478 },
  US: { lat: 37.0902, lng: -95.7129 },
  USA: { lat: 37.0902, lng: -95.7129 },
}

const LOWERCASE_LOOKUP = new Map(Object.entries(COUNTRY_CENTROIDS).map(([name, coords]) => [name.toLowerCase(), coords]))

export function countryCentroid(country?: string | null) {
  if (!country) return null
  return COUNTRY_CENTROIDS[country] ?? LOWERCASE_LOOKUP.get(country.toLowerCase()) ?? null
}
