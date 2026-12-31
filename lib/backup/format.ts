import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto"
import { gunzipSync, gzipSync } from "node:zlib"

/**
 * The archive format shared by full database backups and single-organization
 * exports.
 *
 * Plain text, gzipped:
 *   line 1      a JSON header (ArchiveHeader)
 *   every other `<table name>\t<row as JSON>` — one line per row
 *
 * Rows are kept as the exact JSON text PostgreSQL produced (row_to_json) and
 * are handed back to PostgreSQL untouched on restore, so large decimals and
 * timestamps never pass through JavaScript numbers or dates.
 *
 * Full backups are additionally encrypted (AES-256-GCM, key derived from
 * BACKUP_ENCRYPTION_KEY with scrypt) because they hold every organization's
 * data and password hashes:
 *   "SXBK1\n" · 16-byte salt · 12-byte IV · 16-byte auth tag · ciphertext
 */

export interface ArchiveHeader {
  kind: "full-backup" | "organization-export"
  version: 1
  createdAt: string
  /** Rows per table in this archive. */
  tables: Record<string, number>
  /** Set on organization exports. */
  organization?: { id: string; name: string }
  /** Tables deliberately left out, with the reason. */
  excluded?: Record<string, string>
}

const MAGIC = Buffer.from("SXBK1\n", "utf8")

export function encodeArchive(header: ArchiveHeader, lines: string[]): Buffer {
  return gzipSync(Buffer.from([JSON.stringify(header), ...lines].join("\n") + "\n", "utf8"), { level: 9 })
}

export function rowLine(table: string, rowJson: string) {
  return `${table}\t${rowJson}`
}

/** Header plus the rows grouped by table (still as raw JSON text). */
export function decodeArchive(gzipped: Buffer): { header: ArchiveHeader; rows: Map<string, string[]> } {
  const text = gunzipSync(gzipped).toString("utf8")
  const firstBreak = text.indexOf("\n")
  const header = JSON.parse(text.slice(0, firstBreak)) as ArchiveHeader
  if ((header.kind !== "full-backup" && header.kind !== "organization-export") || header.version !== 1) {
    throw new Error("This file is not a recognised backup or export archive")
  }
  const rows = new Map<string, string[]>()
  let start = firstBreak + 1
  while (start < text.length) {
    let end = text.indexOf("\n", start)
    if (end === -1) end = text.length
    if (end > start) {
      const tab = text.indexOf("\t", start)
      const table = text.slice(start, tab)
      const list = rows.get(table)
      if (list) list.push(text.slice(tab + 1, end))
      else rows.set(table, [text.slice(tab + 1, end)])
    }
    start = end + 1
  }
  return { header, rows }
}

/** Counts in the header must match the rows actually present — a truncated or damaged file fails here. */
export function verifyArchive(archive: { header: ArchiveHeader; rows: Map<string, string[]> }): string[] {
  const problems: string[] = []
  for (const [table, expected] of Object.entries(archive.header.tables)) {
    const actual = archive.rows.get(table)?.length ?? 0
    if (actual !== expected) problems.push(`${table}: header says ${expected} rows, file has ${actual}`)
  }
  for (const table of archive.rows.keys()) if (!(table in archive.header.tables)) problems.push(`${table}: rows present but not listed in the header`)
  return problems
}

export function requireBackupPassphrase(): string {
  const passphrase = process.env.BACKUP_ENCRYPTION_KEY
  if (!passphrase || passphrase.length < 24) {
    throw new Error("BACKUP_ENCRYPTION_KEY is not set (or is shorter than 24 characters). Backups are refused rather than stored unencrypted.")
  }
  return passphrase
}

export function encrypt(plain: Buffer, passphrase: string): Buffer {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", scryptSync(passphrase, salt, 32), iv)
  const body = Buffer.concat([cipher.update(plain), cipher.final()])
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body])
}

export function isEncrypted(file: Buffer) {
  return file.subarray(0, MAGIC.length).equals(MAGIC)
}

export function decrypt(file: Buffer, passphrase: string): Buffer {
  if (!isEncrypted(file)) throw new Error("This file is not an encrypted backup")
  let offset = MAGIC.length
  const salt = file.subarray(offset, (offset += 16))
  const iv = file.subarray(offset, (offset += 12))
  const tag = file.subarray(offset, (offset += 16))
  const decipher = createDecipheriv("aes-256-gcm", scryptSync(passphrase, salt, 32), iv)
  decipher.setAuthTag(tag)
  try {
    return Buffer.concat([decipher.update(file.subarray(offset)), decipher.final()])
  } catch {
    throw new Error("Could not decrypt: wrong BACKUP_ENCRYPTION_KEY, or the file is damaged")
  }
}

export const quoteIdent = (name: string) => `"${name.replace(/"/g, '""')}"`
