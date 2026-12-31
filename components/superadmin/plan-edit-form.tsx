"use client"

import { useSuperAdminPlan } from "@/hooks/use-superadmin-plans"
import { PlanForm } from "@/components/superadmin/plan-form"

export function PlanEditForm({ id }: { id: string }) {
  const { data } = useSuperAdminPlan(id)
  return <PlanForm plan={data.plan} />
}
