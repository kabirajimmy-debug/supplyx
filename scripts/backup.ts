/**
 * Backup and recovery tool. Full instructions: docs/backup-and-recovery.md
 *
 *   pnpm backup run                      take an encrypted backup now and upload it
 *   pnpm backup dump                     dump the database to ./backups-local/ only (no upload, NOT encrypted)
 *   pnpm backup list                     list backups in storage
 *   pnpm backup download [key]           download + decrypt one (newest by default) into ./backups-local/
 *   pnpm backup verify <file>            check a downloaded backup or export is complete
 *   pnpm backup export-org <id-or-slug>  write one organization's data into ./backups-local/
 *   pnpm backup restore <file>           load a file into RESTORE_DATABASE_URL (must be empty)
 *   pnpm backup restore <file> --merge   add only the rows that are missing (never overwrites)
 *
 * Reads .env.local. `restore` never touches DATABASE_URL unless you pass
 * --into-live, and then only with --merge.
 */
import { config } from "dotenv"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

config({ path: ".env.local" })
config({ path: ".env" })

const OUT_DIR = "backups-local"
const [command, ...rest] = process.argv.slice(2)
const flags = new Set(rest.filter((a) => a.startsWith("--")))
const arg = rest.find((a) => !a.startsWith("--"))
const kb = (bytes: number) => `${(bytes / 1024).toFixed(0)} KB`

async function connectWithRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn()
    } catch (error) {
      const message = (error as Error).message ?? ""
      if (attempt >= 5 || !/ETIMEDOUT|ECONNRESET|ENOTFOUND|Can't reach|timeout/i.test(message)) throw error
      await new Promise((resolve) => setTimeout(resolve, 3000))
    }
  }
}

function save(name: string, data: Buffer) {
  mkdirSync(OUT_DIR, { recursive: true })
  const file = path.join(OUT_DIR, name)
  writeFileSync(file, data)
  return file
}

async function readArchive(file: string) {
  const { decodeArchive, decrypt, isEncrypted, requireBackupPassphrase } = await import("@/lib/backup/format")
  let data: Buffer = readFileSync(file)
  if (isEncrypted(data)) data = decrypt(data, requireBackupPassphrase())
  return decodeArchive(data)
}

