"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Copy, KeyRound, ShieldAlert } from "lucide-react"
import { toast } from "sonner"

import { useApiKeys, useCreateApiKey, useRevokeApiKey, type ApiKeyRow } from "@/hooks/use-api-keys"
import { API_SCOPES, API_SCOPE_KEYS, type ApiScope } from "@/lib/integrations/scopes"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/status-badge"

const PRESETS: { label: string; hint: string; scopes: ApiScope[] }[] = [
  { label: "IoT device / gateway", hint: "Send readings and positions", scopes: ["telemetry:write", "shipments:write", "equipment:read", "shipments:read"] },
  { label: "Read-only reporting", hint: "Dashboards, BI, data warehouse", scopes: API_SCOPE_KEYS.filter((s) => s.endsWith(":read")) },
  { label: "Full access", hint: "Everything the API offers", scopes: API_SCOPE_KEYS },
]

const EXPIRY_OPTIONS = [
  { label: "Never expires", days: 0 },
  { label: "90 days", days: 90 },
  { label: "1 year", days: 365 },
]

const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })

function keyState(key: ApiKeyRow): { label: string; tone: "success" | "faint" | "danger" } {
  if (key.revokedAt) return { label: "Revoked", tone: "faint" }
  if (key.expiresAt && new Date(key.expiresAt).getTime() < Date.now()) return { label: "Expired", tone: "danger" }
  return { label: "Active", tone: "success" }
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        } catch {
          toast.error("Couldn't copy — select the text and copy it manually")
        }
      }}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "Copied" : label}
    </Button>
  )
}

export function ApiKeysPanel() {
  const keys = useApiKeys()
  const createKey = useCreateApiKey()
  const revokeKey = useRevokeApiKey()

  const [name, setName] = useState("")
  const [scopes, setScopes] = useState<ApiScope[]>([])
  const [expiryDays, setExpiryDays] = useState(0)
  const [secret, setSecret] = useState<{ name: string; value: string } | null>(null)
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null)

  // The new key appears above the form — bring it into view, it is shown only once.
  const secretRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (secret) secretRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [secret])

  const toggle = (scope: ApiScope) => setScopes((current) => (current.includes(scope) ? current.filter((s) => s !== scope) : [...current, scope]))

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    try {
      const result = await createKey.mutateAsync({ name: name.trim(), scopes, ...(expiryDays ? { expiresInDays: expiryDays } : {}) })
      setSecret({ name: result.key.name, value: result.secret })
      setName("")
      setScopes([])
      setExpiryDays(0)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't create the key")
    }
  }

  async function handleRevoke(id: string) {
    try {
      await revokeKey.mutateAsync(id)
      toast.success("Key revoked")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't revoke the key")
    } finally {
      setConfirmRevoke(null)
    }
  }

  return (
    <div className="space-y-5">
      {secret && (
        <Card ref={secretRef} className="scroll-mt-24 border-accent-teal">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="size-4 text-accent-teal" />
              Copy the key for “{secret.name}” now
            </CardTitle>
            <CardDescription>This is the only time the full key is shown. Store it in the device or system that will use it. If it is lost, revoke it and create a new one.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 rounded-md bg-muted px-3 py-2 font-mono text-sm break-all text-ink">{secret.value}</code>
            <CopyButton text={secret.value} label="Copy key" />
            <Button size="sm" variant="ghost" onClick={() => setSecret(null)}>
              I&apos;ve saved it
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create an API key</CardTitle>
          <CardDescription>Give each device or system its own key, with only the permissions it needs. That way one can be revoked without disturbing the others.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <div className="space-y-1">
                <Label htmlFor="api-key-name">Name</Label>
                <Input id="api-key-name" placeholder="e.g. Cold-room gateway, SAP sync" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="api-key-expiry">Expiry</Label>
                <select
                  id="api-key-expiry"
                  value={expiryDays}
                  onChange={(e) => setExpiryDays(Number(e.target.value))}
                  className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-ink"
                >
                  {EXPIRY_OPTIONS.map((o) => (
                    <option key={o.days} value={o.days}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Label>Permissions</Label>
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    title={preset.hint}
                    onClick={() => setScopes(preset.scopes)}
                    className="rounded-full border border-border px-2.5 py-0.5 text-xs text-ink-muted transition-colors hover:border-accent-teal hover:text-ink"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                {API_SCOPE_KEYS.map((scope) => (
                  <label key={scope} className="flex cursor-pointer items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-0.5 size-4 accent-accent-teal" checked={scopes.includes(scope)} onChange={() => toggle(scope)} />
                    <span>
                      <span className="font-mono text-xs text-ink">{scope}</span>
                      <span className="block text-xs text-ink-muted">{API_SCOPES[scope]}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <Button type="submit" size="sm" disabled={createKey.isPending || name.trim().length < 2 || scopes.length === 0}>
              <KeyRound className="size-3.5" />
              {createKey.isPending ? "Creating…" : "Create key"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Keys</CardTitle>
          <CardDescription>Only the first characters of each key are kept for display. Revoking takes effect immediately.</CardDescription>
        </CardHeader>
        <CardContent>
          {keys.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : keys.isError ? (
            <p className="text-sm text-ink-muted">
              Couldn&apos;t load the keys. {keys.error instanceof Error ? keys.error.message : ""}{" "}
              <button type="button" className="underline" onClick={() => keys.refetch()}>
                Retry
              </button>
            </p>
          ) : !keys.data || keys.data.length === 0 ? (
            <p className="text-sm text-ink-muted">No API keys yet. Create one above to connect your first device or system.</p>
          ) : (
            <ul className="divide-y divide-border">
              {keys.data.map((key) => {
                const state = keyState(key)
                return (
                  <li key={key.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                    <div className="min-w-0 space-y-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                        {key.name}
                        <StatusBadge label={state.label} tone={state.tone} />
                      </p>
                      <p className="font-mono text-xs text-ink-muted">{key.prefix}…</p>
                      <p className="text-xs text-ink-muted">
                        Created {formatDate(key.createdAt)}
                        {key.createdBy ? ` by ${key.createdBy.name}` : ""} · {key.lastUsedAt ? `last used ${formatDate(key.lastUsedAt)}` : "never used"}
                        {key.expiresAt ? ` · expires ${formatDate(key.expiresAt)}` : ""}
                      </p>
                      <p className="flex flex-wrap gap-1">
                        {key.scopes.map((scope) => (
                          <span key={scope} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
                            {scope}
                          </span>
                        ))}
                      </p>
                    </div>
                    {!key.revokedAt &&
                      (confirmRevoke === key.id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-ink-muted">Stop this key working?</span>
                          <Button size="sm" variant="destructive" disabled={revokeKey.isPending} onClick={() => handleRevoke(key.id)}>
                            Revoke
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setConfirmRevoke(null)}>
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setConfirmRevoke(key.id)}>
                          Revoke
                        </Button>
                      ))}
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
