"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import * as maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { Search, X, Loader2 } from "lucide-react"

import { useControlTowerMap, type MapMarker } from "@/hooks/use-control-tower-map"
import { useProductSupplierSearch, type ProductSupplierMatch } from "@/hooks/use-product-supplier-search"
import { StatusBadge } from "@/components/status-badge"

// Public key — meant for direct client-side use, same as any other map-tile provider key.
const GEOAPIFY_API_KEY = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY

// maplibre-gl v6 is ESM-only and loads its web worker from a separate file at
// runtime. Bundling the worker via `new URL(..., import.meta.url)` gets it
// served, but Turbopack/webpack hash and split it from the sibling chunk it
// relative-imports (`maplibre-gl-shared.mjs`), so that import 404s and the
// worker fails to initialize — tile data then never gets parsed, leaving a
// blank canvas with no maplibre `error` event (the failure never reaches
// maplibre's own error handling). Serving both files together from `public/`
// at a fixed path sidesteps the bundler entirely.
maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs")

// Legend colors per the brief: warehouse = blue, supplier = purple, shipment = green (on-time) / red (delayed).
// Carrier isn't in the brief's legend but needs its own hue to stay distinguishable — teal.
const MARKER_COLORS: Record<MapMarker["type"], string> = {
  warehouse: "#2C5EA8", // secondary blue
  supplier: "#6B4FA8", // purple
  carrier: "#0C7C8C", // teal
}

// Search-result highlight colors — deliberately different from the base
// supplier-dot purple above, so a product search's matches stand out from
// the map's normal always-on markers.
const SEARCH_COLORS = { local: "#059669", international: "#3B82F6" } // emerald / bright blue

/**
 * Geoapify's raster tiles have no language parameter at all (confirmed
 * against their docs) — only vector tiles support relabeling, via editing
 * each symbol layer's text-field expression after the style loads. This is
 * Geoapify's own documented approach (their "map localization" tutorial),
 * not a hack: https://www.geoapify.com/map-language-localize-labels-on-the-map/
 */
function localizeMapLabels(map: maplibregl.Map, lang: string) {
  const layers = map.getStyle()?.layers ?? []
  for (const layer of layers) {
    if (layer.type !== "symbol") continue
    const textField = map.getLayoutProperty(layer.id, "text-field")
    if (!textField) continue
    map.setLayoutProperty(layer.id, "text-field", [
      "coalesce",
      ["get", `name:${lang}`],
      ["get", "name:latin"],
      ["get", "name"],
    ])
  }
}

function shipmentGeoJson(lines: { id: string; delayed: boolean; originLat: number; originLng: number; destLat: number; destLng: number }[]) {
  return {
    type: "FeatureCollection" as const,
    features: lines.map((line) => ({
      type: "Feature" as const,
      properties: { delayed: line.delayed },
      geometry: {
        type: "LineString" as const,
        coordinates: [
          [line.originLng, line.originLat],
          [line.destLng, line.destLat],
        ],
      },
    })),
  }
}

function markerElement(color: string, size = 14) {
  const el = document.createElement("div")
  el.style.width = `${size}px`
  el.style.height = `${size}px`
  el.style.borderRadius = "9999px"
  el.style.background = color
  el.style.border = "2px solid white"
  el.style.boxShadow = "0 1px 3px rgba(0,0,0,0.4)"
  el.style.cursor = "pointer"
  return el
}