async function main() {
  switch (command) {
    case "run": {
      const { runBackup } = await import("@/lib/backup/full-backup")
      const result = await connectWithRetry(() => runBackup())
      console.log(`Backup stored: ${result.key} — ${kb(result.bytes)}, ${result.rows} rows in ${result.tables} tables. Old backups removed: ${result.removedOld}.`)
      break
    }
    case "dump": {
      const { dumpDatabase } = await import("@/lib/backup/full-backup")
      const { archive, header, rows } = await connectWithRetry(() => dumpDatabase())
      const file = save(`${header.createdAt.slice(0, 19).replace(/:/g, "-")}.backup.gz`, archive)
      console.log(`Saved ${file} (${kb(archive.length)}, NOT encrypted — keep it somewhere safe): ${rows} rows in ${Object.keys(header.tables).length} tables.`)
      break
    }
    case "list": {
      const { listBackups } = await import("@/lib/backup/full-backup")
      const all = await listBackups()
      if (all.length === 0) console.log("No backups in storage yet.")
      for (const b of all) console.log(`${b.key}  ${kb(b.size)}  ${b.lastModified?.toISOString() ?? ""}`)
      break
    }
    case "download": {
      const { downloadBackup, listBackups } = await import("@/lib/backup/full-backup")
      const { decodeArchive, verifyArchive } = await import("@/lib/backup/format")
      const key = arg ?? (await listBackups()).at(-1)?.key
      if (!key) throw new Error("No backups in storage yet.")
      const plain = await downloadBackup(key)
      const archive = decodeArchive(plain)
      const problems = verifyArchive(archive)
      const file = save(path.basename(key).replace(/\.sxbk$/, ".backup.gz"), plain)
      console.log(`Saved ${file} (${kb(plain.length)}, DECRYPTED — keep it somewhere safe). Taken ${archive.header.createdAt}, ${Object.keys(archive.header.tables).length} tables.`)
      if (problems.length) throw new Error(`The backup is incomplete:\n  ${problems.join("\n  ")}`)
      break
    }
    case "verify": {
      if (!arg) throw new Error("Usage: pnpm backup verify <file>")
      const { verifyArchive } = await import("@/lib/backup/format")
      const archive = await readArchive(arg)
      const problems = verifyArchive(archive)
      const rows = Object.values(archive.header.tables).reduce((a, b) => a + b, 0)
      console.log(`${archive.header.kind} taken ${archive.header.createdAt}${archive.header.organization ? ` for ${archive.header.organization.name}` : ""}: ${rows} rows in ${Object.keys(archive.header.tables).length} tables.`)
      if (problems.length) throw new Error(`NOT complete:\n  ${problems.join("\n  ")}`)
      console.log("Complete: every table has the number of rows the header records.")
      break
    }
    case "export-org": {
      if (!arg) throw new Error("Usage: pnpm backup export-org <organization id or slug>")
      const { prisma } = await import("@/lib/prisma")
      const { exportOrganization } = await import("@/lib/backup/org-export")
      const org = await connectWithRetry(() => prisma.organization.findFirst({ where: { OR: [{ id: arg }, { slug: arg }] }, select: { id: true, slug: true } }))
      if (!org) throw new Error(`No organization with id or slug "${arg}"`)
      const { archive, header, rows } = await exportOrganization(org.id)
      const file = save(`${org.slug}-${header.createdAt.slice(0, 19).replace(/:/g, "-")}.sxexport.gz`, archive)
      console.log(`Saved ${file} (${kb(archive.length)}): ${rows} rows in ${Object.keys(header.tables).length} tables for ${header.organization?.name}.`)
      break
    }
    case "restore": {
      if (!arg) throw new Error("Usage: pnpm backup restore <file> [--merge] [--into-live]")
      const merge = flags.has("--merge")
      const intoLive = flags.has("--into-live")
      if (intoLive && !merge) throw new Error("--into-live is only allowed together with --merge (a clean restore must go into an empty database).")
      const target = intoLive ? process.env.DIRECT_URL || process.env.DATABASE_URL : process.env.RESTORE_DATABASE_URL
      if (!target) throw new Error(intoLive ? "DATABASE_URL is not set." : "Set RESTORE_DATABASE_URL to the database to restore into (a new, empty database with the schema applied).")
      if (!intoLive && (target === process.env.DATABASE_URL || target === process.env.DIRECT_URL)) {
        throw new Error("RESTORE_DATABASE_URL points at the live database. Use a separate database, or --merge --into-live to add missing rows to live.")
      }
      const { verifyArchive } = await import("@/lib/backup/format")
      const { restoreArchive } = await import("@/lib/backup/restore")
      const archive = await readArchive(arg)
      const problems = verifyArchive(archive)
      if (problems.length) throw new Error(`Refusing to restore an incomplete file:\n  ${problems.join("\n  ")}`)

      const { Client } = await import("pg")
      const client = new Client({ connectionString: target })
      await connectWithRetry(() => client.connect())
      try {
        const host = new URL(target).host
        console.log(`${merge ? "Merging missing rows" : "Restoring"} from ${archive.header.kind} (${archive.header.createdAt}) into ${host} …`)
        const report = await restoreArchive(client, archive, { mode: merge ? "merge" : "replace", onProgress: (m) => console.log(`  ${m}`) })
        const inserted = Object.values(report.inserted).reduce((a, b) => a + b, 0)
        const skipped = Object.values(report.skippedExisting).reduce((a, b) => a + b, 0)
        console.log(`\nInserted ${inserted} rows.${merge ? ` Left ${skipped} existing rows untouched.` : ""}`)
        if (report.missingTables.length) console.log(`Tables in the file that the target does not have (skipped): ${report.missingTables.join(", ")}`)
        if (report.failed.length) {
          console.log(`\n${report.failed.length} rows could NOT be restored (they refer to rows that are not in the file or the target):`)
          for (const f of report.failed.slice(0, 20)) console.log(`  ${f.table}: ${f.error}`)
          process.exitCode = 1
        }
      } finally {
        await client.end()
      }
      break
    }
    default:
      console.log(readFileSync(new URL(import.meta.url), "utf8").split("*/")[0]!.replace(/^\/\*\*\n?/, "").replace(/^ \* ?/gm, ""))
  }
}

main()
  .catch((error) => {
    console.error(`\nFailed: ${(error as Error).message}`)
    process.exitCode = 1
  })
  .finally(async () => {
    if (["run", "dump", "export-org"].includes(command ?? "")) {
      const { prisma } = await import("@/lib/prisma")
      await prisma.$disconnect()
    }
  })
