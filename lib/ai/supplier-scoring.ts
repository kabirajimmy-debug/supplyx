/**
 * The Supplier Scoring Engine — a deterministic, explainable weighted score
 * over a supplier's real tracked metrics. Never computed by the LLM itself
 * (an LLM asked to "score" a supplier from a prose description would be
 * guessing); this is plain arithmetic over real columns
 * (Supplier.qualityScore/deliveryScore/riskScore), with the weights and
 * per-factor contribution always returned alongside the final number so a
 * caller (human or AI) can explain *why* a supplier scored the way it did.
 *
 * Weights are a parameter with sensible defaults, not yet configurable per
 * organization through an admin UI — that's a real follow-up once there's a
 * concrete request to change the default weighting, not simulated here.
 */
export interface SupplierScoreWeights {
  quality: number
  delivery: number
  risk: number
}

export const DEFAULT_SUPPLIER_SCORE_WEIGHTS: SupplierScoreWeights = {
  quality: 0.4,
  delivery: 0.4,
  risk: 0.2,
}

export interface SupplierScoreInput {
  qualityScore: number
  deliveryScore: number
  riskScore: number
}

export interface SupplierScoreFactor {
  label: string
  value: number
  weight: number
  contribution: number
}

export interface SupplierScoreResult {
  score: number
  factors: SupplierScoreFactor[]
}

export function computeSupplierScore(input: SupplierScoreInput, weights: SupplierScoreWeights = DEFAULT_SUPPLIER_SCORE_WEIGHTS): SupplierScoreResult {
  // riskScore is "higher = riskier" in the schema, so it's inverted before
  // weighting — a supplier scoring 10/100 on risk should pull the overall
  // score UP, not down.
  const invertedRisk = 100 - input.riskScore

  const factors: SupplierScoreFactor[] = [
    { label: "Quality", value: input.qualityScore, weight: weights.quality, contribution: input.qualityScore * weights.quality },
    { label: "Delivery", value: input.deliveryScore, weight: weights.delivery, contribution: input.deliveryScore * weights.delivery },
    { label: "Risk (inverted)", value: invertedRisk, weight: weights.risk, contribution: invertedRisk * weights.risk },
  ]

  const score = Math.round(factors.reduce((sum, f) => sum + f.contribution, 0))

  return { score, factors: factors.map((f) => ({ ...f, contribution: Math.round(f.contribution) })) }
}
