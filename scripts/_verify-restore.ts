/** Temporary: compare every table of a restored database with the backup file it came from, value by value. */
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { Client } from "pg"
import { decodeArchive, quoteIdent } from "@/lib/backup/format"

async function main() {
  const [file, url] = process.argv.slice(2)
  const archive = decodeArchive(readFileSync(file!))
  const client = new Client({ connectionString: url })
  await client.connect()
  let same = 0
  const different: string[] = []
  for (const [table, expectedCount] of Object.entries(archive.header.tables)) {
    // Column ORDER can legitimately differ (columns added later sit at the end of the live table), so compare with keys sorted.
    const canonical = (text: string) => {
      const row = JSON.parse(text) as Record<string, unknown>
      return JSON.stringify(Object.fromEntries(Object.keys(row).sort().map((k) => [k, row[k]])))
    }
    const fromFile = [...(archive.rows.get(table) ?? [])].map(canonical).sort()
    const { rows } = await client.query<{ j: string }>(`select row_to_json(x)::text as j from ${quoteIdent(table)} x`)
    const fromDb = rows.map((r) => canonical(r.j)).sort()
    const hash = (list: string[]) => createHash("sha256").update(list.join("\n")).digest("hex")
    if (fromDb.length === expectedCount && hash(fromFile) === hash(fromDb)) same++
    else different.push(`${table}: file ${fromFile.length} rows, restored ${fromDb.length}${fromDb.length === fromFile.length ? " (values differ)" : ""}`)
  }
  await client.end()
  console.log(`${same} of ${Object.keys(archive.header.tables).length} tables identical to the backup, value for value.`)
  if (different.length) console.log(`Different:\n  ${different.join("\n  ")}`)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
