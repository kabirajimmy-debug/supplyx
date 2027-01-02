"use client"

import { useState } from "react"
import { toast } from "sonner"

import {
  useEfrisSettings,
  useMobileMoneySettings,
  useSaveEfris,
  useSaveMobileMoney,
  useTestEfris,
  type EfrisSettings,
  type MobileMoneyCredentials,
  type MobileMoneySettings,
} from "@/hooks/use-connectors"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/status-badge"
import { formatDate } from "@/lib/commerce"

const SELECT = "h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong")

function Untested() {
  return (
    <p className="rounded-md border border-amber/40 bg-amber/5 px-3 py-2 text-xs text-ink-muted">
      Built to the published specification but not yet tested against the live service. Try the test environment first and check the first few results by hand.
    </p>
  )
}

function EfrisForm({ initial }: { initial: EfrisSettings | null }) {
  const [environment, setEnvironment] = useState<EfrisSettings["environment"]>(initial?.environment ?? "TEST")
  const [endpointUrl, setEndpointUrl] = useState(initial?.endpointUrl ?? "")
  const [tin, setTin] = useState(initial?.tin ?? "")
  const [deviceNo, setDeviceNo] = useState(initial?.deviceNo ?? "")
  const [branchId, setBranchId] = useState(initial?.branchId ?? "")
  const save = useSaveEfris()
  const test = useTestEfris()

  async function submit(enabled: boolean) {
    try {
      await save.mutateAsync({ enabled, environment, endpointUrl: endpointUrl.trim() || null, tin: tin.trim() || null, deviceNo: deviceNo.trim() || null, branchId: branchId.trim() || null })
      toast.success(enabled ? "EFRIS turned on" : "Saved")
    } catch (e) {
      toast.error(errMsg(e))
    }
  }
  async function runTest() {
    try {
      const r = await test.mutateAsync()
      if (r.ok) toast.success(r.result)
      else toast.error(r.result)
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="efris-url">Offline Enabler URL</Label>
          <Input id="efris-url" placeholder="http://192.168.1.10:9880/efristcs/ws/tcsapp/getInformation" value={endpointUrl} onChange={(e) => setEndpointUrl(e.target.value)} />
          <p className="text-xs text-ink-muted">The address of URA&apos;s EFRIS Offline Enabler installed on your network. It must be reachable from this server.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="efris-tin">TIN</Label>
          <Input id="efris-tin" inputMode="numeric" value={tin} onChange={(e) => setTin(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="efris-device">Device number</Label>
          <Input id="efris-device" value={deviceNo} onChange={(e) => setDeviceNo(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="efris-branch">Branch ID (optional)</Label>
          <Input id="efris-branch" value={branchId} onChange={(e) => setBranchId(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="efris-env">Environment</Label>
          <select id="efris-env" className={SELECT} value={environment} onChange={(e) => setEnvironment(e.target.value as EfrisSettings["environment"])}>
            <option value="TEST">Test</option>
            <option value="PRODUCTION">Production</option>
          </select>
        </div>
      </div>
      {initial?.lastCheckedAt && (
        <p className="text-xs text-ink-muted">
          Last test {formatDate(initial.lastCheckedAt)}: {initial.lastCheckResult}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => submit(initial?.enabled ?? false)} disabled={save.isPending}>
          Save
        </Button>
        <Button size="sm" variant="outline" onClick={runTest} disabled={test.isPending || !initial?.endpointUrl}>
          {test.isPending ? "Testing..." : "Test connection"}
        </Button>
        {initial?.enabled ? (
          <Button size="sm" variant="destructive" onClick={() => submit(false)} disabled={save.isPending}>
            Turn off
          </Button>
        ) : (
          <Button size="sm" onClick={() => submit(true)} disabled={save.isPending}>
            Save and turn on
          </Button>
        )}
      </div>
    </div>
  )
}

export function EfrisSettingsCard() {
  const { data, isLoading } = useEfrisSettings()
  const s = data?.settings ?? null
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-base">URA EFRIS</CardTitle>
          <CardDescription>
            Fiscalise tax invoices with Uganda Revenue Authority when they are issued. URA&apos;s Fiscal Document Number, verification code and QR code replace the internal SX references.
          </CardDescription>
        </div>
        <StatusBadge label={s?.enabled ? "On" : "Off"} tone={s?.enabled ? "success" : "faint"} />
      </CardHeader>
      <CardContent className="space-y-3">
        <Untested />
        <p className="text-xs text-ink-muted">
          Each product sold needs its EFRIS commodity code (set on the product). If URA rejects an invoice it is still issued with internal SX references, and you can resend it from the invoice.
        </p>
        {isLoading ? <p className="text-sm text-ink-muted">Loading...</p> : <EfrisForm key={s?.lastCheckedAt ?? "new"} initial={s} />}
        {!!data?.recent.length && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink">Recent submissions</p>
            <ul className="divide-y divide-border rounded-md border border-border text-xs">
              {data.recent.slice(0, 8).map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-1.5">
                  <StatusBadge label={r.status} tone={r.status === "ACCEPTED" ? "success" : r.status === "REJECTED" ? "danger" : "warning"} />
                  <span className="font-mono">{r.interfaceCode}</span>
                  <span className="text-ink-muted">{formatDate(r.createdAt)}</span>
                  {r.message && <span className="min-w-0 flex-1 truncate text-ink-muted">{r.message}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

const MM_INFO: Record<MobileMoneySettings["provider"], { title: string; description: string }> = {
  MTN_MOMO: { title: "MTN Mobile Money", description: "Collections API (Request to Pay). From the MTN MoMo developer portal: API user, API key and the Collections subscription key." },
  AIRTEL_MONEY: { title: "Airtel Money", description: "Collections API from the Airtel Africa developer portal: client ID and client secret." },
}

function MobileMoneyCard({ s, canStoreSecrets }: { s: MobileMoneySettings; canStoreSecrets: boolean }) {
  const info = MM_INFO[s.provider]
  const [environment, setEnvironment] = useState(s.environment)
  const [targetEnvironment, setTargetEnvironment] = useState(s.targetEnvironment ?? "")
  const [currency, setCurrency] = useState(s.currency)
  const [creds, setCreds] = useState<MobileMoneyCredentials>({})
  const save = useSaveMobileMoney()
  const set = (k: keyof MobileMoneyCredentials) => (e: React.ChangeEvent<HTMLInputElement>) => setCreds((c) => ({ ...c, [k]: e.target.value }))
  const fields: [keyof MobileMoneyCredentials, string][] =
    s.provider === "MTN_MOMO"
      ? [
          ["apiUser", "API user (UUID)"],
          ["apiKey", "API key"],
          ["subscriptionKey", "Subscription key"],
        ]
      : [
          ["clientId", "Client ID"],
          ["clientSecret", "Client secret"],
        ]

  async function submit(enabled: boolean) {
    try {
      await save.mutateAsync({
        provider: s.provider,
        enabled,
        environment,
        baseUrl: s.baseUrl,
        targetEnvironment: targetEnvironment.trim() || null,
        country: s.country,
        currency: currency.trim().toUpperCase(),
        credentials: Object.values(creds).some(Boolean) ? creds : undefined,
      })
      setCreds({})
      toast.success(enabled ? `${info.title} turned on` : "Saved")
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-base">{info.title}</CardTitle>
          <CardDescription>{info.description}</CardDescription>
        </div>
        <StatusBadge label={s.enabled ? (s.environment === "SANDBOX" ? "On · sandbox" : "On") : "Off"} tone={s.enabled ? (s.environment === "SANDBOX" ? "warning" : "success") : "faint"} />
      </CardHeader>
      <CardContent className="space-y-3">
        <Untested />
        {environment === "SANDBOX" && <p className="text-xs text-ink-muted">In sandbox, requests go to test wallets and no payment is ever recorded on the invoice.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Environment</Label>
            <select className={SELECT} value={environment} onChange={(e) => setEnvironment(e.target.value as MobileMoneySettings["environment"])}>
              <option value="SANDBOX">Sandbox</option>
              <option value="PRODUCTION">Production</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Wallet currency</Label>
            <Input value={currency} maxLength={3} onChange={(e) => setCurrency(e.target.value)} />
          </div>
          {s.provider === "MTN_MOMO" && (
            <div className="space-y-1.5">
              <Label>Target environment</Label>
              <Input placeholder={environment === "SANDBOX" ? "sandbox" : "mtnuganda"} value={targetEnvironment} onChange={(e) => setTargetEnvironment(e.target.value)} />
            </div>
          )}
          {fields.map(([k, label]) => (
            <div key={k} className="space-y-1.5">
              <Label>{label}</Label>
              <Input type="password" autoComplete="off" placeholder={s.hasCredentials ? "Saved — leave blank to keep" : ""} value={creds[k] ?? ""} onChange={set(k)} disabled={!canStoreSecrets} />
            </div>
          ))}
        </div>
        <div className="space-y-1">
          <Label>Callback URL</Label>
          <Input readOnly value={s.callbackUrl} onFocus={(e) => e.currentTarget.select()} className="font-mono text-xs" />
          <p className="text-xs text-ink-muted">
            {s.provider === "AIRTEL_MONEY" ? "Register this URL in the Airtel developer portal." : "Sent with each request; MTN only calls back to an https address."} Callbacks are only a hint — the status is always re-checked with the provider before a payment is recorded.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => submit(s.enabled)} disabled={save.isPending}>
            Save
          </Button>
          {s.enabled ? (
            <Button size="sm" variant="destructive" onClick={() => submit(false)} disabled={save.isPending}>
              Turn off
            </Button>
          ) : (
            <Button size="sm" onClick={() => submit(true)} disabled={save.isPending}>
              Save and turn on
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export function MobileMoneySettingsCards() {
  const { data, isLoading } = useMobileMoneySettings()
  if (isLoading || !data) return <p className="text-sm text-ink-muted">Loading mobile money settings...</p>
  return (
    <>
      {!data.canStoreSecrets && (
        <p className="rounded-md border border-destructive/40 px-3 py-2 text-xs text-destructive">
          Credentials can&apos;t be saved until INTEGRATION_ENCRYPTION_KEY (at least 24 characters) is set in the server environment.
        </p>
      )}
      {data.integrations.map((s) => (
        <MobileMoneyCard key={`${s.provider}-${s.hasCredentials}-${s.enabled}`} s={s} canStoreSecrets={data.canStoreSecrets} />
      ))}
    </>
  )
}
