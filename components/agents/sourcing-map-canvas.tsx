"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import * as maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import type { OwnSupplierPin, SupplierIntelRecord } from "@/hooks/use-agents"
import { INTEL_COLORS } from "@/components/agents/intel-colors"

const GEOAPIFY_API_KEY = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY

// Same fixed worker path as the Control Tower map — see global-network-map.tsx for why it's served from public/.
maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs")

function markerEl(color: string, { approximate, selected, size }: { approximate: boolean; selected: boolean; size: number }) {
  const el = document.createElement("button")
  el.type = "button"
  el.style.width = `${selected ? size + 8 : size}px`
  el.style.height = `${selected ? size + 8 : size}px`
  el.style.borderRadius = "9999px"
  el.style.background = color
  el.style.border = approximate ? "2px dashed white" : "2px solid white"
  el.style.boxShadow = selected ? `0 0 0 3px ${color}55, 0 1px 4px rgba(0,0,0,0.5)` : "0 1px 3px rgba(0,0,0,0.4)"
  el.style.cursor = "pointer"
  return el
}

export default function SourcingMapCanvas({
  records,
  ownSuppliers,
  selectedId,
  onSelect,
}: {
  records: SupplierIntelRecord[]
  ownSuppliers: OwnSupplierPin[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!containerRef.current || !GEOAPIFY_API_KEY) return
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: `https://maps.geoapify.com/v1/styles/positron/style.json?apiKey=${GEOAPIFY_API_KEY}`,
      center: [30, 15],
      zoom: 1.6,
      attributionControl: false,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left")
    map.addControl(new maplibregl.AttributionControl({ compact: true }))
    const ro = new ResizeObserver(() => map.resize())
    ro.observe(containerRef.current)
    map.on("load", () => {
      map.resize()
      setLoaded(true)
    })
    return () => {
      ro.disconnect()
      map.remove()
      mapRef.current = null
      setLoaded(false)
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !loaded) return

    {
      for (const m of markersRef.current) m.remove()
      markersRef.current = []

      const bounds = new maplibregl.LngLatBounds()

      // Suppliers that only resolve to a country share one point — fan them out slightly so every one is visible.
      const stack = new Map<string, number>()
      for (const s of ownSuppliers) {
        const approximate = s.locationPrecision !== "address"
        let lng = s.longitude
        let lat = s.latitude
        if (approximate) {
          const key = `${lat.toFixed(3)},${lng.toFixed(3)}`
          const n = stack.get(key) ?? 0
          stack.set(key, n + 1)
          if (n > 0) {
            const ring = Math.ceil(n / 8)
            const angle = (n % 8) * (Math.PI / 4) + ring * 0.4
            lng += Math.cos(angle) * 0.35 * ring
            lat += Math.sin(angle) * 0.35 * ring
          }
        }
        const el = markerEl(INTEL_COLORS.OWN, { approximate, selected: false, size: 12 })
        el.title = `${s.name} — your supplier (${approximate ? `${s.country}, approximate location` : (s.address ?? s.country)})`
        el.addEventListener("click", (e) => {
          e.stopPropagation()
          router.push(`/dashboard/suppliers/${s.id}`)
        })
        markersRef.current.push(new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map))
        bounds.extend([lng, lat])
      }

      for (const r of records) {
        if (r.latitude == null || r.longitude == null) continue
        const el = markerEl(INTEL_COLORS[r.verificationStatus], { approximate: r.locationPrecision === "country", selected: r.id === selectedId, size: 16 })
        el.title = `${r.name} — ${[r.city, r.country].filter(Boolean).join(", ")}`
        el.addEventListener("click", (e) => {
          e.stopPropagation()
          onSelect(r.id)
        })
        markersRef.current.push(new maplibregl.Marker({ element: el }).setLngLat([r.longitude, r.latitude]).addTo(map))
        bounds.extend([r.longitude, r.latitude])
      }

      const selected = records.find((r) => r.id === selectedId)
      if (selected?.latitude != null && selected.longitude != null) {
        map.flyTo({ center: [selected.longitude, selected.latitude], zoom: Math.max(map.getZoom(), selected.locationPrecision === "country" ? 4 : 7) })
      } else if (!bounds.isEmpty()) {
        map.fitBounds(bounds, { padding: 60, maxZoom: 6, duration: 0 })
      }
    }
  }, [loaded, records, ownSuppliers, selectedId, onSelect, router])

  if (!GEOAPIFY_API_KEY) {
    return <div className="flex h-full items-center justify-center p-6 text-sm text-ink-muted">Map tiles aren&apos;t configured (NEXT_PUBLIC_GEOAPIFY_API_KEY).</div>
  }
  return <div ref={containerRef} className="h-full w-full" />
}
