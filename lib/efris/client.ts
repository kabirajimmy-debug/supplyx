import { randomUUID } from "node:crypto"
import { tenantDb } from "@/lib/tenant-db"

/**
 * Transport to URA EFRIS through the Offline Enabler: URA's local service,
 * installed and registered on your network, that signs, encrypts and
 * forwards requests. SupplyX sends the content base64-encoded inside URA's
 * standard envelope. Untested against a live enabler; verify with URA's
 * test environment before switching to production.
 */

export class EfrisError extends Error {
  constructor(message: string, public returnCode?: string) {
    super(message)
  }
}

export interface EfrisSettings {
  endpointUrl: string
  tin: string
  deviceNo: string
  brn?: string | null
}

const stamp = (d = new Date()) => {
  const p = (x: number) => String(x).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

export function envelope(interfaceCode: string, content: unknown, s: EfrisSettings) {
  return {
    data: {
      content: content == null ? "" : Buffer.from(JSON.stringify(content), "utf8").toString("base64"),
      signature: "",
      dataDescription: { codeType: "0", encryptCode: "1", zipCode: "0" },
    },
    globalInfo: {
      appId: "AP04",
      version: "1.1.20191201",
      dataExchangeId: randomUUID().replace(/-/g, "").slice(0, 32),
      interfaceCode,
      requestCode: "TP",
      requestTime: stamp(),
      responseCode: "TA",
      userName: "admin",
      deviceMAC: "FFFFFFFFFFFF",
      deviceNo: s.deviceNo,
      tin: s.tin,
      brn: s.brn ?? "",
      taxpayerID: "1",
      longitude: "",
      latitude: "",
      extendField: { responseDateFormat: "dd/MM/yyyy", responseTimeFormat: "dd/MM/yyyy HH:mm:ss" },
    },
    returnStateInfo: { returnCode: "", returnMessage: "" },
  }
}

/** Sends one request and returns the decoded response content. Logs every call. */
export async function efrisCall(orgId: string, interfaceCode: string, content: unknown, s: EfrisSettings, invoiceId?: string) {
  const body = envelope(interfaceCode, content, s)
  const db = tenantDb(orgId)
  let raw: unknown = null
  try {
    const res = await fetch(s.endpointUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) })
    raw = await res.json().catch(() => null)
    if (!res.ok || !raw) throw new EfrisError(`EFRIS answered HTTP ${res.status}`)
    const r = raw as { returnStateInfo?: { returnCode?: string; returnMessage?: string }; data?: { content?: string } }
    const code = r.returnStateInfo?.returnCode ?? ""
    if (code !== "00") throw new EfrisError(r.returnStateInfo?.returnMessage || `EFRIS returned code ${code || "(none)"}`, code)
    const decoded = r.data?.content ? JSON.parse(Buffer.from(r.data.content, "base64").toString("utf8")) : null
    await db.fiscalSubmission.create({ data: { orgId, invoiceId: invoiceId ?? null, interfaceCode, status: "ACCEPTED", returnCode: code, message: r.returnStateInfo?.returnMessage ?? null, request: content as object, response: decoded as object } })
    return decoded
  } catch (e) {
    const message = e instanceof EfrisError ? e.message : e instanceof Error ? `Couldn't reach EFRIS: ${e.message}` : "Couldn't reach EFRIS"
    await db.fiscalSubmission.create({
      data: { orgId, invoiceId: invoiceId ?? null, interfaceCode, status: e instanceof EfrisError && e.returnCode ? "REJECTED" : "ERROR", returnCode: e instanceof EfrisError ? (e.returnCode ?? null) : null, message, request: (content ?? {}) as object, response: (raw ?? undefined) as object | undefined },
    })
    throw e instanceof EfrisError ? e : new EfrisError(message)
  }
}
