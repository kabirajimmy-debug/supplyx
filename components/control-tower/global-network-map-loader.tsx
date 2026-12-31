"use client"

import dynamic from "next/dynamic"
import { Skeleton } from "@/components/ui/skeleton"

// Leaflet reads `window`/`document` at import time, so it can only run in
// the browser — ssr: false is required here, not optional.
const GlobalNetworkMap = dynamic(() => import("@/components/control-tower/global-network-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-full rounded-xl" />,
})

export function GlobalNetworkMapLoader() {
  return <GlobalNetworkMap />
}
