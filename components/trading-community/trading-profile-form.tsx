"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { COMPANY_TYPES, tradingProfileSchema, type TradingProfileInput } from "@/lib/validations/trading-community"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { useOwnTradingProfile, useUpdateTradingProfile } from "@/hooks/use-trading-community"

const COMPANY_TYPE_LABELS: Record<(typeof COMPANY_TYPES)[number], string> = {
  manufacturer: "Manufacturer",
  supplier: "Supplier",
  distributor: "Distributor",
  buyer: "Buyer",
  logistics: "Logistics provider",
  customs: "Customs broker",
  service: "Service provider",
}

const VERIFICATION_TONE = {
  PENDING: "faint",
  UNDER_REVIEW: "info",
  VERIFIED: "success",
  REJECTED: "danger",
  SUSPENDED: "danger",
} as const

function toCsv(values: string[]) {
  return values.join(", ")
}

function fromCsv(value: string): string[] {
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

export function TradingProfileForm() {
  const { data: profile, isLoading } = useOwnTradingProfile()
  const updateMutation = useUpdateTradingProfile()

  const form = useForm<TradingProfileInput>({
    resolver: zodResolver(tradingProfileSchema),
    mode: "onTouched",
    values: profile
      ? {
          displayName: profile.displayName,
          tagline: profile.tagline ?? "",
          companyType: profile.companyType as (typeof COMPANY_TYPES)[number],
          countriesServed: profile.countriesServed,
          tradeCapabilities: profile.tradeCapabilities,
          certifications: profile.certifications,
          yearsInBusiness: profile.yearsInBusiness,
          isPublished: profile.isPublished,
        }
      : undefined,
    defaultValues: {
      displayName: "",
      tagline: "",
      companyType: "supplier",
      countriesServed: [],
      tradeCapabilities: [],
      certifications: [],
      yearsInBusiness: null,
      isPublished: false,
    },
  })

  async function onSubmit(data: TradingProfileInput) {
    try {
      await updateMutation.mutateAsync(data)
      toast.success("Trading profile saved")
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  if (isLoading) return null

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Trading Community profile</CardTitle>
            {profile && <StatusBadge label={profile.verificationStatus} tone={VERIFICATION_TONE[profile.verificationStatus]} />}
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-ink-faint">
              This is your organization&apos;s public trading identity — visible to other companies on the platform
              only once you publish it below. It never exposes anything from your private Suppliers, RFQs, or
              Purchase Orders.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="displayName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Display name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="companyType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company type</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {COMPANY_TYPES.map((t) => (
                            <SelectItem key={t} value={t}>
                              {COMPANY_TYPE_LABELS[t]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="tagline"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Tagline</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="A one-line pitch other companies see in search results" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="yearsInBusiness"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Years in business</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value === "" ? null : Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="countriesServed"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Countries served</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={2}
                        defaultValue={toCsv(field.value)}
                        onChange={(e) => field.onChange(fromCsv(e.target.value))}
                        placeholder="Comma-separated, e.g. Kenya, Uganda, Tanzania"
                      />
                    </FormControl>
                    <FormDescription>Comma-separated list of countries.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="tradeCapabilities"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Trade capabilities</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={2}
                        defaultValue={toCsv(field.value)}
                        onChange={(e) => field.onChange(fromCsv(e.target.value))}
                        placeholder="Comma-separated, e.g. bulk metal fabrication, cold chain logistics"
                      />
                    </FormControl>
                    <FormDescription>Comma-separated list of what you can offer trading partners.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="certifications"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Certifications</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={2}
                        defaultValue={toCsv(field.value)}
                        onChange={(e) => field.onChange(fromCsv(e.target.value))}
                        placeholder="Comma-separated, e.g. ISO 9001, ISO 14001"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isPublished"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2 flex flex-row items-center gap-2 rounded-lg border p-3">
                    <FormControl>
                      <Checkbox checked={!!field.value} onCheckedChange={(checked) => field.onChange(!!checked)} />
                    </FormControl>
                    <div className="space-y-1">
                      <FormLabel className="!mt-0 font-normal">Publish to the Trading Community</FormLabel>
                      <FormDescription>
                        Off by default. Turn this on when you&apos;re ready for other organizations on the platform
                        to discover this profile.
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
