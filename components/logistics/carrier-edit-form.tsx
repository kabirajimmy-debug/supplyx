"use client"

import { useCarrier } from "@/hooks/use-carriers"
import { CarrierForm } from "@/components/logistics/carrier-form"

export function CarrierEditForm({ id }: { id: string }) {
  const { data: carrier } = useCarrier(id)
  return <CarrierForm carrier={carrier} />
}
