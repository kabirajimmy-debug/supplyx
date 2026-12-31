import { z } from "zod"

export const COMPANY_TYPES = ["manufacturer", "supplier", "distributor", "buyer", "logistics", "customs", "service"] as const

export const tradingProfileSchema = z.object({
  displayName: z.string().min(2, "Display name must be at least 2 characters"),
  tagline: z.string().max(200).optional().or(z.literal("")),
  companyType: z.enum(COMPANY_TYPES),
  countriesServed: z.array(z.string()),
  tradeCapabilities: z.array(z.string()),
  certifications: z.array(z.string()),
  yearsInBusiness: z.number().int().min(0).max(200).optional().nullable(),
  isPublished: z.boolean(),
})

export type TradingProfileInput = z.infer<typeof tradingProfileSchema>

export const marketplaceListingSchema = z.object({
  productId: z.string().min(1, "Select a product"),
  visibility: z.enum(["PRIVATE", "COMMUNITY", "SELECTED_PARTNERS"]),
  priceMin: z.number().nonnegative().optional().nullable(),
  priceMax: z.number().nonnegative().optional().nullable(),
  currency: z.string().optional().or(z.literal("")),
  availableQty: z.number().nonnegative().optional().nullable(),
  imageUrls: z.array(z.string()),
})

export type MarketplaceListingInput = z.infer<typeof marketplaceListingSchema>
