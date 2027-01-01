"use client"

import { useEffect, useRef } from "react"
import * as maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"

import type { SupplyNetwork } from "@/hooks/use-supply-network"
import { LANE_COLORS, NODE_COLORS, TIER_COLORS, type LayerKey } from "@/components/supply-network/map-style"

const GEOAPIFY_API_KEY = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY

// Same worker setup as the control-tower map (see global-network-map.tsx for why).
maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs")

const LAYER_IDS: Record<LayerKey, string[]> = {
  suppliers: ["nodes-supplier"],
  sites: ["nodes-site", "edges-site"],
  warehouses: ["nodes-warehouse"],
  customers: ["nodes-customer"],
  subTier: ["edges-subtier"],
  lanes: ["lanes"],
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)
}

function toGeoJson(network: SupplyNetwork) {
  const byId = new Map(network.nodes.map((n) => [n.id, n]))
  const nodes = {
    type: "FeatureCollection" as const,
    features: network.nodes.map((n) => ({
      type: "Feature" as const,
      properties: {
        id: n.id,
        kind: n.kind,
        name: n.name,
        tier: Math.min(n.tier ?? 1, 4),
        country: n.country ?? "",
        approximate: n.approximate,
        siteType: n.siteType ?? "",
        riskScore: n.riskScore ?? -1,
        href: n.href,
      },
      geometry: { type: "Point" as const, coordinates: [n.lng, n.lat] },
    })),
  }
  const edges = {
    type: "FeatureCollection" as const,
    features: network.edges.flatMap((e) => {
      const a = byId.get(e.from)
      const b = byId.get(e.to)
      if (!a || !b) return []
      return [
        {
          type: "Feature" as const,
          properties: { kind: e.kind, label: e.label ?? "", criticality: e.criticality ?? "" },
          geometry: { type: "LineString" as const, coordinates: [[a.lng, a.lat], [b.lng, b.lat]] },
        },
      ]
    }),
  }
  const lanes = {
    type: "FeatureCollection" as const,
    features: network.lanes.flatMap((l) =>
      l.from && l.to
        ? [
            {
              type: "Feature" as const,
              properties: { key: l.key, shipments: l.shipments, delayedPercent: l.delayedPercent, modes: l.modes.join(", ") },
              geometry: { type: "LineString" as const, coordinates: [[l.from.lng, l.from.lat], [l.to.lng, l.to.lat]] },
            },
          ]
        : [],
    ),
  }
  return { nodes, edges, lanes }
}

