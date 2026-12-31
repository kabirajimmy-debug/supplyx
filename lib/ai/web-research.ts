import { generateText } from "ai"
import { getAiModel, webSearchTools } from "@/lib/ai/client"

export interface WebSource {
  url: string
  title: string | null
}

/**
 * One research-only model call grounded on the active provider's web search
 * (Google Search when running on Gemini). Returns the written answer and the
 * pages it was grounded on. Kept separate from ordinary tool-calling runs
 * because Gemini can't mix search grounding with function tools in one request.
 */
export async function researchWeb(question: string, system?: string): Promise<{ text: string; sources: WebSource[] }> {
  const result = await generateText({
    model: getAiModel("chat"),
    system:
      system ??
      "You are a supply-chain research assistant. Search the web and answer with concrete, current facts — named companies, prices with currency and date, " +
        "locations, regulations. Name the source for each fact. Say plainly when something could not be found. Never invent companies, prices or contacts.",
    prompt: question,
    tools: webSearchTools(3),
    maxRetries: 1,
    // A grounded search that hasn't answered in a minute won't — never let it stall the run.
    abortSignal: AbortSignal.timeout(60_000),
  })
  const seen = new Set<string>()
  const sources: WebSource[] = []
  for (const s of result.sources ?? []) {
    if (s.sourceType !== "url" || !s.url || seen.has(s.url)) continue
    seen.add(s.url)
    sources.push({ url: s.url, title: s.title ?? null })
  }
  return { text: result.text, sources }
}
