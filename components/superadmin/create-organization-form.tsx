"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"

import { useCreateSuperAdminOrganization } from "@/hooks/use-superadmin-organizations"
import { useSuperAdminPlansOptions } from "@/hooks/use-superadmin-plans"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ApiError } from "@/lib/api-client"

export function CreateOrganizationForm() {
  const { data: plansData } = useSuperAdminPlansOptions()
  const createMutation = useCreateSuperAdminOrganization()

  const [name, setName] = useState("")
  const [country, setCountry] = useState("")
  const [address, setAddress] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [taxId, setTaxId] = useState("")
  const [currency, setCurrency] = useState("USD")
  const [status, setStatus] = useState<"ACTIVE" | "TRIAL">("TRIAL")
  const [subscriptionPlanId, setSubscriptionPlanId] = useState("")
  const [adminName, setAdminName] = useState("")
  const [adminEmail, setAdminEmail] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [result, setResult] = useState<{ tenantCode: string; inviteUrl: string; emailSent: boolean } | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsSubmitting(true)
    try {
      const res = await createMutation.mutateAsync({
        name,
        country: country || undefined,
        address: address || undefined,
        phone: phone || undefined,
        email: email || undefined,
        taxId: taxId || undefined,
        currency,
        status,
        subscriptionPlanId: subscriptionPlanId || undefined,
        adminName,
        adminEmail,
      })
      setResult({ tenantCode: res.organization.tenantCode, inviteUrl: res.inviteUrl, emailSent: res.emailSent })
      toast.success(`${res.organization.name} provisioned`)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't provision organisation")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (result) {
    return (
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="text-base">Organisation ready</CardTitle>
          <CardDescription>Tenant ID: {result.tenantCode}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="text-ink-muted">
            {result.emailSent
              ? "An invitation email has been sent to the organisation's admin."
              : "Email delivery isn't configured — share this invite link with the organisation's admin directly:"}
          </p>
          {!result.emailSent && (
            <p className="break-all rounded-lg bg-muted p-3 font-mono text-xs text-ink">{result.inviteUrl}</p>
          )}
          <div className="flex gap-2">
            <Button render={<Link href="/superadmin/organizations" />} nativeButton={false}>
              View organisations
            </Button>
            <Button variant="outline" onClick={() => setResult(null)}>
              Provision another
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Company information</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="name">Organisation name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="country">Country</Label>
            <Input id="country" value={country} onChange={(e) => setCountry(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="currency">Currency</Label>
            <Input id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="address">Address</Label>
            <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="email">Company email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="taxId">Tax / registration ID</Label>
            <Input id="taxId" value={taxId} onChange={(e) => setTaxId(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Subscription</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Initial status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as "ACTIVE" | "TRIAL")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TRIAL">Trial</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Plan</Label>
            <Select value={subscriptionPlanId || "__none"} onValueChange={(v) => setSubscriptionPlanId(v === "__none" ? "" : String(v))}>
              <SelectTrigger>
                <SelectValue placeholder="No plan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">No plan</SelectItem>
                {plansData?.plans.filter((p) => p.isActive).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Initial organisation admin</CardTitle>
          <CardDescription>They&apos;ll receive an invite to set their password and sign in.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="adminName">Admin name</Label>
            <Input id="adminName" value={adminName} onChange={(e) => setAdminName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="adminEmail">Admin email</Label>
            <Input id="adminEmail" type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required />
          </div>
        </CardContent>
      </Card>

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Provisioning..." : "Provision organisation"}
      </Button>
    </form>
  )
}
