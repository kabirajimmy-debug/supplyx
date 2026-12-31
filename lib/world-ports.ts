/**
 * A built-in gazetteer of the world's main seaports, cargo airports and
 * trade hubs. Shipments record their international leg as free text
 * ("Shanghai", "Mombasa Port", "JKIA") with no coordinates, so this lets the
 * movements map place them instantly and offline; anything not listed falls
 * back to the geocoder. Coordinates are the port/airport/city itself, to
 * roughly a kilometre — good for a world map, not for navigation.
 */
export interface WorldPort {
  name: string
  country: string
  lat: number
  lng: number
  /** Other names and codes people type for the same place (lowercase). */
  aliases?: string[]
}

export const WORLD_PORTS: WorldPort[] = [
  // East & Central Africa
  { name: "Mombasa", country: "Kenya", lat: -4.0435, lng: 39.6682, aliases: ["kilindini", "kemba"] },
  { name: "Nairobi", country: "Kenya", lat: -1.3192, lng: 36.9278, aliases: ["jkia", "jomo kenyatta", "nbo", "embakasi"] },
  { name: "Lamu", country: "Kenya", lat: -2.2717, lng: 40.902 },
  { name: "Kisumu", country: "Kenya", lat: -0.0917, lng: 34.768 },
  { name: "Malaba", country: "Uganda", lat: 0.6353, lng: 34.2756 },
  { name: "Busia", country: "Uganda", lat: 0.4669, lng: 34.0922 },
  { name: "Kampala", country: "Uganda", lat: 0.3476, lng: 32.5825, aliases: ["nakawa", "namanve"] },
  { name: "Entebbe", country: "Uganda", lat: 0.0424, lng: 32.4435, aliases: ["ebb"] },
  { name: "Jinja", country: "Uganda", lat: 0.4244, lng: 33.2041 },
  { name: "Gulu", country: "Uganda", lat: 2.7724, lng: 32.2881 },
  { name: "Mbarara", country: "Uganda", lat: -0.6072, lng: 30.6545 },
  { name: "Dar es Salaam", country: "Tanzania", lat: -6.8235, lng: 39.2695, aliases: ["dar", "tzdar"] },
  { name: "Tanga", country: "Tanzania", lat: -5.0689, lng: 39.0988 },
  { name: "Mwanza", country: "Tanzania", lat: -2.5164, lng: 32.9175 },
  { name: "Arusha", country: "Tanzania", lat: -3.3869, lng: 36.683 },
  { name: "Kigali", country: "Rwanda", lat: -1.9441, lng: 30.0619, aliases: ["kgl"] },
  { name: "Bujumbura", country: "Burundi", lat: -3.3614, lng: 29.3599 },
  { name: "Juba", country: "South Sudan", lat: 4.8594, lng: 31.5713 },
  { name: "Goma", country: "DR Congo", lat: -1.6585, lng: 29.2205 },
  { name: "Kinshasa", country: "DR Congo", lat: -4.4419, lng: 15.2663 },
  { name: "Lubumbashi", country: "DR Congo", lat: -11.6876, lng: 27.5026 },
  { name: "Addis Ababa", country: "Ethiopia", lat: 8.9806, lng: 38.7578, aliases: ["bole", "add"] },
  { name: "Djibouti", country: "Djibouti", lat: 11.5886, lng: 43.1456 },
  { name: "Mogadishu", country: "Somalia", lat: 2.0469, lng: 45.3182 },
  { name: "Berbera", country: "Somalia", lat: 10.4396, lng: 45.0143 },
  { name: "Port Sudan", country: "Sudan", lat: 19.6158, lng: 37.2164 },
  // Southern, West & North Africa
  { name: "Durban", country: "South Africa", lat: -29.8587, lng: 31.0218 },
  { name: "Cape Town", country: "South Africa", lat: -33.9249, lng: 18.4241 },
  { name: "Johannesburg", country: "South Africa", lat: -26.1367, lng: 28.2411, aliases: ["or tambo", "jnb"] },
  { name: "Maputo", country: "Mozambique", lat: -25.9692, lng: 32.5732 },
  { name: "Beira", country: "Mozambique", lat: -19.8436, lng: 34.8389 },
  { name: "Lusaka", country: "Zambia", lat: -15.3875, lng: 28.3228 },
  { name: "Harare", country: "Zimbabwe", lat: -17.8252, lng: 31.0335 },
  { name: "Walvis Bay", country: "Namibia", lat: -22.9576, lng: 14.5053 },
  { name: "Luanda", country: "Angola", lat: -8.839, lng: 13.2894 },
  { name: "Lagos", country: "Nigeria", lat: 6.4474, lng: 3.3903, aliases: ["apapa", "tin can", "lekki"] },
  { name: "Tema", country: "Ghana", lat: 5.6405, lng: -0.0167, aliases: ["accra"] },
  { name: "Abidjan", country: "Ivory Coast", lat: 5.3097, lng: -4.0127 },
  { name: "Dakar", country: "Senegal", lat: 14.6928, lng: -17.4467 },
  { name: "Douala", country: "Cameroon", lat: 4.0511, lng: 9.7679 },
  { name: "Lome", country: "Togo", lat: 6.1375, lng: 1.2123, aliases: ["lomé"] },
  { name: "Alexandria", country: "Egypt", lat: 31.2001, lng: 29.9187 },
  { name: "Port Said", country: "Egypt", lat: 31.2653, lng: 32.3019, aliases: ["suez"] },
  { name: "Cairo", country: "Egypt", lat: 30.0444, lng: 31.2357 },
  { name: "Tanger Med", country: "Morocco", lat: 35.8894, lng: -5.5031, aliases: ["tangier", "tanger"] },
  { name: "Casablanca", country: "Morocco", lat: 33.5731, lng: -7.5898 },
  // Middle East
  { name: "Jebel Ali", country: "United Arab Emirates", lat: 25.0118, lng: 55.0612, aliases: ["dubai", "dxb", "dwc"] },
  { name: "Abu Dhabi", country: "United Arab Emirates", lat: 24.4539, lng: 54.3773, aliases: ["khalifa"] },
  { name: "Sharjah", country: "United Arab Emirates", lat: 25.3463, lng: 55.4209 },
  { name: "Jeddah", country: "Saudi Arabia", lat: 21.4858, lng: 39.1925 },
  { name: "Dammam", country: "Saudi Arabia", lat: 26.4207, lng: 50.0888 },
  { name: "Salalah", country: "Oman", lat: 17.0151, lng: 54.0924 },
  { name: "Sohar", country: "Oman", lat: 24.3643, lng: 56.7468 },
  { name: "Doha", country: "Qatar", lat: 25.2854, lng: 51.531, aliases: ["hamad"] },
  { name: "Istanbul", country: "Turkey", lat: 41.0082, lng: 28.9784, aliases: ["ambarli"] },
  { name: "Mersin", country: "Turkey", lat: 36.8121, lng: 34.6415 },
  { name: "Haifa", country: "Israel", lat: 32.794, lng: 34.9896 },
  // South & South-East Asia
  { name: "Mumbai", country: "India", lat: 18.9498, lng: 72.9512, aliases: ["nhava sheva", "jnpt", "bombay"] },
  { name: "Mundra", country: "India", lat: 22.8394, lng: 69.7219 },
  { name: "Chennai", country: "India", lat: 13.0827, lng: 80.2707 },
  { name: "Kolkata", country: "India", lat: 22.5726, lng: 88.3639 },
  { name: "Delhi", country: "India", lat: 28.5562, lng: 77.1, aliases: ["new delhi", "del"] },
  { name: "Karachi", country: "Pakistan", lat: 24.8607, lng: 67.0011, aliases: ["port qasim"] },
  { name: "Colombo", country: "Sri Lanka", lat: 6.9271, lng: 79.8612 },
  { name: "Chittagong", country: "Bangladesh", lat: 22.3569, lng: 91.7832, aliases: ["chattogram"] },
  { name: "Singapore", country: "Singapore", lat: 1.2644, lng: 103.84 },
  { name: "Port Klang", country: "Malaysia", lat: 3.0, lng: 101.4, aliases: ["klang", "kuala lumpur"] },
  { name: "Tanjung Pelepas", country: "Malaysia", lat: 1.3667, lng: 103.55 },
  { name: "Jakarta", country: "Indonesia", lat: -6.1045, lng: 106.8865, aliases: ["tanjung priok"] },
  { name: "Surabaya", country: "Indonesia", lat: -7.2575, lng: 112.7521 },
  { name: "Laem Chabang", country: "Thailand", lat: 13.0827, lng: 100.8833, aliases: ["bangkok"] },
  { name: "Ho Chi Minh City", country: "Vietnam", lat: 10.7626, lng: 106.6602, aliases: ["saigon", "cat lai", "hcmc"] },
  { name: "Hai Phong", country: "Vietnam", lat: 20.8449, lng: 106.6881, aliases: ["haiphong", "hanoi"] },
  { name: "Manila", country: "Philippines", lat: 14.5995, lng: 120.9842 },
  // East Asia
  { name: "Shanghai", country: "China", lat: 31.2304, lng: 121.4737, aliases: ["yangshan", "pvg", "cnsha"] },
  { name: "Ningbo", country: "China", lat: 29.8683, lng: 121.544, aliases: ["zhoushan"] },
  { name: "Shenzhen", country: "China", lat: 22.5431, lng: 114.0579, aliases: ["yantian", "shekou"] },
  { name: "Guangzhou", country: "China", lat: 23.1291, lng: 113.2644, aliases: ["nansha", "canton"] },
  { name: "Qingdao", country: "China", lat: 36.0671, lng: 120.3826 },
  { name: "Tianjin", country: "China", lat: 39.0842, lng: 117.2009, aliases: ["xingang", "beijing"] },
  { name: "Xiamen", country: "China", lat: 24.4798, lng: 118.0894 },
  { name: "Dalian", country: "China", lat: 38.914, lng: 121.6147 },
  { name: "Yiwu", country: "China", lat: 29.3068, lng: 120.0751 },
  { name: "Hong Kong", country: "Hong Kong", lat: 22.3193, lng: 114.1694, aliases: ["hkg"] },
  { name: "Kaohsiung", country: "Taiwan", lat: 22.6273, lng: 120.3014, aliases: ["taipei"] },
  { name: "Busan", country: "South Korea", lat: 35.1796, lng: 129.0756, aliases: ["pusan"] },
  { name: "Incheon", country: "South Korea", lat: 37.4563, lng: 126.7052, aliases: ["seoul"] },
  { name: "Tokyo", country: "Japan", lat: 35.6762, lng: 139.6503, aliases: ["yokohama", "narita"] },
  { name: "Osaka", country: "Japan", lat: 34.6937, lng: 135.5023, aliases: ["kobe"] },
  { name: "Nagoya", country: "Japan", lat: 35.1815, lng: 136.9066 },
  // Europe
  { name: "Rotterdam", country: "Netherlands", lat: 51.9244, lng: 4.4777, aliases: ["maasvlakte"] },
  { name: "Amsterdam", country: "Netherlands", lat: 52.3105, lng: 4.7683, aliases: ["schiphol", "ams"] },
  { name: "Antwerp", country: "Belgium", lat: 51.2194, lng: 4.4025, aliases: ["zeebrugge", "antwerpen"] },
  { name: "Hamburg", country: "Germany", lat: 53.5511, lng: 9.9937 },
  { name: "Bremerhaven", country: "Germany", lat: 53.5396, lng: 8.5809, aliases: ["bremen"] },
  { name: "Frankfurt", country: "Germany", lat: 50.0379, lng: 8.5622, aliases: ["fra"] },
  { name: "Felixstowe", country: "United Kingdom", lat: 51.9617, lng: 1.3513 },
  { name: "Southampton", country: "United Kingdom", lat: 50.9097, lng: -1.4044 },
  { name: "London", country: "United Kingdom", lat: 51.5074, lng: -0.1278, aliases: ["heathrow", "lhr", "london gateway", "tilbury"] },
  { name: "Le Havre", country: "France", lat: 49.4944, lng: 0.1079 },
  { name: "Marseille", country: "France", lat: 43.2965, lng: 5.3698, aliases: ["fos"] },
  { name: "Paris", country: "France", lat: 49.0097, lng: 2.5479, aliases: ["cdg", "charles de gaulle"] },
  { name: "Valencia", country: "Spain", lat: 39.4699, lng: -0.3763 },
  { name: "Algeciras", country: "Spain", lat: 36.1408, lng: -5.4562 },
  { name: "Barcelona", country: "Spain", lat: 41.3851, lng: 2.1734 },
  { name: "Genoa", country: "Italy", lat: 44.4056, lng: 8.9463, aliases: ["genova"] },
  { name: "Gioia Tauro", country: "Italy", lat: 38.4333, lng: 15.9 },
  { name: "Piraeus", country: "Greece", lat: 37.9475, lng: 23.6372, aliases: ["athens"] },
  { name: "Gdansk", country: "Poland", lat: 54.352, lng: 18.6466 },
  { name: "Gothenburg", country: "Sweden", lat: 57.7089, lng: 11.9746 },
  { name: "Saint Petersburg", country: "Russia", lat: 59.9311, lng: 30.3609, aliases: ["st petersburg"] },
  // Americas
  { name: "Los Angeles", country: "United States", lat: 33.7405, lng: -118.2723, aliases: ["long beach", "lax"] },
  { name: "Oakland", country: "United States", lat: 37.8044, lng: -122.2712, aliases: ["san francisco"] },
  { name: "Seattle", country: "United States", lat: 47.6062, lng: -122.3321, aliases: ["tacoma"] },
  { name: "New York", country: "United States", lat: 40.6681, lng: -74.0451, aliases: ["newark", "new jersey", "jfk"] },
  { name: "Savannah", country: "United States", lat: 32.0809, lng: -81.0912 },
  { name: "Houston", country: "United States", lat: 29.7604, lng: -95.3698 },
  { name: "Miami", country: "United States", lat: 25.7617, lng: -80.1918 },
  { name: "Chicago", country: "United States", lat: 41.8781, lng: -87.6298, aliases: ["ord"] },
  { name: "Memphis", country: "United States", lat: 35.0424, lng: -89.9767 },
  { name: "Vancouver", country: "Canada", lat: 49.2827, lng: -123.1207 },
  { name: "Montreal", country: "Canada", lat: 45.5017, lng: -73.5673 },
  { name: "Toronto", country: "Canada", lat: 43.6532, lng: -79.3832 },
  { name: "Manzanillo", country: "Mexico", lat: 19.0522, lng: -104.3158 },
  { name: "Veracruz", country: "Mexico", lat: 19.1738, lng: -96.1342 },
  { name: "Colon", country: "Panama", lat: 9.3547, lng: -79.9015, aliases: ["colón", "balboa", "panama"] },
  { name: "Cartagena", country: "Colombia", lat: 10.391, lng: -75.4794 },
  { name: "Santos", country: "Brazil", lat: -23.9608, lng: -46.3336, aliases: ["sao paulo", "são paulo"] },
  { name: "Buenos Aires", country: "Argentina", lat: -34.6037, lng: -58.3816 },
  { name: "Callao", country: "Peru", lat: -12.0566, lng: -77.1181, aliases: ["lima"] },
  { name: "Valparaiso", country: "Chile", lat: -33.0472, lng: -71.6127, aliases: ["san antonio", "valparaíso"] },
  // Oceania
  { name: "Sydney", country: "Australia", lat: -33.9667, lng: 151.2167, aliases: ["port botany"] },
  { name: "Melbourne", country: "Australia", lat: -37.8136, lng: 144.9631 },
  { name: "Brisbane", country: "Australia", lat: -27.4698, lng: 153.0251 },
  { name: "Fremantle", country: "Australia", lat: -32.0569, lng: 115.7439, aliases: ["perth"] },
  { name: "Auckland", country: "New Zealand", lat: -36.8485, lng: 174.7633 },
]

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(port|seaport|harbour|harbor|airport|international|intl|terminal|container|icd|of|the)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()