export default function SupplyNetworkMap({ network, visible }: { network: SupplyNetwork; visible: Record<LayerKey, boolean> }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const loadedRef = useRef(false)
  const visibleRef = useRef(visible)

  useEffect(() => {
    visibleRef.current = visible
  }, [visible])

  useEffect(() => {
    if (!containerRef.current || !GEOAPIFY_API_KEY) return
    const { nodes, edges, lanes } = toGeoJson(network)
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: `https://maps.geoapify.com/v1/styles/positron/style.json?apiKey=${GEOAPIFY_API_KEY}`,
      center: [20, 15],
      zoom: 1.6,
      scrollZoom: false,
      attributionControl: false,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left")
    map.addControl(new maplibregl.AttributionControl({ compact: true }))
    const resizeObserver = new ResizeObserver(() => map.resize())
    resizeObserver.observe(containerRef.current)

    map.on("load", () => {
      map.resize()
      map.addSource("lanes", { type: "geojson", data: lanes })
      map.addSource("edges", { type: "geojson", data: edges })
      map.addSource("nodes", { type: "geojson", data: nodes })

      map.addLayer({
        id: "lanes",
        type: "line",
        source: "lanes",
        layout: { "line-cap": "round" },
        paint: {
          "line-color": ["case", [">=", ["get", "delayedPercent"], 30], LANE_COLORS.delayed, LANE_COLORS.normal],
          "line-width": ["interpolate", ["linear"], ["get", "shipments"], 1, 1.5, 10, 3, 50, 6],
          "line-opacity": 0.6,
        },
      })
      map.addLayer({
        id: "edges-site",
        type: "line",
        source: "edges",
        filter: ["==", ["get", "kind"], "site"],
        paint: { "line-color": NODE_COLORS.site, "line-width": 1, "line-opacity": 0.5 },
      })
      map.addLayer({
        id: "edges-subtier",
        type: "line",
        source: "edges",
        filter: ["==", ["get", "kind"], "sub-tier"],
        paint: {
          "line-color": TIER_COLORS[2],
          "line-width": ["case", ["==", ["get", "criticality"], "HIGH"], 2.5, 1.5],
          "line-dasharray": [2, 2],
        },
      })
      const ring = { "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 }
      map.addLayer({
        id: "nodes-customer",
        type: "circle",
        source: "nodes",
        filter: ["==", ["get", "kind"], "customer"],
        paint: { "circle-color": NODE_COLORS.customer, "circle-radius": 5, ...ring },
      })
      map.addLayer({
        id: "nodes-warehouse",
        type: "circle",
        source: "nodes",
        filter: ["==", ["get", "kind"], "warehouse"],
        paint: { "circle-color": NODE_COLORS.warehouse, "circle-radius": 6, ...ring },
      })
      map.addLayer({
        id: "nodes-site",
        type: "circle",
        source: "nodes",
        filter: ["==", ["get", "kind"], "site"],
        paint: { "circle-color": NODE_COLORS.site, "circle-radius": 4.5, ...ring },
      })
      map.addLayer({
        id: "nodes-supplier",
        type: "circle",
        source: "nodes",
        filter: ["==", ["get", "kind"], "supplier"],
        paint: {
          "circle-color": ["match", ["get", "tier"], 1, TIER_COLORS[1], 2, TIER_COLORS[2], 3, TIER_COLORS[3], TIER_COLORS[4]],
          "circle-radius": ["match", ["get", "tier"], 1, 7, 2, 6, 5],
          // High-risk suppliers get a red ring so risk is visible without a second color channel on the fill.
          "circle-stroke-color": ["case", [">=", ["get", "riskScore"], 70], LANE_COLORS.delayed, "#ffffff"],
          "circle-stroke-width": ["case", [">=", ["get", "riskScore"], 70], 3, 2],
        },
      })

      loadedRef.current = true
      for (const [key, ids] of Object.entries(LAYER_IDS) as [LayerKey, string[]][]) {
        for (const id of ids) map.setLayoutProperty(id, "visibility", visibleRef.current[key] ? "visible" : "none")
      }

      // Fit to everything that's on the map.
      const coords = nodes.features.map((f) => f.geometry.coordinates as [number, number])
      if (coords.length > 1) {
        const bounds = coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]))
        map.fitBounds(bounds, { padding: 60, maxZoom: 6, duration: 0 })
      } else if (coords.length === 1) {
        map.setCenter(coords[0])
        map.setZoom(4)
      }

      const nodeLayers = ["nodes-supplier", "nodes-site", "nodes-warehouse", "nodes-customer"]
      const popup = new maplibregl.Popup({ offset: 10, closeButton: true })
      for (const layer of nodeLayers) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"))
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""))
        map.on("click", layer, (e) => {
          const f = e.features?.[0]
          if (!f) return
          const p = f.properties as Record<string, string | number | boolean>
          const kindLabel =
            p.kind === "supplier" ? `Tier ${p.tier} supplier` : p.kind === "site" ? `Supplier site${p.siteType ? ` · ${String(p.siteType).toLowerCase()}` : ""}` : String(p.kind)
          popup
            .setLngLat((f.geometry as unknown as { coordinates: [number, number] }).coordinates)
            .setHTML(
              `<div style="font-size:13px;line-height:1.4">
                <p style="font-weight:600;margin:0">${escapeHtml(String(p.name))}</p>
                <p style="color:#5B6472;margin:2px 0 0;text-transform:capitalize">${escapeHtml(kindLabel)}${p.country ? ` · ${escapeHtml(String(p.country))}` : ""}</p>
                ${Number(p.riskScore) >= 0 ? `<p style="color:#5B6472;margin:2px 0 0">Risk score ${p.riskScore}/100</p>` : ""}
                ${p.approximate === true || p.approximate === "true" ? `<p style="color:#94A0AF;margin:2px 0 0">Approximate location (country centre)</p>` : ""}
                <a href="${escapeHtml(String(p.href))}" style="display:inline-block;margin-top:6px;color:#2C5EA8;font-weight:500">Open</a>
              </div>`,
            )
            .addTo(map)
        })
      }
      map.on("mouseenter", "lanes", () => (map.getCanvas().style.cursor = "pointer"))
      map.on("mouseleave", "lanes", () => (map.getCanvas().style.cursor = ""))
      map.on("click", "lanes", (e) => {
        const f = e.features?.[0]
        if (!f) return
        const p = f.properties as Record<string, string | number>
        popup
          .setLngLat(e.lngLat)
          .setHTML(
            `<div style="font-size:13px;line-height:1.4">
              <p style="font-weight:600;margin:0">${escapeHtml(String(p.key))}</p>
              <p style="color:#5B6472;margin:2px 0 0">${p.shipments} shipments · ${p.delayedPercent}% delayed</p>
              ${p.modes ? `<p style="color:#94A0AF;margin:2px 0 0">${escapeHtml(String(p.modes))}</p>` : ""}
            </div>`,
          )
          .addTo(map)
      })
    })

    return () => {
      loadedRef.current = false
      resizeObserver.disconnect()
      map.remove()
      mapRef.current = null
    }
  }, [network])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !loadedRef.current) return
    for (const [key, ids] of Object.entries(LAYER_IDS) as [LayerKey, string[]][]) {
      for (const id of ids) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible[key] ? "visible" : "none")
    }
  }, [visible])

  if (!GEOAPIFY_API_KEY) {
    return (
      <div className="flex h-[480px] items-center justify-center rounded-xl border border-border bg-muted text-sm text-ink-muted">
        Map tiles are not configured (NEXT_PUBLIC_GEOAPIFY_API_KEY is missing).
      </div>
    )
  }
  return <div ref={containerRef} className="h-[480px] w-full overflow-hidden rounded-xl border border-border" role="region" aria-label="Supply chain map" />
}
