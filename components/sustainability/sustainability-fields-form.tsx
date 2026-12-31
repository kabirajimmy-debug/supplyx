"use client"

import { Leaf, Users, Scale } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { SustainabilityFormDraft } from "@/lib/validations/sustainability"

function toCsv(values: string[]) {
  return values.join(", ")
}

function fromCsv(value: string): string[] {
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

interface Props {
  draft: SustainabilityFormDraft
  onChange: (draft: SustainabilityFormDraft) => void
}

/**
 * The shared Environmental/Social/Governance question set — used
 * identically by the org's own sustainability profile form
 * (components/sustainability/sustainability-profile-form.tsx) and the
 * public supplier questionnaire (components/sustainability/public-
 * sustainability-form.tsx), so the two capture paths never drift apart.
 * Every field is optional; nothing here defaults an unanswered question to
 * a value that looks like a real answer.
 */
export function SustainabilityFieldsForm({ draft, onChange }: Props) {
  function set<K extends keyof SustainabilityFormDraft>(key: K, value: SustainabilityFormDraft[K]) {
    onChange({ ...draft, [key]: value })
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Leaf className="size-4 text-success" /> Environmental
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Renewable energy share (%)</Label>
            <Input type="number" min={0} max={100} value={draft.renewableEnergyPercent} onChange={(e) => set("renewableEnergyPercent", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Energy consumption (kWh)</Label>
            <Input type="number" min={0} value={draft.energyConsumptionKwh} onChange={(e) => set("energyConsumptionKwh", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Water consumption (m³)</Label>
            <Input type="number" min={0} value={draft.waterConsumptionM3} onChange={(e) => set("waterConsumptionM3", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Waste generated (tonnes)</Label>
            <Input type="number" min={0} value={draft.wasteGeneratedTonnes} onChange={(e) => set("wasteGeneratedTonnes", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Waste recycled (%)</Label>
            <Input type="number" min={0} max={100} value={draft.wasteRecycledPercent} onChange={(e) => set("wasteRecycledPercent", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Hazardous waste (tonnes)</Label>
            <Input type="number" min={0} value={draft.hazardousWasteTonnes} onChange={(e) => set("hazardousWasteTonnes", e.target.value)} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Environmental certifications</Label>
            <Textarea
              rows={2}
              defaultValue={toCsv(draft.environmentalCertifications)}
              onChange={(e) => set("environmentalCertifications", fromCsv(e.target.value))}
              placeholder="Comma-separated, e.g. ISO 14001, FSC"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Environmental notes</Label>
            <Textarea rows={2} value={draft.environmentalNotes} onChange={(e) => set("environmentalNotes", e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="size-4 text-info" /> Social
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm">
            <Checkbox checked={draft.hasHumanRightsPolicy} onCheckedChange={(c) => set("hasHumanRightsPolicy", !!c)} />
            Has a human rights policy
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm">
            <Checkbox checked={draft.hasHealthSafetyPolicy} onCheckedChange={(c) => set("hasHealthSafetyPolicy", !!c)} />
            Has a health &amp; safety policy
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm">
            <Checkbox checked={draft.childLaborPolicyInPlace} onCheckedChange={(c) => set("childLaborPolicyInPlace", !!c)} />
            Has a child/forced-labor prevention policy
          </label>
          <div className="space-y-1">
            <Label>Workplace injury rate (per 100 workers)</Label>
            <Input type="number" min={0} value={draft.workplaceInjuryRatePer100} onChange={(e) => set("workplaceInjuryRatePer100", e.target.value)} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Social certifications</Label>
            <Textarea
              rows={2}
              defaultValue={toCsv(draft.socialCertifications)}
              onChange={(e) => set("socialCertifications", fromCsv(e.target.value))}
              placeholder="Comma-separated, e.g. SA8000, Fair Trade"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Social notes</Label>
            <Textarea rows={2} value={draft.socialNotes} onChange={(e) => set("socialNotes", e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Scale className="size-4 text-violet" /> Governance
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm">
            <Checkbox checked={draft.hasAntiCorruptionPolicy} onCheckedChange={(c) => set("hasAntiCorruptionPolicy", !!c)} />
            Has an anti-corruption/anti-bribery policy
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm">
            <Checkbox checked={draft.hasCodeOfConduct} onCheckedChange={(c) => set("hasCodeOfConduct", !!c)} />
            Has a supplier code of conduct
          </label>
          <div className="space-y-1">
            <Label>Last audit date</Label>
            <Input type="date" value={draft.lastAuditDate} onChange={(e) => set("lastAuditDate", e.target.value)} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Audit findings summary</Label>
            <Textarea rows={2} value={draft.auditFindingsSummary} onChange={(e) => set("auditFindingsSummary", e.target.value)} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Governance certifications</Label>
            <Textarea
              rows={2}
              defaultValue={toCsv(draft.governanceCertifications)}
              onChange={(e) => set("governanceCertifications", fromCsv(e.target.value))}
              placeholder="Comma-separated"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Governance notes</Label>
            <Textarea rows={2} value={draft.governanceNotes} onChange={(e) => set("governanceNotes", e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Provenance</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Reporting period start</Label>
            <Input type="date" value={draft.reportingPeriodStart} onChange={(e) => set("reportingPeriodStart", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Reporting period end</Label>
            <Input type="date" value={draft.reportingPeriodEnd} onChange={(e) => set("reportingPeriodEnd", e.target.value)} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Verification status</Label>
            <Select value={draft.verificationStatus} onValueChange={(v) => v && set("verificationStatus", v as SustainabilityFormDraft["verificationStatus"])}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SELF_DECLARED">Self-declared</SelectItem>
                <SelectItem value="THIRD_PARTY_VERIFIED">Third-party verified</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-ink-faint">
              Be honest here — this is shown to whoever views this data, exactly as labeled. Never presented as
              verified unless it actually has been.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
