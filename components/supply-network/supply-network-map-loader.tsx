"use client"

import dynamic from "next/dynamic"
import { Skeleton } from "@/components/ui/skeleton"

// maplibre touches window/document at import time, so it can only load in the browser.
export const SupplyNetworkMapLoader = dynamic(() => import("@/components/supply-network/supply-network-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-[480px] w-full rounded-xl" />,
})