export default function GlobalNetworkMap() {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const searchMarkersRef = useRef<maplibregl.Marker[]>([])
  const { data } = useControlTowerMap()
  const hasData = data.markers.length > 0 || data.shipmentLines.length > 0

  const [query, setQuery] = useState("")
  const [isFocused, setIsFocused] = useState(false)
  const { data: searchResult, isFetching: isSearching } = useProductSupplierSearch(query)
  const hasActiveSearch = query.trim().length >= 2
  const showDropdown = isFocused && hasActiveSearch

  useEffect(() => {
    if (!containerRef.current || !hasData || !GEOAPIFY_API_KEY) return

    const center: [number, number] = data.markers.length > 0 ? [data.markers[0].lng, data.markers[0].lat] : [20, 10]
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: `https://maps.geoapify.com/v1/styles/positron/style.json?apiKey=${GEOAPIFY_API_KEY}`,
      center,
      zoom: 3,
      scrollZoom: false,
      attributionControl: false,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left")
    map.addControl(new maplibregl.AttributionControl({ compact: true }))

    // MapLibre can initialize before its container has settled into its
    // final size (this map sits inside nested Suspense boundaries, so the
    // container's layout isn't guaranteed final on the frame the map is
    // constructed) — without this, the WebGL canvas can get stuck at a
    // stale/zero size and render blank until the window happens to resize.
    const resizeObserver = new ResizeObserver(() => map.resize())
    resizeObserver.observe(containerRef.current)

    map.on("load", () => {
      map.resize()
      localizeMapLabels(map, "en")

      for (const m of data.markers) {
        const popupHtml = `
          <div style="font-family:inherit;font-size:13px;line-height:1.4">
            <p style="font-weight:600;margin:0">${escapeHtml(m.label)}</p>
            ${m.sublabel ? `<p style="color:#5B6472;margin:2px 0 0">${escapeHtml(m.sublabel)}</p>` : ""}
            <p style="color:#94A0AF;text-transform:capitalize;margin:4px 0 0">${m.type}${m.approximate ? " · approximate location" : ""}</p>
          </div>
        `
        new maplibregl.Marker({ element: markerElement(MARKER_COLORS[m.type]) })
          .setLngLat([m.lng, m.lat])
          .setPopup(new maplibregl.Popup({ offset: 10 }).setHTML(popupHtml))
          .addTo(map)
      }

      if (data.shipmentLines.length > 0) {
        map.addSource("shipment-lines", { type: "geojson", data: shipmentGeoJson(data.shipmentLines) })
        map.addLayer({
          id: "shipment-lines-layer",
          type: "line",
          source: "shipment-lines",
          paint: {
            "line-color": ["case", ["get", "delayed"], "#C0392B", "#1E8E5A"],
            "line-width": 2,
            "line-opacity": 0.85,
          },
        })
      }
    })

    return () => {
      resizeObserver.disconnect()
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasData])

  // Product-search highlight layer — a separate, independently-managed set of
  // markers so the base map's own render loop above never needs to change.
  // Cleared and rebuilt every time the search results change; fit the view
  // to the matches so a global search is actually visible without manual panning.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    for (const marker of searchMarkersRef.current) marker.remove()
    searchMarkersRef.current = []

    const suppliers = searchResult?.suppliers ?? []
    if (suppliers.length === 0) return

    const bounds = new maplibregl.LngLatBounds()
    for (const s of suppliers) {
      const color = s.isLocal ? SEARCH_COLORS.local : SEARCH_COLORS.international
      const popupHtml = `
        <div style="font-family:inherit;font-size:13px;line-height:1.4">
          <p style="font-weight:600;margin:0">${escapeHtml(s.name)}</p>
          <p style="color:#5B6472;margin:2px 0 0">${escapeHtml(s.country)} · ${s.isLocal ? "Local" : "International"}</p>
          <p style="color:#94A0AF;margin:4px 0 0">${s.matchType === "confirmed" ? "Supplies" : "Same category as"}: ${escapeHtml(s.matchedProducts.join(", "))}</p>
        </div>
      `
      const marker = new maplibregl.Marker({ element: markerElement(color, 22) })
        .setLngLat([s.lng, s.lat])
        .setPopup(new maplibregl.Popup({ offset: 14 }).setHTML(popupHtml))
        .addTo(map)
      searchMarkersRef.current.push(marker)
      bounds.extend([s.lng, s.lat])
    }

    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, { padding: 48, maxZoom: 5, duration: 500 })
    }
  }, [searchResult])

  return (
    <div className="space-y-3">
      <div className="relative h-80 overflow-hidden rounded-xl border border-border">
        {/* Always-present backdrop — behind the real map tiles when they load, and the
            fallback visual whenever they don't (no data, no API key, or a blank WebGL
            canvas from the worker-loading issue described above) instead of plain white. */}
        <Image src="/supply-chain-hero.png" alt="" fill sizes="(min-width: 1024px) 66vw, 100vw" className="object-cover" />

        {hasData && GEOAPIFY_API_KEY ? (
          <div ref={containerRef} className="relative z-10 size-full" />
        ) : (
          <div className="relative z-10 flex size-full flex-col items-center justify-center gap-1 text-center">
            <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(10,15,36,0.55)_0%,rgba(10,15,36,0.78)_100%)]" />
            <p className="text-sm font-semibold text-white">
              {GEOAPIFY_API_KEY ? "No geocoded locations yet" : "Map tiles not configured"}
            </p>
            <p className="max-w-xs text-xs text-white/70">
              {GEOAPIFY_API_KEY
                ? "Add coordinates to a warehouse or carrier, or capture door-to-door shipment coordinates, to see them here."
                : "Set NEXT_PUBLIC_GEOAPIFY_API_KEY to enable the map."}
            </p>
          </div>
        )}

        <div className="absolute top-3 left-1/2 z-20 w-[min(22rem,calc(100%-5.5rem))] -translate-x-1/2 sm:left-auto sm:right-3 sm:translate-x-0">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setTimeout(() => setIsFocused(false), 150)}
              placeholder="Find suppliers for a product..."
              className="h-9 w-full rounded-full border border-border bg-card/95 pr-8 pl-9 text-sm text-ink shadow-[var(--shadow-md)] outline-none backdrop-blur-sm placeholder:text-ink-faint focus:border-secondary-blue focus:ring-3 focus:ring-secondary-blue/20"
            />
            {isSearching ? (
              <Loader2 className="absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 animate-spin text-ink-faint" />
            ) : (
              query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-ink-faint hover:text-ink"
                  aria-label="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              )
            )}

            {showDropdown && (
              <div className="absolute top-full right-0 z-30 mt-2 w-[22rem] max-w-[calc(100vw-3rem)] overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
                <ProductSupplierResults isSearching={isSearching} result={searchResult ?? null} />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
        <LegendDot color={MARKER_COLORS.warehouse} label="Warehouse" />
        <LegendDot color={MARKER_COLORS.supplier} label="Supplier (approximate)" />
        <LegendDot color={MARKER_COLORS.carrier} label="Carrier" />
        <LegendLine color="#1E8E5A" label="Shipment on schedule" />
        <LegendLine color="#C0392B" label="Shipment delayed" />
        {hasActiveSearch && (
          <>
            <LegendDot color={SEARCH_COLORS.local} label="Local match" />
            <LegendDot color={SEARCH_COLORS.international} label="International match" />
          </>
        )}
      </div>
    </div>
  )
}

