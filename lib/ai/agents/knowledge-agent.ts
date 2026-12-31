import { tool } from "ai"
import { z } from "zod"
import { searchKnowledge } from "@/lib/ai/knowledge"
import { isEmbeddingConfigured } from "@/lib/ai/embeddings"

/**
 * Knowledge Agent — semantic search over the org's own ingested documents
 * (contracts, quotations, invoices, POs uploaded through the app's normal
 * Documents flow). searchKnowledge() itself enforces the orgId scope in the
 * same raw SQL statement as the vector search, so this tool cannot be made
 * to return another tenant's chunks regardless of what the model passes in.
 */
export function buildKnowledgeAgentTools(orgId: string) {
  return {
    searchDocuments: tool({
      description:
        "Semantic search over the organization's own uploaded documents (contracts, quotations, invoices, purchase " +
        "orders) to answer questions from their actual content. Returns real excerpts with the source document name — " +
        "always cite the document name when using a result, and say plainly if nothing relevant was found rather than " +
        "guessing.",
      inputSchema: z.object({
        query: z.string().min(1).describe("What to search for, in natural language"),
        limit: z.number().int().positive().max(10).default(5),
      }),
      execute: async ({ query, limit }) => {
        if (!isEmbeddingConfigured()) {
          return { configured: false, message: "Document search isn't configured yet (missing VOYAGE_API_KEY)." }
        }
        const results = await searchKnowledge(orgId, query, limit)
        return {
          configured: true,
          results: results.map((r) => ({
            documentId: r.documentId,
            fileName: r.fileName,
            excerpt: r.content,
            relevance: Math.round((1 - r.distance) * 100) / 100,
          })),
        }
      },
    }),
  }
}
