"use client"

import { useState } from "react"
import { toast } from "sonner"

import { useIntegrationSettings, useSaveIntegrationSettings, type IntegrationSetting } from "@/hooks/use-integrations"
import { INTEGRATION_PROVIDERS } from "@/lib/validations/logistics"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/status-badge"
import { EfrisSettingsCard, MobileMoneySettingsCards } from "@/components/dashboard/connector-settings"

const PROVIDER_LABELS: Record<string, { title: string; description: string }> = {
  ASYCUDA_WORLD: {
    title: "ASYCUDA World",
    description: "UNCTAD's customs automation system used by Uganda Revenue Authority and many other national customs administrations.",
  },
  UGANDA_SINGLE_WINDOW: {
    title: "Uganda Electronic Single Window",
    description: "The platform for lodging standardized import/export/transit regulatory documents in Uganda.",
  },
  OTHER: {
    title: "Other customs system",
    description: "Any other national customs or trade authority system.",
  },
}

function ProviderCard({ provider, existing }: { provider: (typeof INTEGRATION_PROVIDERS)[number]; existing?: IntegrationSetting }) {
  const info = PROVIDER_LABELS[provider]
  const [label, setLabel] = useState(existing?.label ?? "")
  const [apiEndpoint, setApiEndpoint] = useState(existing?.apiEndpoint ?? "")
  const [apiKey, setApiKey] = useState(existing?.apiKey ?? "")
  const [notes, setNotes] = useState(existing?.notes ?? "")
  const saveMutation = useSaveIntegrationSettings()

  async function handleSave(enabled: boolean) {
    try {
      await saveMutation.mutateAsync({ provider, label: label || undefined, apiEndpoint: apiEndpoint || undefined, apiKey: apiKey || undefined, enabled, notes: notes || undefined })
      toast.success("Saved")
    } catch {
      toast.error("Couldn't save")
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-base">{info.title}</CardTitle>
          <CardDescription>{info.description}</CardDescription>
        </div>
        <StatusBadge label={existing?.enabled ? "Enabled" : "Not connected"} tone={existing?.enabled ? "success" : "faint"} />
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-ink-faint">
          No live connection exists yet — this only stores configuration for when a real integration is built.
          Nothing in this app currently submits data to {info.title} automatically.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Label</Label>
            <Input placeholder="e.g. Production account" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>API endpoint</Label>
            <Input placeholder="https://..." value={apiEndpoint} onChange={(e) => setApiEndpoint(e.target.value)} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>API key / credential</Label>
            <Input type="password" placeholder="Not set" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Notes</Label>
            <Textarea placeholder="Account references, contact at the authority, onboarding steps, etc." value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => handleSave(false)} disabled={saveMutation.isPending}>
            Save
          </Button>
          <Button size="sm" variant={existing?.enabled ? "outline" : "default"} onClick={() => handleSave(!existing?.enabled)} disabled={saveMutation.isPending}>
            {existing?.enabled ? "Disable" : "Mark enabled"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function IntegrationsSettings() {
  const { data } = useIntegrationSettings()
  const byProvider = new Map(data.settings.map((s) => [s.provider, s]))

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-ink">Tax authority</h3>
      <EfrisSettingsCard />
      <h3 className="pt-2 text-sm font-semibold text-ink">Mobile money collections</h3>
      <MobileMoneySettingsCards />
      <h3 className="pt-2 text-sm font-semibold text-ink">Customs systems</h3>
      <p className="text-sm text-ink-muted">
        These are placeholder connection slots for external customs and trade systems. Official customs declarations
        can only be lodged through the relevant authority&apos;s own system by a licensed clearing agent — this
        section exists so credentials are ready to plug in once a live integration is built for your market.
      </p>
      {INTEGRATION_PROVIDERS.map((provider) => (
        <ProviderCard key={provider} provider={provider} existing={byProvider.get(provider)} />
      ))}
    </div>
  )
}
