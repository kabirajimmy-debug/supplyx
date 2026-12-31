import { randomUUID } from "crypto"
import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { chunkText } from "@/lib/ai/chunking"
import { embedTexts, embedText, toVectorLiteral, isEmbeddingConfigured } from "@/lib/ai/embeddings"

const EXTRACTABLE_TEXT_TYPES = new Set(["text/csv", "text/plain"])

/**
 * Extracts plain text from a document's own stored bytes. PDF is supported
 * via pdf-parse; CSV/plain text is read directly. Word/Excel documents and
 * images are not yet extracted — a real, documented gap (not silently
 * pretending they're searchable), not something faked with placeholder text.
 */
async function extractText(fileUrl: string, mimeType: string | null): Promise<string | null> {
  const res = await fetch(fileUrl)
  if (!res.ok) return null

  if (mimeType === "application/pdf") {
    const { PDFParse } = await import("pdf-parse")
    const buffer = Buffer.from(await res.arrayBuffer())
    const parser = new PDFParse({ data: buffer })
    try {
      const result = await parser.getText()
      return result.text
    } finally {
      await parser.destroy()
    }
  }

  if (mimeType && EXTRACTABLE_TEXT_TYPES.has(mimeType)) {
    return res.text()
  }

  return null
}

export interface IngestResult {
  status: "ingested" | "skipped_unsupported_type" | "skipped_empty" | "skipped_not_configured" | "error"
  chunkCount?: number
  error?: string
}

/**
 * Extracts, chunks, and embeds one Document into DocumentChunk rows —
 * SupplyX AI's Knowledge Engine ingestion pipeline. Best-effort and
 * non-blocking by design (same discipline as lib/ai/log.ts's
 * logAiSuggestion): called right after a document upload, but a failure
 * here must never fail the upload itself. Re-ingesting a document replaces
 * its previous chunks rather than duplicating them.
 */
export async function ingestDocument(orgId: string, documentId: string): Promise<IngestResult> {
  if (!isEmbeddingConfigured()) return { status: "skipped_not_configured" }

  const document = await tenantDb(orgId).document.findUnique({ where: { id: documentId } })
  if (!document) return { status: "error", error: "Document not found" }

  let text: string | null
  try {
    text = await extractText(document.fileUrl, document.mimeType)
  } catch (error) {
    return { status: "error", error: error instanceof Error ? error.message : "Extraction failed" }
  }
  if (text === null) return { status: "skipped_unsupported_type" }

  const chunks = chunkText(text)
  if (chunks.length === 0) return { status: "skipped_empty" }

  const vectors = await embedTexts(chunks, "document")

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`DELETE FROM document_chunks WHERE "documentId" = ${documentId}`
    for (let i = 0; i < chunks.length; i++) {
      const id = randomUUID()
      const literal = toVectorLiteral(vectors[i])
      await tx.$executeRawUnsafe(
        `INSERT INTO document_chunks (id, "orgId", "documentId", "chunkIndex", content, embedding, "createdAt")
         VALUES ($1, $2, $3, $4, $5, $6::vector, now())`,
        id,
        orgId,
        documentId,
        i,
        chunks[i],
        literal
      )
    }
  })

  return { status: "ingested", chunkCount: chunks.length }
}

export interface KnowledgeSearchResult {
  chunkId: string
  documentId: string
  fileName: string
  chunkIndex: number
  content: string
  distance: number
}

/**
 * Semantic search over the org's own ingested document chunks, scoped by
 * orgId in the SAME raw query as the vector distance operator — this table
 * is never reachable through tenantDb() (pgvector's `<=>` has no Prisma
 * query-builder equivalent), so this function IS the tenant-isolation
 * boundary for document_chunks. It must never accept an orgId from
 * anywhere other than the caller's own verified session.
 */
export async function searchKnowledge(orgId: string, query: string, limit: number = 5): Promise<KnowledgeSearchResult[]> {
  if (!isEmbeddingConfigured()) return []

  const queryVector = await embedText(query, "query")
  const literal = toVectorLiteral(queryVector)

  const rows = await prisma.$queryRawUnsafe<
    { chunkId: string; documentId: string; fileName: string; chunkIndex: number; content: string; distance: number }[]
  >(
    `SELECT dc.id AS "chunkId", dc."documentId", d."fileName", dc."chunkIndex", dc.content,
            (dc.embedding <=> $1::vector) AS distance
     FROM document_chunks dc
     JOIN documents d ON d.id = dc."documentId"
     WHERE dc."orgId" = $2
     ORDER BY dc.embedding <=> $1::vector
     LIMIT $3`,
    literal,
    orgId,
    limit
  )

  return rows
}
