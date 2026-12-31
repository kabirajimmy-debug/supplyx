/**
 * A plain recursive-character text splitter — no embedding/tokenizer
 * dependency needed just to cut text into overlapping windows. Splits on
 * paragraph breaks first, then sentence breaks, then hard character cuts,
 * falling back progressively only when a piece is still too large.
 */
export interface ChunkOptions {
  maxChars?: number
  overlapChars?: number
}

const SEPARATORS = ["\n\n", "\n", ". ", " "]

function splitBySeparators(text: string, maxChars: number, separatorIndex: number): string[] {
  if (text.length <= maxChars) return [text]

  if (separatorIndex >= SEPARATORS.length) {
    // Last resort: hard character cut — always terminates.
    const chunks: string[] = []
    for (let i = 0; i < text.length; i += maxChars) chunks.push(text.slice(i, i + maxChars))
    return chunks
  }

  const separator = SEPARATORS[separatorIndex]
  const parts = text.split(separator)

  // This separator doesn't occur in the text at all — move to the next one
  // instead of looping on a split that changed nothing.
  if (parts.length === 1) return splitBySeparators(text, maxChars, separatorIndex + 1)

  const chunks: string[] = []
  let current = ""
  for (const part of parts) {
    const candidate = current ? current + separator + part : part
    if (candidate.length <= maxChars) {
      current = candidate
      continue
    }
    if (current) chunks.push(current)
    if (part.length <= maxChars) {
      current = part
    } else {
      chunks.push(...splitBySeparators(part, maxChars, separatorIndex + 1))
      current = ""
    }
  }
  if (current) chunks.push(current)
  return chunks
}

/** Chunks with overlap so a fact split across a chunk boundary is still findable from either side. */
export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const { maxChars = 1500, overlapChars = 200 } = options
  const trimmed = text.trim()
  if (!trimmed) return []

  const rawChunks = splitBySeparators(trimmed, maxChars, 0).filter((c) => c.trim().length > 0)
  if (rawChunks.length <= 1 || overlapChars <= 0) return rawChunks

  const overlapped: string[] = []
  for (let i = 0; i < rawChunks.length; i++) {
    const prevTail = i > 0 ? rawChunks[i - 1].slice(-overlapChars) : ""
    overlapped.push(prevTail ? `${prevTail} ${rawChunks[i]}` : rawChunks[i])
  }
  return overlapped
}
