"use client"

import { useSyncExternalStore } from "react"
import { Download } from "lucide-react"

import { API_ENDPOINTS, COMMON_ERRORS, type ApiEndpoint, type ApiField } from "@/lib/integrations/catalog"
import { API_KEY_PREFIX, API_SCOPES, API_SCOPE_KEYS, INTEGRATION_API_BASE_PATH, INTEGRATION_API_VERSION, RATE_LIMIT_PER_MINUTE } from "@/lib/integrations/scopes"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { CopyButton } from "@/components/admin/api-keys-panel"

const subscribe = () => () => {}
/** The address this app is served from — the documentation shows real, copyable URLs for it. */
function useOrigin() {
  return useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "https://your-domain"
  )
}

const METHOD_CLASSES: Record<ApiEndpoint["method"], string> = {
  GET: "bg-info-tint text-info",
  POST: "bg-success-tint text-success",
}

function CodeBlock({ code, label }: { code: string; label: string }) {
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted px-3 py-1.5">
        <span className="text-xs font-medium text-ink-muted">{label}</span>
        <CopyButton text={code} />
      </div>
      <pre className="overflow-x-auto bg-background p-3 text-xs leading-relaxed text-ink">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function FieldTable({ title, fields }: { title: string; fields: ApiField[] }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold tracking-wide text-ink-muted uppercase">{title}</p>
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-left text-xs">
          <tbody className="divide-y divide-border">
            {fields.map((field) => (
              <tr key={field.name} className="align-top">
                <td className="px-3 py-2 font-mono whitespace-nowrap text-ink">
                  {field.name}
                  {field.required && <span className="ml-1 font-sans text-[11px] font-medium text-danger">required</span>}
                </td>
                <td className="px-3 py-2 whitespace-nowrap text-ink-muted">{field.type}</td>
                <td className="px-3 py-2 text-ink-muted">
                  {field.description}
                  {field.enum && <span className="mt-1 block font-mono text-[11px]">{field.enum.join(" · ")}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function curlFor(endpoint: ApiEndpoint, baseUrl: string) {
  const url = `${baseUrl}${endpoint.path.replace("{id}", "SHIPMENT_ID")}`
  const lines = [`curl ${endpoint.method === "GET" ? "" : `-X ${endpoint.method} `}"${url}"`, `  -H "Authorization: Bearer $SUPPLYX_API_KEY"`]
  if (endpoint.requestExample !== undefined) {
    lines.push(`  -H "Content-Type: application/json"`, `  -d '${JSON.stringify(endpoint.requestExample)}'`)
  }
  return lines.join(" \\\n")
}

function EndpointDoc({ endpoint, baseUrl }: { endpoint: ApiEndpoint; baseUrl: string }) {
  return (
    <details className="group rounded-md border border-border open:bg-muted/40">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${METHOD_CLASSES[endpoint.method]}`}>{endpoint.method}</span>
        <code className="font-mono text-sm text-ink">{endpoint.path}</code>
        <span className="text-sm text-ink-muted">{endpoint.summary}</span>
        <span className="ml-auto font-mono text-[11px] text-ink-faint">{endpoint.scope ?? "any key"}</span>
      </summary>
      <div className="space-y-4 border-t border-border px-3 py-3">
        <p className="text-sm text-ink-muted">{endpoint.description}</p>
        {endpoint.pathParams && <FieldTable title="Path parameters" fields={endpoint.pathParams} />}
        {endpoint.query && <FieldTable title="Query parameters" fields={endpoint.query} />}
        {endpoint.body && <FieldTable title="JSON body" fields={endpoint.body} />}
        <CodeBlock label="Example request" code={curlFor(endpoint, baseUrl)} />
        <CodeBlock label={`Example response · ${endpoint.responseStatus}`} code={JSON.stringify(endpoint.responseExample, null, 2)} />
        {endpoint.errors && (
          <ul className="space-y-1 text-xs text-ink-muted">
            {endpoint.errors.map((error) => (
              <li key={error.code}>
                <span className="font-mono text-ink">
                  {error.status} {error.code}
                </span>{" "}
                — {error.when}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}

const PYTHON_EXAMPLE = (baseUrl: string) => `import os, requests

BASE = "${baseUrl}"
HEADERS = {"Authorization": f"Bearer {os.environ['SUPPLYX_API_KEY']}"}

# A cold-room probe reporting every minute
reading = {
    "deviceId": "coldroom-probe-01",
    "metric": "temperature",
    "value": 4.6,
    "unit": "C",
}
r = requests.post(f"{BASE}/telemetry", json={"readings": [reading]}, headers=HEADERS, timeout=10)
r.raise_for_status()
print(r.json())  # {"accepted": 1, "receivedAt": "..."}`

const SYNC_EXAMPLE = (baseUrl: string) => `# First run: page through everything
curl "${baseUrl}/purchase-orders?limit=200" -H "Authorization: Bearer $SUPPLYX_API_KEY"
#   → { "data": [...], "nextCursor": "cmwa1p0qz..." }
curl "${baseUrl}/purchase-orders?limit=200&cursor=cmwa1p0qz..." -H "Authorization: Bearer $SUPPLYX_API_KEY"
#   → repeat until "nextCursor" is null

# Later runs: only what changed since the last sync
curl "${baseUrl}/purchase-orders?updatedSince=2026-11-16T00:00:00Z" -H "Authorization: Bearer $SUPPLYX_API_KEY"`

export function ApiDocs() {
  const origin = useOrigin()
  const baseUrl = `${origin}${INTEGRATION_API_BASE_PATH}`
  const openApiUrl = `${baseUrl}/openapi.json`
  const groups = [...new Set(API_ENDPOINTS.map((e) => e.group))]

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Integration API · v{INTEGRATION_API_VERSION}</CardTitle>
          <CardDescription>
            A REST API for connecting IoT devices, ERPs, carrier platforms and any other system to your organization&apos;s data. Requests and responses are JSON over HTTPS.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="mb-1 text-xs font-semibold tracking-wide text-ink-muted uppercase">Base URL</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 rounded-md bg-muted px-3 py-2 font-mono text-sm break-all text-ink">{baseUrl}</code>
              <CopyButton text={baseUrl} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a href={`${INTEGRATION_API_BASE_PATH}/openapi.json`} download="supply-chain-integration-api.openapi.json" className={buttonVariants({ size: "sm", variant: "outline" })}>
              <Download className="size-3.5" />
              Download OpenAPI 3.1
            </a>
            <CopyButton text={openApiUrl} label="Copy OpenAPI URL" />
            <span className="text-xs text-ink-muted">Import it into Postman, Insomnia or a code generator, or hand it to your integrator.</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1 · Authentication</CardTitle>
          <CardDescription>
            Create a key on the API keys tab and send it on every request. Keys start with <code className="font-mono">{API_KEY_PREFIX}</code>, belong to this organization only and can never read another organization&apos;s data.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <CodeBlock label="Test your key" code={`export SUPPLYX_API_KEY="${API_KEY_PREFIX}…"\n\ncurl "${baseUrl}/ping" \\\n  -H "Authorization: Bearer $SUPPLYX_API_KEY"`} />
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
            <li>
              Devices that cannot set an Authorization header may send the key as <code className="font-mono">X-API-Key</code> instead.
            </li>
            <li>Never put a key in a browser page, a mobile app or a public repository. Treat it like a password.</li>
            <li>Give every device or system its own key so one can be revoked without stopping the others.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">2 · Permissions (scopes)</CardTitle>
          <CardDescription>A key can only call endpoints its scopes allow. A missing scope returns 403 insufficient_scope.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-border">
                {API_SCOPE_KEYS.map((scope) => (
                  <tr key={scope}>
                    <td className="px-3 py-2 font-mono whitespace-nowrap text-ink">{scope}</td>
                    <td className="px-3 py-2 text-ink-muted">{API_SCOPES[scope]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">3 · Conventions</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]">
            <dt className="font-medium text-ink">Pagination</dt>
            <dd className="text-ink-muted">
              List endpoints return <code className="font-mono">{"{ data, nextCursor }"}</code>. Pass <code className="font-mono">nextCursor</code> back as <code className="font-mono">cursor</code> for the next page; <code className="font-mono">null</code> means there are no more rows. <code className="font-mono">limit</code> is 1–200, default 50.
            </dd>
            <dt className="font-medium text-ink">Incremental sync</dt>
            <dd className="text-ink-muted">
              Most lists accept <code className="font-mono">updatedSince</code>. Store the time of each successful sync and send it next time to fetch only what changed.
            </dd>
            <dt className="font-medium text-ink">Dates</dt>
            <dd className="text-ink-muted">ISO 8601 in UTC, e.g. 2026-11-16T08:30:00Z. Devices should send the time of measurement in recordedAt.</dd>
            <dt className="font-medium text-ink">Numbers</dt>
            <dd className="text-ink-muted">Quantities and prices are JSON numbers. Currency is given per record where it applies.</dd>
            <dt className="font-medium text-ink">Rate limit</dt>
            <dd className="text-ink-muted">
              {RATE_LIMIT_PER_MINUTE} requests per minute per key. Every response carries X-RateLimit-Limit, X-RateLimit-Remaining and X-RateLimit-Reset (seconds). Over the limit you get 429 with Retry-After. Batch telemetry (up to 500 readings per request) rather than sending one reading per call.
            </dd>
            <dt className="font-medium text-ink">Versioning</dt>
            <dd className="text-ink-muted">The version is in the path (/v1). Fields may be added to responses within a version; existing fields are not removed or renamed.</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">4 · Errors</CardTitle>
          <CardDescription>
            Errors use standard HTTP status codes and always have the same body: <code className="font-mono">{'{ "error": { "code", "message", "details"? } }'}</code>. Branch on <code className="font-mono">code</code>, not on the message text.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-border">
                {COMMON_ERRORS.map((error) => (
                  <tr key={error.code} className="align-top">
                    <td className="px-3 py-2 font-mono whitespace-nowrap text-ink">{error.status}</td>
                    <td className="px-3 py-2 font-mono whitespace-nowrap text-ink">{error.code}</td>
                    <td className="px-3 py-2 text-ink-muted">{error.when}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">5 · Endpoints</CardTitle>
          <CardDescription>Open an endpoint for its parameters, a ready-to-run request and an example response.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {groups.map((group) => (
            <section key={group} className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">{group}</h3>
              {API_ENDPOINTS.filter((e) => e.group === group).map((endpoint) => (
                <EndpointDoc key={endpoint.id} endpoint={endpoint} baseUrl={baseUrl} />
              ))}
            </section>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">6 · Recipes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">Connect a sensor or IoT gateway</h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-muted">
              <li>
                Create a key with the <span className="font-mono text-xs">IoT device / gateway</span> preset.
              </li>
              <li>
                If the sensor is fixed to a machine, look the machine up once with <code className="font-mono">GET /equipment?assetNumber=…</code> and keep its <code className="font-mono">id</code>.
              </li>
              <li>
                Post readings to <code className="font-mono">/telemetry</code>. Buffer on the device and send in batches; if a request fails, retry the same batch.
              </li>
            </ol>
            <CodeBlock label="Python" code={PYTHON_EXAMPLE(baseUrl)} />
            <p className="text-xs text-ink-muted">
              Devices that only speak MQTT, Modbus or LoRaWAN need a gateway or broker (for example Node-RED, AWS IoT Core or The Things Network) that forwards their messages to this HTTPS endpoint.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">Track a shipment from a GPS tracker</h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-muted">
              <li>
                Find the shipment: <code className="font-mono">GET /shipments?trackingRef=…</code>.
              </li>
              <li>
                Post each position to <code className="font-mono">POST /shipments/{"{id}"}/checkpoints</code>. The latest one is shown as the live position on Logistics → Overview.
              </li>
            </ol>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">Sync an ERP or data warehouse</h3>
            <CodeBlock label="Full load, then incremental" code={SYNC_EXAMPLE(baseUrl)} />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
