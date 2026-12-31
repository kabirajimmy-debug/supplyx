import { anthropic } from "@ai-sdk/anthropic"
import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { wrapLanguageModel, type LanguageModel, type ToolSet } from "ai"

export type AiProvider = "gemini" | "anthropic"

const geminiKey = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || ""

/** Ceiling for short "explain this" AI calls (summaries, rationales) — one attempt, no retries. */
export const NARRATION_TIMEOUT_MS = 20_000

/**
 * Which LLM provider SupplyX AI runs on. Gemini (Google DeepMind) is used
 * whenever its key is present; Anthropic is the fallback. Set AI_PROVIDER to
 * "gemini" or "anthropic" to force one when both keys are configured.
 */
export function aiProvider(): AiProvider | null {
  const forced = process.env.AI_PROVIDER
  if (forced === "gemini" && geminiKey()) return "gemini"
  if (forced === "anthropic" && process.env.ANTHROPIC_API_KEY) return "anthropic"
  if (geminiKey()) return "gemini"
  if (process.env.ANTHROPIC_API_KEY) return "anthropic"
  return null
}

export function isAiConfigured() {
  return aiProvider() !== null
}

/** The env var an administrator has to fix when the active provider rejects the key. */
export function aiKeyName() {
  return aiProvider() === "anthropic" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"
}

export function aiProviderLabel() {
  const provider = aiProvider()
  return provider === "gemini" ? "Google Gemini" : provider === "anthropic" ? "Anthropic Claude" : null
}

export type AiTask = "chat" | "narration" | "extraction"

/**
 * The one seam between SupplyX AI and its underlying LLM provider. Every
 * feature under lib/ai/* and app/api/v1/ai/* calls getAiModel() instead of
 * importing an SDK provider directly — swapping providers, or routing
 * different tasks to different models, means editing only this file. The
 * provider is infrastructure underneath SupplyX AI, not the product itself.
 */
export function getAiModel(_task: AiTask = "chat"): LanguageModel {
  if (aiProvider() === "gemini") return geminiWithFallback()
  return anthropic("claude-sonnet-5")
}

/** Tried in order. Override with GEMINI_MODEL (one id, or several separated by commas). */
const DEFAULT_GEMINI_MODELS = "gemini-3.6-flash,gemini-flash-latest,gemini-3.5-flash"
const GEMINI_ATTEMPT_MS = 45_000
const GEMINI_STREAM_START_MS = 20_000

/** Busy, rate-limited, retired or unreachable — worth trying the next model. A bad key or a bad request is not. */
function shouldTryNextModel(error: unknown, callerAborted: boolean) {
  if (callerAborted) return false
  const status = (error as { statusCode?: number } | null)?.statusCode
  return status === undefined || status === 404 || status === 408 || status === 429 || status >= 500
}

/**
 * Gemini models are individually overloaded or rate-limited fairly often
 * (503 "high demand", or simply no response), while a sibling model answers
 * at once. This wraps the first model so each call walks the list until one
 * responds, giving every attempt its own time limit.
 */
function geminiWithFallback(): LanguageModel {
  const google = createGoogleGenerativeAI({ apiKey: geminiKey() })
  const models = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODELS).split(",").map((id) => id.trim()).filter(Boolean).map((id) => google(id))
  if (models.length === 1) return models[0]

  async function attempt<T>(callerSignal: AbortSignal | undefined, limitMs: number, call: (model: (typeof models)[number], signal: AbortSignal) => PromiseLike<T>): Promise<T> {
    let lastError: unknown
    for (const model of models) {
      const timer = new AbortController()
      const timeout = setTimeout(() => timer.abort(new Error(`${model.modelId} did not respond in ${limitMs / 1000}s`)), limitMs)
      try {
        return await call(model, callerSignal ? AbortSignal.any([callerSignal, timer.signal]) : timer.signal)
      } catch (error) {
        lastError = timer.signal.aborted ? timer.signal.reason : error
        if (!shouldTryNextModel(timer.signal.aborted ? undefined : error, !!callerSignal?.aborted)) throw lastError
      } finally {
        clearTimeout(timeout)
      }
    }
    throw lastError
  }

  return wrapLanguageModel({
    model: models[0],
    middleware: {
      specificationVersion: "v4",
      wrapGenerate: ({ params }) => attempt(params.abortSignal, GEMINI_ATTEMPT_MS, (model, abortSignal) => model.doGenerate({ ...params, abortSignal })),
      // For streams the limit only covers getting the stream started: the timer is cleared once doStream resolves, after which only the caller's signal can abort.
      wrapStream: ({ params }) => attempt(params.abortSignal, GEMINI_STREAM_START_MS, (model, abortSignal) => model.doStream({ ...params, abortSignal })),
    },
  })
}

/**
 * The active provider's own server-side web search, for a research-only
 * call. Gemini grounds on Google Search; it can't be mixed with ordinary
 * function tools in one request, so callers pass this as the whole toolset.
 */
export function webSearchTools(maxUses = 5): ToolSet {
  if (aiProvider() === "gemini") return { google_search: createGoogleGenerativeAI({ apiKey: geminiKey() }).tools.googleSearch({}) }
  return { web_search: anthropic.tools.webSearch_20250305({ maxUses }) }
}
