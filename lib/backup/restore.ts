import type { Client } from "pg"
import { quoteIdent, type ArchiveHeader } from "@/lib/backup/format"

/**
 * Loads an archive (full backup or organization export) into a database that
 * already has the schema. Rows go back in as the JSON PostgreSQL wrote, via
 * json_populate_recordset, so types round-trip exactly.
 *
 * Tables are loaded parents-before-children (worked out from the target's own
 * foreign keys). Rows that still cannot go in yet — self-references, circular
 * references — are retried in later passes until nothing more fits.
 *
 * mode "replace": the target must be empty for each table loaded (a clean
 *   restore into a new database).
 * mode "merge": rows whose primary key already exists are left exactly as
 *   they are; only missing rows are added. This is how one customer's lost
 *   records are put back into a live database.
 */

const BATCH = 250
const FOREIGN_KEY_VIOLATION = "23503"

export interface RestoreReport {
  inserted: Record<string, number>
  skippedExisting: Record<string, number>
  failed: { table: string; error: string; row: string }[]
  missingTables: string[]
}

async function loadOrder(client: Client, tables: string[]) {
  const { rows: fks } = await client.query<{ child: string; parent: string }>(`
    select distinct c.conrelid::regclass::text as child, c.confrelid::regclass::text as parent
    from pg_constraint c where c.contype = 'f' and c.connamespace = 'public'::regnamespace`)
  const unquote = (name: string) => name.replace(/^"|"$/g, "")
  const wanted = new Set(tables)
  const parents = new Map<string, Set<string>>(tables.map((t) => [t, new Set<string>()]))
  for (const fk of fks) {
    const child = unquote(fk.child)
    const parent = unquote(fk.parent)
    if (child !== parent && wanted.has(child) && wanted.has(parent)) parents.get(child)!.add(parent)
  }
  const ordered: string[] = []
  const remaining = new Set(tables)
  while (remaining.size > 0) {
    const ready = [...remaining].filter((t) => [...parents.get(t)!].every((p) => !remaining.has(p))).sort()
    // A cycle: nothing is free of pending parents. Take what is left; the retry passes sort it out.
    const next = ready.length > 0 ? ready : [...remaining].sort()
    for (const t of next) {
      ordered.push(t)
      remaining.delete(t)
    }
  }
  return ordered
}

export async function restoreArchive(
  client: Client,
  archive: { header: ArchiveHeader; rows: Map<string, string[]> },
  options: { mode: "replace" | "merge"; onProgress?: (message: string) => void }
): Promise<RestoreReport> {
  const report: RestoreReport = { inserted: {}, skippedExisting: {}, failed: [], missingTables: [] }
  const log = options.onProgress ?? (() => {})

  const { rows: existing } = await client.query<{ t: string }>(`select table_name as t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`)
  const present = new Set(existing.map((r) => r.t))
  const tables = [...archive.rows.keys()].filter((t) => {
    if (present.has(t)) return true
    report.missingTables.push(t)
    return false
  })

  if (options.mode === "replace") {
    for (const table of tables) {
      const { rows } = await client.query<{ n: string }>(`select count(*)::text as n from ${quoteIdent(table)}`)
      if (rows[0]!.n !== "0") throw new Error(`Refusing a clean restore: table "${table}" in the target database already has ${rows[0]!.n} rows. Restore into an empty database, or use --merge.`)
    }
  }

  const insert = async (table: string, rows: string[]) => {
    const sql = `insert into ${quoteIdent(table)} select * from json_populate_recordset(null::${quoteIdent(table)}, $1::json)${options.mode === "merge" ? " on conflict do nothing" : ""}`
    const result = await client.query(sql, [`[${rows.join(",")}]`])
    return result.rowCount ?? 0
  }

  let pending: { table: string; row: string }[] = []
  for (const table of await loadOrder(client, tables)) {
    const rows = archive.rows.get(table)!
    let inserted = 0
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH)
      try {
        inserted += await insert(table, batch)
      } catch (error) {
        if ((error as { code?: string }).code !== FOREIGN_KEY_VIOLATION) throw new Error(`${table}: ${(error as Error).message}`)
        pending.push(...batch.map((row) => ({ table, row })))
      }
    }
    report.inserted[table] = inserted
    log(`${table}: ${inserted}/${rows.length}`)
  }

  // Rows waiting on a parent that had not been loaded yet
  while (pending.length > 0) {
    const stillPending: typeof pending = []
    let lastError = ""
    for (const item of pending) {
      try {
        report.inserted[item.table] = (report.inserted[item.table] ?? 0) + (await insert(item.table, [item.row]))
      } catch (error) {
        if ((error as { code?: string }).code !== FOREIGN_KEY_VIOLATION) throw new Error(`${item.table}: ${(error as Error).message}`)
        lastError = (error as Error).message
        stillPending.push(item)
      }
    }
    if (stillPending.length === pending.length) {
      // No progress: these rows point at something that is not in the archive or the target.
      report.failed.push(...stillPending.map((item) => ({ table: item.table, error: lastError, row: item.row.slice(0, 200) })))
      break
    }
    pending = stillPending
  }

  for (const table of tables) {
    const total = archive.rows.get(table)!.length
    const failed = report.failed.filter((f) => f.table === table).length
    const skipped = total - (report.inserted[table] ?? 0) - failed
    if (skipped > 0) report.skippedExisting[table] = skipped
  }
  return report
}
