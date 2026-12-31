import { generateObject } from "ai"
import { z } from "zod"
import { getAiModel } from "@/lib/ai/client"
import { logAiSuggestion } from "@/lib/ai/log"

export const extractedQuoteSchema = z.object({
  supplierNameGuess: z.string().nullable().describe("The supplier/vendor name mentioned in the text, or null if not present"),
  currency: z.string().describe("3-letter currency code; guess USD if not stated"),
  lines: z
    .array(
      z.object({
        description: z.string(),
        qty: z.number().positive(),
        unitPrice: z.number().nonnegative(),
      })
    )
    .describe("Every line item found in the quote"),
})

export type ExtractedQuote = z.infer<typeof extractedQuoteSchema>

/** Extracts structured line items from a pasted supplier quote (email/PDF text). Throws if AI isn't configured — callers must check isAiConfigured() first. */
export async function extractQuoteFromText(orgId: string, userId: string | null, text: string): Promise<ExtractedQuote> {
  const { object } = await generateObject({
    model: getAiModel("extraction"),
    schema: extractedQuoteSchema,
    system:
      "Extract structured line items from this supplier quote text (an email, PDF export, or pasted table). " +
      "Only include what's actually in the text — never invent items, quantities, or prices that aren't present.",
    prompt: text,
  })

  await logAiSuggestion({ orgId, userId, type: "quote_extraction", input: { textLength: text.length }, output: object })
  return object
}
