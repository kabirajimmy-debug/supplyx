import { prisma } from "@/lib/prisma"
import { encodeArchive, quoteIdent, rowLine, type ArchiveHeader } from "@/lib/backup/format"

/**
 * Everything one organization owns, as a single archive: for handing a
 * customer their data, and for putting one customer's lost records back
 * without touching anyone else's (scripts/restore.ts --merge).
 *
 * Which rows belong to an organization is worked out from the database
 * itself rather than from a hand-kept list, so new tables are covered the
 * day they are added:
 *   - the organization's own row;
 *   - every row of a table with an "orgId" column equal to this organization;
 *   - then, repeatedly, rows of tables WITHOUT an "orgId" that point (by
 *     foreign key) at a row already included — purchase-order lines via
 *     their order, contacts via their supplier, and so on.
 * Tables with no path back to an organization (plan catalogue, etc.) are
 * platform data and are left out.
 */

const NEVER_EXPORTED: Record<string, string> = {
  sessions: "login sessions",
  verifications: "one-time codes",
  accounts: "password hashes and sign-in provider tokens",
  api_keys: "integration API key hashes — create new keys after a restore",
  _prisma_migrations: "schema bookkeeping",
}

interface ForeignKey {
  child: string
  childColumn: string
  parent: string
  parentColumn: string
  notNull: boolean
}

/** For each exportable table, the SQL condition (using $1 = organization id) that selects this organization's rows. */
export async function organizationScopes() {
  const [tables, orgIdTables, foreignKeys] = await Promise.all([
    prisma.$queryRawUnsafe<{ t: string }[]>(`select table_name as t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`),
    prisma.$queryRawUnsafe<{ t: string }[]>(`select table_name as t from information_schema.columns where table_schema = 'public' and column_name = 'orgId'`),
    // Single-column foreign keys only (all of this schema's are)
    prisma.$queryRawUnsafe<ForeignKey[]>(`
      select c.conrelid::regclass::text as child, a.attname as "childColumn",
             c.confrelid::regclass::text as parent, af.attname as "parentColumn", a.attnotnull as "notNull"
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      join pg_attribute af on af.attrelid = c.confrelid and af.attnum = c.confkey[1]
      where c.contype = 'f' and c.connamespace = 'public'::regnamespace and array_length(c.conkey, 1) = 1`),
  ])
  const unquote = (name: string) => name.replace(/^"|"$/g, "")
  const fks = foreignKeys.map((fk) => ({ ...fk, child: unquote(fk.child), parent: unquote(fk.parent) }))

  const scope = new Map<string, string>()
  scope.set("organizations", `"id" = $1`)
  for (const { t } of orgIdTables) if (!(t in NEVER_EXPORTED)) scope.set(t, `"orgId" = $1`)

  // Children without an orgId inherit from a parent that is already scoped. A required
  // (NOT NULL) link is preferred over an optional one; ties go to the first by name.
  let progressed = true
  while (progressed) {
    progressed = false
    for (const { t } of tables) {
      if (scope.has(t) || t in NEVER_EXPORTED) continue
      const candidates = fks
        .filter((fk) => fk.child === t && fk.parent !== t && scope.has(fk.parent))
        .sort((a, b) => Number(b.notNull) - Number(a.notNull) || a.childColumn.localeCompare(b.childColumn))
      const via = candidates[0]
      if (!via) continue
      scope.set(t, `${quoteIdent(via.childColumn)} in (select ${quoteIdent(via.parentColumn)} from ${quoteIdent(via.parent)} where ${scope.get(via.parent)})`)
      progressed = true
    }
  }
  const unscoped = tables.map((x) => x.t).filter((t) => !scope.has(t) && !(t in NEVER_EXPORTED))
  return { scope, unscoped }
}

export async function exportOrganization(orgId: string, now = new Date()) {
  const organization = await prisma.organization.findUnique({ where: { id: orgId }, select: { id: true, name: true } })
  if (!organization) throw new Error("Organization not found")

  const { scope, unscoped } = await organizationScopes()
  const lines: string[] = []
  const counts: Record<string, number> = {}
  for (const [table, where] of [...scope.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const rows = await prisma.$queryRawUnsafe<{ j: string }[]>(`select row_to_json(x)::text as j from ${quoteIdent(table)} x where ${where}`, orgId)
    if (rows.length === 0) continue
    counts[table] = rows.length
    for (const r of rows) lines.push(rowLine(table, r.j))
  }
  const header: ArchiveHeader = {
    kind: "organization-export",
    version: 1,
    createdAt: now.toISOString(),
    tables: counts,
    organization,
    excluded: { ...NEVER_EXPORTED, ...Object.fromEntries(unscoped.map((t) => [t, "platform data, not owned by an organization"])) },
  }
  return { archive: encodeArchive(header, lines), header, rows: lines.length }
}