const INDEX: { key: string; port: WorldPort }[] = WORLD_PORTS.flatMap((port) => [port.name, ...(port.aliases ?? [])].map((name) => ({ key: normalize(name), port })))
  // Longest names first so "port said" wins over a shorter name contained in it.
  .sort((a, b) => b.key.length - a.key.length)

/** Edit distance, abandoned early once it exceeds `max`. */
function editDistance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    if (Math.min(...row) > max) return max + 1
    prev = row
  }
  return prev[b.length]
}

/**
 * Finds the port/hub a free-text location refers to: exact name first, then
 * a whole-word match inside a longer phrase ("Mombasa Port, Kenya"), then a
 * one-letter typo on a longer name ("shangai" → Shanghai).
 */
export function findWorldPort(text: string | null | undefined): WorldPort | null {
  if (!text) return null
  const wanted = normalize(text)
  if (wanted.length < 3) return null
  const exact = INDEX.find((e) => e.key === wanted)
  if (exact) return exact.port
  const padded = ` ${wanted} `
  const contained = INDEX.find((e) => e.key.length >= 4 && padded.includes(` ${e.key} `))
  if (contained) return contained.port
  // Typos: only on names long enough that one wrong letter can't turn one port into another.
  return wanted.length >= 6 ? (INDEX.find((e) => e.key.length >= 6 && editDistance(e.key, wanted, 1) <= 1)?.port ?? null) : null
}
