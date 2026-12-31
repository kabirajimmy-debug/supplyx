import { z } from "zod"

/**
 * HS (Harmonized System) code structure, validation, and formatting — the
 * real WCO standard, not a per-country classification lookup. Source:
 * Maersk, "What are HS codes?"
 * (https://www.maersk.com/logistics-explained/shipping-documentation/2023/08/27/what-are-hs-codes).
 *
 * This module validates and parses code SHAPE only. This app has no
 * comprehensive HS code-to-product classification database (the real one
 * covers 5,000+ product groups and is maintained by the WCO), and one is
 * deliberately not faked here — an invented classification could cause a
 * real customs misdeclaration. HsCodeManagement (the UI this backs) is a
 * per-organization reference library the user populates with codes they've
 * confirmed elsewhere (their customs broker, national tariff schedule, or
 * the WCO's own tools), not a code finder.
 */

/** Real, sourced facts about the standard — shown as reference/help text, never as classification data. */
export const HS_CODE_FACTS = {
  maintainedBy: "World Customs Organization (WCO)",
  countriesUsing: "200+",
  productGroups: "5,000+",
  internationalDigits: 6,
  updateCycleYears: 5,
  nationalExtensions: [
    { region: "United States", system: "Harmonized Tariff Schedule (HTS)", digits: 10 },
    { region: "European Union", system: "TARIC", digits: 10 },
  ],
  sourceUrl: "https://www.maersk.com/logistics-explained/shipping-documentation/2023/08/27/what-are-hs-codes",
} as const

/**
 * The 97 real, WCO-standardized HS chapters (2-digit level) — a stable,
 * internationally fixed taxonomy, not invented per-transaction data (the
 * same category of thing as this app's existing INCOTERMS/CUSTOMS_REGIMES
 * constant lists). Chapter 77 is officially reserved for future use and has
 * no title. This stops at the chapter level deliberately: the ~1,228
 * headings and ~5,600 subheadings beneath these chapters are real but this
 * app has no verified, complete source for them, so they are not guessed —
 * picking a chapter here narrows the category; the user still enters the
 * specific subheading themselves. Source (chapter titles): WCO Harmonized
 * System nomenclature, as tabulated at
 * https://howtoexportimport.com/Harmonized-System-Codes-HS-codes-Chapter-01-to-97-811.aspx
 */
