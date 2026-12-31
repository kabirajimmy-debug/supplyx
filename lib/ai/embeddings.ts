/**
 * The embeddings provider for SupplyX AI's Knowledge Engine — mirrors
 * lib/ai/client.ts's getAiModel() seam for chat/completion models. Anthropic
 * has no first-party embeddings API, so this uses Voyage AI (Anthropic's
 * own recommended embeddings partner) via a plain fetch call rather than
 * pulling in a second provider SDK. Swapping embedding providers later
 * means editing only this file.
 *
 * voyage-3-lite produces 512-dimension vectors — matches the
 * `vector(512)` column on DocumentChunk.embedding (prisma/schema.prisma).
 * Changing the model here requires a matching column-width migration.
 */
export const EMBEDDING_DIMENSIONS = 512
const EMBEDDING_MODEL = "voyage-3-lite"

export function isEmbeddingConfigured() {
  return !!process.env.VOYAGE_API_KEY
}

export class EmbeddingError extends Error {}

interface VoyageEmbeddingResponse {
  data: { embedding: number[] }[]
}

/** Batches up to 128 texts per call (Voyage's own request limit) and returns one embedding vector per input, in order. */
export async function embedTexts(texts: string[], inputType: "document" | "query" = "document"): Promise<number[][]> {
  if (!isEmbeddingConfigured()) throw new EmbeddingError("Embeddings aren't configured (missing VOYAGE_API_KEY)")
  if (texts.length === 0) return []

  const results: number[][] = []
  for (let i = 0; i < texts.length; i += 128) {
    const batch = texts.slice(i, i + 128)
    const res = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.VOYAGE_API_KEY}` },
      body: JSON.stringify({ input: batch, model: EMBEDDING_MODEL, input_type: inputType }),
    })
    if (!res.ok) {
      const body = await res.text().catch(() => "")
      throw new EmbeddingError(`Voyage embeddings request failed (${res.status}): ${body.slice(0, 300)}`)
    }
    const json = (await res.json()) as VoyageEmbeddingResponse
    results.push(...json.data.map((d) => d.embedding))
  }
  return results
}

export async function embedText(text: string, inputType: "document" | "query" = "document"): Promise<number[]> {
  const [vector] = await embedTexts([text], inputType)
  return vector
}

/** pgvector's raw-SQL literal format: "[0.1,0.2,...]". */
export function toVectorLiteral(vector: number[]): string {
  return `[${vector.join(",")}]`
}
