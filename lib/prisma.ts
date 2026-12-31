import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@/generated/prisma/client"

declare global {
  var __prisma: PrismaClient | undefined
}

// Plain node-postgres over TCP, not the Neon WebSocket driver: this process
// is a normal long-lived Node.js server (`next dev`/`next start`), not an
// edge/serverless runtime, so it can hold a real TCP connection pool open —
// the WebSocket-over-HTTPS tunneling the Neon serverless driver adds exists
// specifically to work around edge runtimes having no raw socket access,
// and on a real server it's pure overhead: it was adding roughly a second of
// connection-establishment latency to every single query, including trivial
// single-table selects. DATABASE_URL already points at Neon's PgBouncer
// pooler endpoint, so this still gets proper pooling.
//
// Pool tuning matters a lot here because the database is far away (Neon
// eu-central-1): one query is a single ~300-500 ms round trip, but opening a
// NEW connection is a TCP + TLS + auth handshake of 5+ round trips (2 s or
// more). node-postgres' default closes idle connections after 10 s, so
// nearly every click after a short pause paid that handshake again. Keep
// connections open for 10 minutes and keep the sockets alive instead.
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 10 * 60_000,
  connectionTimeoutMillis: 30_000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10_000,
})

export const prisma = globalThis.__prisma ?? new PrismaClient({ adapter })

if (process.env.NODE_ENV !== "production") {
  globalThis.__prisma = prisma
}