export const HS_CHAPTERS: { code: string; title: string }[] = [
  { code: "01", title: "Live animals" },
  { code: "02", title: "Meat and edible meat offal" },
  { code: "03", title: "Fish and crustaceans" },
  { code: "04", title: "Dairy, eggs, honey, and edible products" },
  { code: "05", title: "Products of animal origin, not elsewhere specified" },
  { code: "06", title: "Live trees and other plants" },
  { code: "07", title: "Edible vegetables" },
  { code: "08", title: "Edible fruits and nuts; peel of citrus fruit or melons" },
  { code: "09", title: "Coffee, tea, mate, and spices" },
  { code: "10", title: "Cereals" },
  { code: "11", title: "Milling industry products" },
  { code: "12", title: "Oil seeds, miscellaneous grains, medicinal plants, straw" },
  { code: "13", title: "Lac, gums, resins, and other vegetable saps and extracts" },
  { code: "14", title: "Vegetable plaiting materials and other vegetable products" },
  { code: "15", title: "Animal or vegetable fats, oils, and waxes" },
  { code: "16", title: "Edible preparations of meat, fish, or crustaceans" },
  { code: "17", title: "Sugars and sugar confectionery" },
  { code: "18", title: "Cocoa and cocoa preparations" },
  { code: "19", title: "Preparations of cereals, flour, starch, or milk" },
  { code: "20", title: "Preparations of vegetables, fruit, nuts, or other plants" },
  { code: "21", title: "Miscellaneous edible preparations" },
  { code: "22", title: "Beverages, spirits, and vinegar" },
  { code: "23", title: "Residues and waste from food industries; animal feed" },
  { code: "24", title: "Tobacco and manufactured tobacco substitutes" },
  { code: "25", title: "Salt, sulphur, earth and stone, lime and cement" },
  { code: "26", title: "Ores, slag, and ash" },
  { code: "27", title: "Mineral fuels, oils, and products of their distillation" },
  { code: "28", title: "Inorganic chemicals; organic/inorganic compounds of precious metals" },
  { code: "29", title: "Organic chemicals" },
  { code: "30", title: "Pharmaceutical products" },
  { code: "31", title: "Fertilizers" },
  { code: "32", title: "Tanning/dyeing extracts, dyes, pigments, paints, and varnishes" },
  { code: "33", title: "Essential oils and resinoids; perfumery and cosmetic preparations" },
  { code: "34", title: "Soaps, waxes, scouring products, and candles" },
  { code: "35", title: "Albuminoidal substances, starches, glues, and enzymes" },
  { code: "36", title: "Explosives, matches, and pyrotechnic products" },
  { code: "37", title: "Photographic or cinematographic goods" },
  { code: "38", title: "Miscellaneous chemical products" },
  { code: "39", title: "Plastics and articles thereof" },
  { code: "40", title: "Rubber and articles thereof" },
  { code: "41", title: "Raw hides and skins (other than furskins) and leather" },
  { code: "42", title: "Articles of leather, saddlery, travel goods, and handbags" },
  { code: "43", title: "Furskins and artificial fur; manufactures thereof" },
  { code: "44", title: "Wood and articles of wood; wood charcoal" },
  { code: "45", title: "Cork and articles of cork" },
  { code: "46", title: "Manufactures of straw, esparto, or other plaiting materials" },
  { code: "47", title: "Pulp of wood or other fibrous cellulosic material; waste paper" },
  { code: "48", title: "Paper and paperboard; articles thereof" },
  { code: "49", title: "Printed books, newspapers, and other printed matter" },
  { code: "50", title: "Silk, including yarns and woven fabrics thereof" },
  { code: "51", title: "Wool and fine or coarse animal hair, including yarns and woven fabrics" },
  { code: "52", title: "Cotton, including yarns and woven fabrics thereof" },
  { code: "53", title: "Other vegetable textile fibers; paper yarn and woven fabrics" },
  { code: "54", title: "Man-made filaments, including yarns and woven fabrics" },
  { code: "55", title: "Man-made staple fibers, including yarns and woven fabrics" },
  { code: "56", title: "Wadding, felt, nonwovens, special yarns, twine, cordage, and ropes" },
  { code: "57", title: "Carpets and other textile floor coverings" },
  { code: "58", title: "Special woven fabrics, tufted textiles, lace, and tapestries" },
  { code: "59", title: "Impregnated, coated, or laminated textile fabrics for industrial use" },
  { code: "60", title: "Knitted or crocheted fabrics" },
  { code: "61", title: "Articles of apparel and clothing accessories — knitted or crocheted" },
  { code: "62", title: "Articles of apparel and clothing accessories — not knitted or crocheted" },
  { code: "63", title: "Other made-up textile articles; worn clothing and rags" },
  { code: "64", title: "Footwear, gaiters, and the like" },
  { code: "65", title: "Headgear and parts thereof" },
  { code: "66", title: "Umbrellas, walking sticks, whips, riding-crops, and parts" },
  { code: "67", title: "Prepared feathers/down, artificial flowers, human hair articles" },
  { code: "68", title: "Articles of stone, plaster, cement, asbestos, mica, or similar materials" },
  { code: "69", title: "Ceramic products" },
  { code: "70", title: "Glass and glassware" },
  { code: "71", title: "Pearls, precious stones/metals, jewelry, and coins" },
  { code: "72", title: "Iron and steel" },
  { code: "73", title: "Articles of iron or steel" },
  { code: "74", title: "Copper and articles thereof" },
  { code: "75", title: "Nickel and articles thereof" },
  { code: "76", title: "Aluminum and articles thereof" },
  { code: "77", title: "" }, // reserved for possible future use — no chapter is assigned here
  { code: "78", title: "Lead and articles thereof" },
  { code: "79", title: "Zinc and articles thereof" },
  { code: "80", title: "Tin and articles thereof" },
  { code: "81", title: "Other base metals; cermets; articles thereof" },
  { code: "82", title: "Tools, implements, cutlery, spoons, and forks of base metal" },
  { code: "83", title: "Miscellaneous articles of base metal" },
  { code: "84", title: "Nuclear reactors, boilers, machinery, and mechanical appliances" },
  { code: "85", title: "Electrical machinery/equipment; sound recorders; telecommunications equipment" },
  { code: "86", title: "Railway or tramway locomotives, rolling stock, and track fixtures" },
  { code: "87", title: "Vehicles other than railway or tramway rolling stock" },
  { code: "88", title: "Aircraft, spacecraft, and parts thereof" },
  { code: "89", title: "Ships, boats, and floating structures" },
  { code: "90", title: "Optical, photographic, measuring, medical, or surgical instruments" },
  { code: "91", title: "Clocks and watches and parts thereof" },
  { code: "92", title: "Musical instruments; parts and accessories" },
  { code: "93", title: "Arms and ammunition; parts and accessories" },
  { code: "94", title: "Furniture, bedding, lamps and lighting fittings, prefabricated buildings" },
  { code: "95", title: "Toys, games, and sports requisites; parts and accessories" },
  { code: "96", title: "Miscellaneous manufactured articles" },
  { code: "97", title: "Works of art, collectors' pieces, and antiques" },
].filter((c) => c.title !== "") // drop reserved chapter 77 from any UI that lists these

