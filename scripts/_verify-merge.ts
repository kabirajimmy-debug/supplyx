/** Temporary: confirm every row of an organization export is present, unchanged, in a database. */
import { readFileSync } from "node:fs"
import { Client } from "pg"
import { decodeArchive, quoteIdent } from "@/lib/backup/format"

const canonical = (row: Record<string, unknown>) => JSON.stringify(Object.fromEntries(Object.keys(row).sort().map((k) => [k, row[k]])))

async function main() {
  const [file, url] = process.argv.slice(2)
  const archive = decodeArchive(readFileSync(file!))
  const client = new Client({ connectionString: url })
  await client.connect()
  let ok = 0
  let rows = 0
  const problems: string[] = []
  for (const [table, list] of archive.rows) {
    const parsed = list.map((r) => JSON.parse(r) as Record<string, unknown>)
    if (!parsed.every((r) => typeof r.id === "string")) {
      problems.push(`${table}: no id column — not checked`)
      continue
    }
    const { rows: found } = await client.query<{ j: string }>(`select row_to_json(x)::text as j from ${quoteIdent(table)} x where id = any($1)`, [parsed.map((r) => r.id)])
    const byId = new Map(found.map((f) => {
      const row = JSON.parse(f.j) as Record<string, unknown>
      return [row.id as string, canonical(row)]
    }))
    const bad = parsed.filter((r) => byId.get(r.id as string) !== canonical(r)).length
    rows += parsed.length
    if (bad === 0) ok++
    else problems.push(`${table}: ${bad} of ${parsed.length} rows missing or different`)
  }
  await client.end()
  console.log(`${archive.header.organization?.name}: ${ok} of ${archive.rows.size} tables fully present (${rows} rows checked).`)
  if (problems.length) console.log(`  ${problems.join("\n  ")}`)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
