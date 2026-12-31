/** Great-circle geometry shared by the movements API (live positions) and the map (route arcs). */

export type LngLat = [number, number]

const RAD = Math.PI / 180

/** Angular distance between two points, in radians. */
function angle(a: LngLat, b: LngLat) {
  const [lng1, lat1, lng2, lat2] = [a[0] * RAD, a[1] * RAD, b[0] * RAD, b[1] * RAD]
  const h = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2
  return 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function distanceKm(a: LngLat, b: LngLat) {
  return angle(a, b) * 6371
}

/** The point a fraction `t` (0–1) of the way along the great circle from a to b. */
export function interpolate(a: LngLat, b: LngLat, t: number): LngLat {
  const d = angle(a, b)
  if (d < 1e-9) return a
  const [lng1, lat1, lng2, lat2] = [a[0] * RAD, a[1] * RAD, b[0] * RAD, b[1] * RAD]
  const f1 = Math.sin((1 - t) * d) / Math.sin(d)
  const f2 = Math.sin(t * d) / Math.sin(d)
  const x = f1 * Math.cos(lat1) * Math.cos(lng1) + f2 * Math.cos(lat2) * Math.cos(lng2)
  const y = f1 * Math.cos(lat1) * Math.sin(lng1) + f2 * Math.cos(lat2) * Math.sin(lng2)
  const z = f1 * Math.sin(lat1) + f2 * Math.sin(lat2)
  return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.sqrt(x * x + y * y)) / RAD]
}

/**
 * A great-circle arc as a polyline. Longitudes are unwrapped so a route
 * across the Pacific stays one continuous line (it may run past ±180, which
 * the map renders correctly) instead of jumping across the whole world.
 */
export function arc(a: LngLat, b: LngLat, from = 0, to = 1): LngLat[] {
  const steps = Math.max(2, Math.ceil((angle(a, b) / RAD) * Math.abs(to - from) / 2.5))
  const points: LngLat[] = []
  for (let i = 0; i <= steps; i++) {
    const p = interpolate(a, b, from + ((to - from) * i) / steps)
    const prev = points[points.length - 1]
    if (prev) {
      while (p[0] - prev[0] > 180) p[0] -= 360
      while (p[0] - prev[0] < -180) p[0] += 360
    }
    points.push(p)
  }
  return points
}
