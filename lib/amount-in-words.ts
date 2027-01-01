/**
 * Amount in words for invoices, e.g. 4,271,600 UGX ->
 * "Four million two hundred seventy-one thousand six hundred shillings only."
 */

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
const SCALES = ["", "thousand", "million", "billion", "trillion"]

// [major singular, major plural, minor plural]
const CURRENCY_WORDS: Record<string, [string, string, string]> = {
  UGX: ["shilling", "shillings", "cents"],
  KES: ["shilling", "shillings", "cents"],
  TZS: ["shilling", "shillings", "cents"],
  SOS: ["shilling", "shillings", "cents"],
  USD: ["dollar", "dollars", "cents"],
  CAD: ["dollar", "dollars", "cents"],
  AUD: ["dollar", "dollars", "cents"],
  SGD: ["dollar", "dollars", "cents"],
  HKD: ["dollar", "dollars", "cents"],
  NZD: ["dollar", "dollars", "cents"],
  EUR: ["euro", "euros", "cents"],
  GBP: ["pound", "pounds", "pence"],
  RWF: ["franc", "francs", "centimes"],
  BIF: ["franc", "francs", "centimes"],
  CHF: ["franc", "francs", "centimes"],
  XAF: ["franc", "francs", "centimes"],
  XOF: ["franc", "francs", "centimes"],
  ZAR: ["rand", "rand", "cents"],
  NGN: ["naira", "naira", "kobo"],
  GHS: ["cedi", "cedis", "pesewas"],
  ETB: ["birr", "birr", "santim"],
  INR: ["rupee", "rupees", "paise"],
  CNY: ["yuan", "yuan", "fen"],
  JPY: ["yen", "yen", "sen"],
  AED: ["dirham", "dirhams", "fils"],
  SAR: ["riyal", "riyals", "halalas"],
}

function belowThousand(n: number): string {
  const parts: string[] = []
  const hundreds = Math.floor(n / 100)
  const rest = n % 100
  if (hundreds) parts.push(`${ONES[hundreds]} hundred`)
  if (rest) parts.push(rest < 20 ? ONES[rest] : TENS[Math.floor(rest / 10)] + (rest % 10 ? `-${ONES[rest % 10]}` : ""))
  return parts.join(" ")
}

export function integerToWords(value: number): string {
  let n = Math.floor(Math.abs(value))
  if (n === 0) return "zero"
  const groups: string[] = []
  let scale = 0
  while (n > 0 && scale < SCALES.length) {
    const chunk = n % 1000
    if (chunk) groups.unshift(belowThousand(chunk) + (SCALES[scale] ? ` ${SCALES[scale]}` : ""))
    n = Math.floor(n / 1000)
    scale++
  }
  return groups.join(" ")
}

export function currencyFractionDigits(currency: string) {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    return 2
  }
}

export function amountInWords(amount: number, currency: string): string {
  const code = currency.toUpperCase()
  const [one, many, minor] = CURRENCY_WORDS[code] ?? [code, code, "cents"]
  const digits = currencyFractionDigits(code)
  const rounded = Math.round(Math.abs(amount) * 10 ** digits) / 10 ** digits
  const major = Math.floor(rounded)
  const cents = digits > 0 ? Math.round((rounded - major) * 10 ** digits) : 0
  let text = `${integerToWords(major)} ${major === 1 ? one : many}`
  if (cents > 0) text += ` and ${integerToWords(cents)} ${minor}`
  text += " only."
  const full = (amount < 0 ? "minus " : "") + text
  return full.charAt(0).toUpperCase() + full.slice(1)
}
