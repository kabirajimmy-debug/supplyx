import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto"

/**
 * Encrypts integration credentials at rest (AES-256-GCM). The key comes from
 * INTEGRATION_ENCRYPTION_KEY, or BACKUP_ENCRYPTION_KEY if that isn't set.
 * Without either, secrets are refused rather than stored in the clear.
 */
function passphrase() {
  const p = process.env.INTEGRATION_ENCRYPTION_KEY || process.env.BACKUP_ENCRYPTION_KEY
  if (!p || p.length < 24) return null
  return p
}

export function canStoreSecrets() {
  return passphrase() !== null
}

export function encryptSecret(value: unknown): string {
  const p = passphrase()
  if (!p) throw new Error("INTEGRATION_ENCRYPTION_KEY is not set; credentials can't be stored safely")
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", scryptSync(p, salt, 32), iv)
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()])
  return ["v1", salt.toString("base64"), iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(".")
}

export function decryptSecret<T>(stored: string | null | undefined): T | null {
  if (!stored) return null
  const p = passphrase()
  if (!p) return null
  const [v, salt, iv, tag, data] = stored.split(".")
  if (v !== "v1") return null
  try {
    const decipher = createDecipheriv("aes-256-gcm", scryptSync(p, Buffer.from(salt, "base64"), 32), Buffer.from(iv, "base64"))
    decipher.setAuthTag(Buffer.from(tag, "base64"))
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8")) as T
  } catch {
    return null
  }
}
