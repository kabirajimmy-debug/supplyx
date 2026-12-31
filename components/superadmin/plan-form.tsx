"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useCreateSuperAdminPlan, useUpdateSuperAdminPlan, type SubscriptionPlan, type PlanInput } from "@/hooks/use-superadmin-plans"
import { MODULE_KEYS, MODULE_LABELS, type ModuleKey } from "@/lib/modules"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ApiError } from "@/lib/api-client"

function numOrUndefined(value: string) {
  if (value.trim() === "") return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

export function PlanForm({ plan }: { plan?: SubscriptionPlan }) {
  const router = useRouter()
  const isEdit = !!plan
  const createMutation = useCreateSuperAdminPlan()
  const updateMutation = useUpdateSuperAdminPlan(plan?.id ?? "")

  const [key, setKey] = useState(plan?.key ?? "")
  const [name, setName] = useState(plan?.name ?? "")
  const [description, setDescription] = useState(plan?.description ?? "")
  const [monthlyPrice, setMonthlyPrice] = useState(plan?.monthlyPrice ?? "")
  const [annualPrice, setAnnualPrice] = useState(plan?.annualPrice ?? "")
  const [maxUsers, setMaxUsers] = useState(plan?.maxUsers?.toString() ?? "")
  const [maxWarehouses, setMaxWarehouses] = useState(plan?.maxWarehouses?.toString() ?? "")
  const [maxSuppliers, setMaxSuppliers] = useState(plan?.maxSuppliers?.toString() ?? "")
  const [maxProducts, setMaxProducts] = useState(plan?.maxProducts?.toString() ?? "")
  const [maxStorageGb, setMaxStorageGb] = useState(plan?.maxStorageGb?.toString() ?? "")
  const [supportLevel, setSupportLevel] = useState(plan?.supportLevel ?? "")
  const [isActive, setIsActive] = useState(plan?.isActive ?? true)
  const [isDefault, setIsDefault] = useState(plan?.isDefault ?? false)
  const [modules, setModules] = useState<Set<string>>(new Set(plan?.modules ?? []))
  const [isSubmitting, setIsSubmitting] = useState(false)

  function toggleModule(key: ModuleKey) {
    setModules((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsSubmitting(true)
    const payload: PlanInput = {
      key,
      name,
      description: description || undefined,
      monthlyPrice: numOrUndefined(String(monthlyPrice)),
      annualPrice: numOrUndefined(String(annualPrice)),
      maxUsers: numOrUndefined(maxUsers),
      maxWarehouses: numOrUndefined(maxWarehouses),
      maxSuppliers: numOrUndefined(maxSuppliers),
      maxProducts: numOrUndefined(maxProducts),
      maxStorageGb: numOrUndefined(maxStorageGb),
      supportLevel: supportLevel || undefined,
      modules: [...modules] as ModuleKey[],
      isActive,
      isDefault,
    }

    try {
      if (isEdit) {
        await updateMutation.mutateAsync(payload)
        toast.success("Plan updated")
      } else {
        await createMutation.mutateAsync(payload)
        toast.success("Plan created")
      }
      router.push("/superadmin/plans")
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't save plan")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Plan details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="key">Plan key</Label>
            <Input id="key" value={key} onChange={(e) => setKey(e.target.value)} placeholder="professional" disabled={isEdit} required />
          </div>
          <div>
            <Label htmlFor="name">Display name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Professional" required />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Input id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="monthlyPrice">Monthly price (USD)</Label>
            <Input id="monthlyPrice" type="number" min="0" step="0.01" value={monthlyPrice} onChange={(e) => setMonthlyPrice(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="annualPrice">Annual price (USD)</Label>
            <Input id="annualPrice" type="number" min="0" step="0.01" value={annualPrice} onChange={(e) => setAnnualPrice(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="maxUsers">Max users</Label>
            <Input id="maxUsers" type="number" min="1" value={maxUsers} onChange={(e) => setMaxUsers(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="maxWarehouses">Max warehouses</Label>
            <Input id="maxWarehouses" type="number" min="1" value={maxWarehouses} onChange={(e) => setMaxWarehouses(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="maxSuppliers">Max suppliers</Label>
            <Input id="maxSuppliers" type="number" min="1" value={maxSuppliers} onChange={(e) => setMaxSuppliers(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="maxProducts">Max products</Label>
            <Input id="maxProducts" type="number" min="1" value={maxProducts} onChange={(e) => setMaxProducts(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="maxStorageGb">Max storage (GB)</Label>
            <Input id="maxStorageGb" type="number" min="1" value={maxStorageGb} onChange={(e) => setMaxStorageGb(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="supportLevel">Support level</Label>
            <Input id="supportLevel" value={supportLevel} onChange={(e) => setSupportLevel(e.target.value)} placeholder="email / priority / dedicated" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Enabled modules</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {MODULE_KEYS.map((key) => (
            <label key={key} className="flex items-center gap-2 text-sm text-ink">
              <Checkbox checked={modules.has(key)} onCheckedChange={() => toggleModule(key)} />
              {MODULE_LABELS[key]}
            </label>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-wrap gap-6 pt-6">
          <label className="flex items-center gap-2 text-sm text-ink">
            <Checkbox checked={isActive} onCheckedChange={(checked) => setIsActive(checked === true)} />
            Active (selectable for new organisations)
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <Checkbox checked={isDefault} onCheckedChange={(checked) => setIsDefault(checked === true)} />
            Default plan for self-serve sign-ups
          </label>
        </CardContent>
      </Card>

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Saving..." : isEdit ? "Save changes" : "Create plan"}
      </Button>
    </form>
  )
}