/** Strips dots/spaces/dashes some countries use for readability (e.g. "7210.49.00") down to plain digits. */
export function normalizeHsCode(raw: string): string {
  return raw.replace(/[.\s-]/g, "")
}

/**
 * The internationally standardized base is exactly 6 digits; countries may
 * extend it to 8 or 10 digits for their own tariff schedules (US HTS, EU
 * TARIC) — no other length is a valid HS-family code.
 */
export function isValidHsCodeFormat(raw: string): boolean {
  const normalized = normalizeHsCode(raw)
  return /^\d{6}(\d{2}){0,2}$/.test(normalized)
}

export interface HsCodeStructure {
  chapter: string /** digits 1-2 — broad product category */
  heading: string /** digits 1-4 — product group within the chapter */
  subheading: string /** digits 1-6 — the internationally standardized classification */
  nationalExtension: string | null /** digits 7+ — country-specific, only standardized within that country's own schedule */
}

export function parseHsCodeStructure(raw: string): HsCodeStructure | null {
  const normalized = normalizeHsCode(raw)
  if (!isValidHsCodeFormat(normalized)) return null
  return {
    chapter: normalized.slice(0, 2),
    heading: normalized.slice(0, 4),
    subheading: normalized.slice(0, 6),
    nationalExtension: normalized.length > 6 ? normalized.slice(6) : null,
  }
}

/** Canonical display grouping: XXXX.XX(.XX)(.XX) — e.g. "7210.49.00". */
export function formatHsCode(raw: string): string {
  const normalized = normalizeHsCode(raw)
  if (!isValidHsCodeFormat(normalized)) return raw
  const groups = [normalized.slice(0, 4), normalized.slice(4, 6), normalized.slice(6, 8), normalized.slice(8, 10)].filter(Boolean)
  return groups.join(".")
}

export const HS_CODE_FORMAT_MESSAGE =
  "HS codes are 6 digits (the international standard), optionally extended to 8 or 10 digits by country (e.g. 7210.49.00)"

/**
 * A zod schema piece for an OPTIONAL hsCode field (Product, shipment cargo
 * lines, customs declaration lines) — blank is fine, but a non-blank value
 * must still be a well-formed code. Validation only, deliberately no
 * .transform(): a schema used with react-hook-form's zodResolver needs its
 * input and output types to match exactly, so normalization happens
 * explicitly at the API route (call normalizeHsCode() there before writing
 * to the database) rather than being baked into the schema's inferred type.
 */
export function optionalHsCodeField() {
  return z
    .string()
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || isValidHsCodeFormat(v), { message: HS_CODE_FORMAT_MESSAGE })
}
