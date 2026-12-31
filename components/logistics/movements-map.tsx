"use client"

import { useEffect, useRef, useState } from "react"
import * as maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { Globe2, Map as MapIcon, Maximize2 } from "lucide-react"

import type { Movement } from "@/hooks/use-logistics-movements"
import { arc, type LngLat } from "@/lib/great-circle"
import { MOVEMENT_COLORS, MOVEMENT_STATE_LABELS, movementColorKey } from "@/components/logistics/movement-states"

// Public key — meant for direct client-side use, same as any other map-tile provider key.
const GEOAPIFY_API_KEY = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY

// See components/control-tower/global-network-map.tsx for why the worker is served from /public.
maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs")

type Feature = { type: "Feature"; properties: Record<string, unknown>; geometry: { type: "LineString"; coordinates: LngLat[] } | { type: "Point"; coordinates: LngLat } }
const collection = (features: Feature[]) => ({ type: "FeatureCollection" as const, features })

function buildSources(movements: Movement[]) {
  const routes: Feature[] = []
  const travelled: Feature[] = []
  const ends: Feature[] = []
  const positions: Feature[] = []
  for (const m of movements) {
    const a: LngLat = [m.origin.lng, m.origin.lat]
    const b: LngLat = [m.dest.lng, m.dest.lat]
    const color = MOVEMENT_COLORS[movementColorKey(m)]
    const base = { id: m.id, color, state: m.state, moving: m.state === "moving" }
    const line = arc(a, b)
    routes.push({ type: "Feature", properties: base, geometry: { type: "LineString", coordinates: line } })
    if (m.progress > 0.01) travelled.push({ type: "Feature", properties: base, geometry: { type: "LineString", coordinates: arc(a, b, 0, m.progress) } })
    // End points share the unwrapped longitudes of the arc so they sit on the line when a route crosses the antimeridian.
    ends.push({ type: "Feature", properties: { ...base, role: "origin" }, geometry: { type: "Point", coordinates: line[0] } })
    ends.push({ type: "Feature", properties: { ...base, role: "dest" }, geometry: { type: "Point", coordinates: line[line.length - 1] } })
    if (m.state !== "delivered" && m.state !== "planned") {
      // A GPS checkpoint is plotted where it was recorded; an estimate sits on the arc.
      const at: LngLat = m.position.source === "gps" ? [m.position.lng, m.position.lat] : (arc(a, b, 0, Math.max(m.progress, 0.001)).at(-1) as LngLat)
      positions.push({ type: "Feature", properties: { ...base, gps: m.position.source === "gps" }, geometry: { type: "Point", coordinates: at } })
    }
  }
  return { routes: collection(routes), travelled: collection(travelled), ends: collection(ends), positions: collection(positions) }
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

function popupHtml(m: Movement) {
  const key = movementColorKey(m)
  const eta = m.eta ? new Date(m.eta).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "No ETA"
  return `
    <div style="font-family:inherit;font-size:12px;line-height:1.45;color:#0F172A;min-width:180px">
      <p style="font-weight:700;font-size:13px;margin:0">${escapeHtml(m.reference)}</p>
      <p style="margin:2px 0 0">${escapeHtml(m.origin.label)} → ${escapeHtml(m.dest.label)}</p>
      <p style="margin:4px 0 0;color:#475569">${escapeHtml(MOVEMENT_STATE_LABELS[key])}${m.delayed ? ` · ${m.daysLate} day${m.daysLate === 1 ? "" : "s"} late` : ""}</p>
      <p style="margin:2px 0 0;color:#475569">${escapeHtml(m.mode.toUpperCase())} · ETA ${escapeHtml(eta)}${m.carrier ? ` · ${escapeHtml(m.carrier)}` : ""}</p>
      <p style="margin:4px 0 0;color:#64748B">${m.position.source === "gps" ? "Position from a recorded GPS checkpoint" : "Position estimated from stage and schedule"}</p>
    </div>`
}

interface Props {
  movements: Movement[]
  selectedId: string | null
  onSelect: (id: string | null) => void
}

export default function MovementsMap({ movements, selectedId, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const readyRef = useRef(false)
  const popupRef = useRef<maplibregl.Popup | null>(null)
  const movementsRef = useRef(movements)
  const onSelectRef = useRef(onSelect)
  const fittedRef = useRef<string>("")
  const [globe, setGlobe] = useState(false)
  const [ready, setReady] = useState(false)
  // Bumped to rebuild the map from scratch if its render loop ever dies (see the recovery effect below).
  const [generation, setGeneration] = useState(0)

  useEffect(() => {
    movementsRef.current = movements
    onSelectRef.current = onSelect
  })

  const fit = (map: maplibregl.Map, list: Movement[], animate = true) => {
    if (list.length === 0) return
    // A collapsed or hidden container gives the camera nothing to fit into and can leave it with NaN values.
    const box = map.getContainer()
    if (box.clientWidth < 240 || box.clientHeight < 200) return
    try {
      const bounds = new maplibregl.LngLatBounds()
      for (const m of list) for (const p of arc([m.origin.lng, m.origin.lat], [m.dest.lng, m.dest.lat])) if (Number.isFinite(p[0]) && Number.isFinite(p[1])) bounds.extend(p)
      if (bounds.isEmpty()) return
      const camera = map.cameraForBounds(bounds, { padding: { top: 56, bottom: 56, left: 48, right: 48 }, maxZoom: 6 })
      const center = camera?.center ? maplibregl.LngLat.convert(camera.center) : null
      if (!camera || !center || !Number.isFinite(center.lng) || !Number.isFinite(center.lat) || !Number.isFinite(camera.zoom)) return
      map.stop()
      if (animate) map.easeTo({ center, zoom: camera.zoom, bearing: 0, pitch: 0, duration: 700 })
      else map.jumpTo({ center, zoom: camera.zoom, bearing: 0, pitch: 0 })
    } catch {
      // The map keeps its current view.
    }
  }

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || !GEOAPIFY_API_KEY) return
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: `https://maps.geoapify.com/v1/styles/dark-matter/style.json?apiKey=${GEOAPIFY_API_KEY}`,
      center: [30, 12],
      zoom: 1.4,
      attributionControl: false,
      cooperativeGestures: true,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left")
    map.addControl(new maplibregl.AttributionControl({ compact: true }))
    const resizeObserver = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0 && entry.contentRect.height > 0) map.resize()
    })
    resizeObserver.observe(containerRef.current)

    let frame = 0
    map.on("load", () => {
      map.resize()
      const empty = collection([])
      for (const id of ["routes", "travelled", "ends", "positions"]) map.addSource(id, { type: "geojson", data: empty })

      // The whole planned route, faint; dashed while the shipment hasn't departed.
      map.addLayer({ id: "routes-line", type: "line", source: "routes", filter: ["!=", ["get", "state"], "planned"], layout: { "line-cap": "round" }, paint: { "line-color": ["get", "color"], "line-width": 1.5, "line-opacity": 0.35 } })
      map.addLayer({ id: "routes-planned", type: "line", source: "routes", filter: ["==", ["get", "state"], "planned"], paint: { "line-color": ["get", "color"], "line-width": 1.5, "line-opacity": 0.6, "line-dasharray": [2, 3] } })
      // The part already covered, solid.
      map.addLayer({ id: "travelled-line", type: "line", source: "travelled", layout: { "line-cap": "round" }, paint: { "line-color": ["get", "color"], "line-width": 2.5, "line-opacity": 0.95 } })
      // A light dash that runs along routes still moving — the "live" cue.
      map.addLayer({ id: "routes-flow", type: "line", source: "routes", filter: ["==", ["get", "moving"], true], paint: { "line-color": "#FFFFFF", "line-width": 1.5, "line-opacity": 0.55, "line-dasharray": [0, 4, 3] } })
      map.addLayer({ id: "routes-selected", type: "line", source: "routes", filter: ["==", ["get", "id"], ""], layout: { "line-cap": "round" }, paint: { "line-color": "#FFFFFF", "line-width": 4, "line-opacity": 0.9 } })
      // Wide invisible line so thin routes are easy to hover and click.
      map.addLayer({ id: "routes-hit", type: "line", source: "routes", paint: { "line-color": "#000000", "line-width": 16, "line-opacity": 0 } })
      map.addLayer({
        id: "ends-circle",
        type: "circle",
        source: "ends",
        paint: {
          "circle-radius": 4,
          "circle-color": ["case", ["==", ["get", "role"], "dest"], ["get", "color"], "#0B1220"],
          "circle-stroke-color": ["get", "color"],
          "circle-stroke-width": 2,
        },
      })
      map.addLayer({ id: "positions-pulse", type: "circle", source: "positions", paint: { "circle-radius": 8, "circle-color": ["get", "color"], "circle-opacity": 0.3 } })
      map.addLayer({ id: "positions-circle", type: "circle", source: "positions", paint: { "circle-radius": 6, "circle-color": ["get", "color"], "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 2 } })

      const find = (e: maplibregl.MapLayerMouseEvent) => movementsRef.current.find((m) => m.id === e.features?.[0]?.properties?.id)
      for (const layer of ["positions-circle", "routes-hit", "ends-circle"]) {
        map.on("click", layer, (e) => {
          const m = find(e)
          if (m) onSelectRef.current(m.id)
        })
        map.on("mousemove", layer, (e) => {
          const m = find(e)
          if (!m) return
          map.getCanvas().style.cursor = "pointer"
          popupRef.current ??= new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12, maxWidth: "280px" })
          popupRef.current.setLngLat(e.lngLat).setHTML(popupHtml(m)).addTo(map)
        })
        map.on("mouseleave", layer, () => {
          map.getCanvas().style.cursor = ""
          popupRef.current?.remove()
        })
      }

      // Motion: a marching dash on moving routes and a breathing halo on live positions. Skipped for reduced-motion users.
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const dashes = [
          [0, 4, 3],
          [0.5, 4, 2.5],
          [1, 4, 2],
          [1.5, 4, 1.5],
          [2, 4, 1],
          [2.5, 4, 0.5],
          [3, 4, 0],
          [0, 0.5, 3, 3.5],
          [0, 1, 3, 3],
          [0, 1.5, 3, 2.5],
          [0, 2, 3, 2],
          [0, 2.5, 3, 1.5],
          [0, 3, 3, 1],
          [0, 3.5, 3, 0.5],
        ]
        let last = -1
        const tick = (time: number) => {
          if (mapRef.current !== map) return
          try {
            const step = Math.floor(time / 90) % dashes.length
            if (step !== last) {
              map.setPaintProperty("routes-flow", "line-dasharray", dashes[step])
              last = step
            }
            const phase = (time % 2000) / 2000
            map.setPaintProperty("positions-pulse", "circle-radius", 7 + phase * 12)
            map.setPaintProperty("positions-pulse", "circle-opacity", 0.4 * (1 - phase))
          } catch {
            return // decoration only — stop animating rather than break the map
          }
          frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
      }

      readyRef.current = true
      setReady(true)
    })

    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      popupRef.current?.remove()
      popupRef.current = null
      readyRef.current = false
      map.remove()
      mapRef.current = null
      fittedRef.current = ""
      setReady(false)
    }
  }, [generation])

  // If the map library's render loop throws it never recovers by itself and repeats the same
  // error on every frame. Rebuild the map once (flat, the most forgiving projection) instead.
  useEffect(() => {
    let rebuilt = 0
    const onError = (event: ErrorEvent) => {
      if (!/already running|Invalid LngLat/.test(event.message ?? "")) return
      event.preventDefault()
      const now = Date.now()
      if (now - rebuilt < 5000) return
      rebuilt = now
      setGlobe(false)
      setGeneration((g) => g + 1)
    }
    window.addEventListener("error", onError)
    return () => window.removeEventListener("error", onError)
  }, [])

  // Push data into the map whenever the movements change; re-fit only when the set of shipments changes, not on every poll.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const sources = buildSources(movements)
    for (const [id, data] of Object.entries(sources)) (map.getSource(id) as maplibregl.GeoJSONSource | undefined)?.setData(data)
    const signature = movements.map((m) => m.id).sort().join(",")
    if (signature !== fittedRef.current) {
      fit(map, movements, fittedRef.current !== "")
      fittedRef.current = signature
    }
  }, [movements, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    map.setFilter("routes-selected", ["==", ["get", "id"], selectedId ?? ""])
    const selected = movements.find((m) => m.id === selectedId)
    if (selected) fit(map, [selected])
    // Only re-centre when the selection itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    try {
      map.stop()
      map.setProjection({ type: globe ? "globe" : "mercator" })
    } catch {
      // Older map builds have no globe projection — the flat map simply stays.
    }
  }, [globe, ready])

  if (!GEOAPIFY_API_KEY) {
    return (
      <div className="flex h-[480px] flex-col items-center justify-center gap-1 rounded-xl bg-[#0B1220] text-center">
        <p className="text-sm font-semibold text-white">Map tiles not configured</p>
        <p className="max-w-xs text-xs text-white/70">Set NEXT_PUBLIC_GEOAPIFY_API_KEY to show the movements map. The board below still lists every shipment.</p>
      </div>
    )
  }

  return (
    <div className="relative h-[480px] overflow-hidden rounded-xl bg-[#0B1220]">
      <div ref={containerRef} className="size-full" />

      <div className="absolute top-3 right-3 z-10 flex gap-1.5">
        <button
          type="button"
          onClick={() => setGlobe((g) => !g)}
          className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B1220]/85 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-white/10"
          title={globe ? "Switch to the flat map" : "Switch to the 3D globe"}
        >
          {globe ? <MapIcon className="size-3.5" /> : <Globe2 className="size-3.5" />}
          {globe ? "Flat map" : "Globe"}
        </button>
        <button
          type="button"
          onClick={() => {
            onSelect(null)
            if (mapRef.current) fit(mapRef.current, movements)
          }}
          className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B1220]/85 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-white/10"
          title="Zoom to show every route"
        >
          <Maximize2 className="size-3.5" />
          All routes
        </button>
      </div>

      <div className="absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-x-3 gap-y-1 rounded-lg border border-white/15 bg-[#0B1220]/85 px-3 py-2 text-[11px] text-white/85 backdrop-blur-sm">
        {(Object.keys(MOVEMENT_COLORS) as (keyof typeof MOVEMENT_COLORS)[]).map((key) => (
          <span key={key} className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded-full" style={{ backgroundColor: MOVEMENT_COLORS[key] }} />
            {MOVEMENT_STATE_LABELS[key]}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-white bg-white/40" />
          Current position
        </span>
      </div>

      {movements.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <p className="rounded-lg bg-[#0B1220]/85 px-4 py-2 text-sm text-white/85">No shipments match this view.</p>
        </div>
      )}
    </div>
  )
}