function ProductSupplierResults({
  isSearching,
  result,
}: {
  isSearching: boolean
  result: { matchedProductCount: number; suppliers: ProductSupplierMatch[]; localCount: number; internationalCount: number } | null
}) {
  if (isSearching && !result) {
    return <p className="p-4 text-sm text-ink-faint">Searching suppliers...</p>
  }
  if (!result || result.suppliers.length === 0) {
    return (
      <p className="p-4 text-sm text-ink-faint">
        {result && result.matchedProductCount === 0
          ? "No matching products found."
          : "No suppliers with a known location match this product yet."}
      </p>
    )
  }

  return (
    <div>
      <p className="border-b border-border bg-muted/40 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {result.suppliers.length} potential supplier{result.suppliers.length === 1 ? "" : "s"} · {result.localCount} local ·{" "}
        {result.internationalCount} international
      </p>
      <ul className="max-h-72 divide-y divide-border overflow-y-auto">
        {result.suppliers.map((s) => (
          <li key={s.id}>
            <Link href={s.href} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-muted">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{s.name}</p>
                <p className="truncate text-xs text-ink-muted">
                  {s.country} · {s.matchType === "confirmed" ? "Supplies" : "Same category as"}: {s.matchedProducts.join(", ")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <StatusBadge label={s.isLocal ? "Local" : "International"} tone={s.isLocal ? "success" : "info"} />
                {s.matchType === "category" && <StatusBadge label="Same category" tone="faint" />}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  )
}

function LegendLine({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-0.5 w-3" style={{ backgroundColor: color }} />
      {label}
    </span>
  )
}
