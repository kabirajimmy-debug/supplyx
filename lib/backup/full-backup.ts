import { DeleteObjectsCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"

import { prisma } from "@/lib/prisma"
import { decrypt, encodeArchive, encrypt, quoteIdent, requireBackupPassphrase, rowLine, type ArchiveHeader } from "@/lib/backup/format"

/**
 * Daily off-site backup: every table of the database, encrypted, stored in
 * object storage under `backups/` and kept for KEEP_DAYS days. This is
 * independent of the database host's own point-in-time restore, so it still
 * exists if that account, project or retention window is lost.
 *
 * Login sessions and one-time verification codes are left out: they are
 * short-lived, and a copy of a session token would be a working login.
 *
 * Runs in memory (dump → gzip → encrypt → upload). That is fine while the
 * database is tens of megabytes; past a few hundred, move this to pg_dump on
 * a worker — see docs/backup-and-recovery.md.
 */

export const BACKUP_PREFIX = "backups/"
export const KEEP_DAYS = 30
const SKIP_TABLES: Record<string, string> = {
  sessions: "login sessions are short-lived and a copy would be a working login",
  verifications: "one-time codes, short-lived",
  _prisma_migrations: "schema bookkeeping, recreated with the schema",
}

function storage() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env
  // A dedicated private bucket is preferred; the app's own bucket is used otherwise (the files are encrypted either way).
  const bucket = process.env.BACKUP_R2_BUCKET_NAME || process.env.R2_BUCKET_NAME
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !bucket) {
    throw new Error("Backups need object storage: set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and BACKUP_R2_BUCKET_NAME (or R2_BUCKET_NAME)")
  }
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  })
  return { client, bucket }
}

/** Dump every table to the archive format (unencrypted, in memory). */
export async function dumpDatabase(now = new Date()) {
  const tables = await prisma.$queryRawUnsafe<{ t: string }[]>(
    `select table_name as t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`
  )
  const lines: string[] = []
  const counts: Record<string, number> = {}
  for (const { t } of tables) {
    if (t in SKIP_TABLES) continue
    // Table names come from the catalogue and are quoted as identifiers
    const rows = await prisma.$queryRawUnsafe<{ j: string }[]>(`select row_to_json(x)::text as j from ${quoteIdent(t)} x`)
    counts[t] = rows.length
    for (const r of rows) lines.push(rowLine(t, r.j))
  }
  const header: ArchiveHeader = { kind: "full-backup", version: 1, createdAt: now.toISOString(), tables: counts, excluded: SKIP_TABLES }
  return { archive: encodeArchive(header, lines), header, rows: lines.length }
}

export async function listBackups() {
  const { client, bucket } = storage()
  const found: { key: string; size: number; lastModified: Date | null }[] = []
  let token: string | undefined
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: BACKUP_PREFIX, ContinuationToken: token }))
    for (const o of page.Contents ?? []) if (o.Key) found.push({ key: o.Key, size: o.Size ?? 0, lastModified: o.LastModified ?? null })
    token = page.IsTruncated ? page.NextContinuationToken : undefined
  } while (token)
  return found.sort((a, b) => a.key.localeCompare(b.key))
}

/** Take a backup now, upload it, and drop backups older than KEEP_DAYS (never the one just written). */
export async function runBackup(now = new Date()) {
  const passphrase = requireBackupPassphrase()
  const { client, bucket } = storage()
  const { archive, header, rows } = await dumpDatabase(now)
  const body = encrypt(archive, passphrase)
  const key = `${BACKUP_PREFIX}${now.toISOString().slice(0, 19).replace(/:/g, "-")}.sxbk`
  await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: "application/octet-stream" }))

  const cutoff = now.getTime() - KEEP_DAYS * 86_400_000
  const old = (await listBackups()).filter((o) => o.key !== key && o.lastModified && o.lastModified.getTime() < cutoff).map((o) => o.key)
  for (let i = 0; i < old.length; i += 1000) {
    await client.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: old.slice(i, i + 1000).map((Key) => ({ Key })) } }))
  }
  return { key, bytes: body.length, rows, tables: Object.keys(header.tables).length, removedOld: old.length }
}

/** Fetch one backup from storage and decrypt it to the plain (gzipped) archive. */
export async function downloadBackup(key: string): Promise<Buffer> {
  const passphrase = requireBackupPassphrase()
  const { client, bucket } = storage()
  const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
  if (!object.Body) throw new Error(`Backup ${key} is empty`)
  return decrypt(Buffer.from(await object.Body.transformToByteArray()), passphrase)
}
