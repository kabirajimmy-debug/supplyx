import { z } from "zod"

const optional = z.string().optional()

export const companyProfileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  address: optional,
  country: optional,
  phone: optional,
  email: z.string().email().optional().or(z.literal("")),
  taxId: optional,

  // International documents — printed on purchase orders, invoices and contracts
  legalName: optional,
  city: optional,
  postalCode: optional,
  website: optional,
  currency: z.string().length(3, "Use a 3-letter ISO currency code").optional().or(z.literal("")),
  documentLocale: optional,
  defaultPaymentTerms: optional,
  bankName: optional,
  bankAccountName: optional,
  bankAccountNumber: optional,
  bankIban: optional,
  bankSwiftCode: optional,
  bankCountry: optional,
  documentFooter: optional,
  businessRegNumber: optional,
  tradeName: optional,
  invoiceFormat: z.enum(["STANDARD", "URA_EFRIS"]).optional().or(z.literal("")),
  allowSelfApproval: z.boolean().optional(),
  documentLogo: z
    .string()
    .max(700_000, "Logo is too large")
    .regex(/^data:image\/(png|jpeg);base64,/, "Logo must be a PNG or JPEG image")
    .optional()
    .or(z.literal("")),
})

export type CompanyProfileInput = z.infer<typeof companyProfileSchema>

export const DOCUMENT_LOCALES = [
  { value: "en-GB", label: "English (UK) — 31/12/2026, 1,234.50" },
  { value: "en-US", label: "English (US) — 12/31/2026, 1,234.50" },
  { value: "fr-FR", label: "French — 31/12/2026, 1 234,50" },
  { value: "de-DE", label: "German — 31.12.2026, 1.234,50" },
  { value: "es-ES", label: "Spanish — 31/12/2026, 1.234,50" },
  { value: "pt-BR", label: "Portuguese (Brazil) — 31/12/2026, 1.234,50" },
  { value: "ar-AE", label: "Arabic (UAE)" },
  { value: "zh-CN", label: "Chinese (Simplified) — 2026/12/31" },
  { value: "sw-KE", label: "Swahili (Kenya)" },
] as const
