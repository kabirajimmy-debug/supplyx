/** Temporary: show the field-level difference for one table between a backup file and a restored database. */
import { readFileSync } from "node:fs"
import { Client } from "pg"
import { decodeArchive, quoteIdent } from "@/lib/backup/format"

async function main() {
  const [file, url, table] = process.argv.slice(2)
  const archive = decodeArchive(readFileSync(file!))
  const client = new Client({ connectionString: url })
  await client.connect()
  const fileRow = JSON.parse(archive.rows.get(table!)![0]!) as Record<string, unknown>
  const { rows } = await client.query<{ j: string }>(`select row_to_json(x)::text as j from ${quoteIdent(table!)} x where id = $1`, [fileRow.id])
  const dbRow = JSON.parse(rows[0]!.j) as Record<string, unknown>
  for (const key of Object.keys(fileRow)) {
    if (JSON.stringify(fileRow[key]) !== JSON.stringify(dbRow[key])) console.log(`${table}.${key}: file ${JSON.stringify(fileRow[key])}  restored ${JSON.stringify(dbRow[key])}`)
  }
  await client.end()
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
