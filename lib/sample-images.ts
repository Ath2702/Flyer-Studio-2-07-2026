const PALETTE = [
  ["#fef2f2", "#dc2626", "#16a34a"],
  ["#fff7ed", "#ea580c", "#facc15"],
  ["#ecfeff", "#0891b2", "#0f172a"],
  ["#f0fdf4", "#16a34a", "#f97316"],
  ["#eef2ff", "#4f46e5", "#ef4444"],
] as const

/**
 * Generate a stable local product image for demo/sample products.
 * The image is a data URL, so it cannot fail because of an external API outage.
 */
export function getProductImageUrl(name: string, opts?: { width?: number; height?: number }): string {
  const width = opts?.width ?? 400
  const height = opts?.height ?? 400
  const seed = stableSeed(name)
  const [bg, primary, accent] = PALETTE[seed % PALETTE.length]
  const svg = svgShell(width, height, bg, productArtwork(name, primary, accent, seed))

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function getHeroImageUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
    <defs>
      <linearGradient id="table" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#111827"/>
        <stop offset="1" stop-color="#7f1d1d"/>
      </linearGradient>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="26" stdDeviation="22" flood-color="#000000" flood-opacity=".35"/>
      </filter>
    </defs>
    <rect width="1600" height="1000" fill="url(#table)"/>
    <circle cx="260" cy="210" r="180" fill="#ed1648" opacity=".35"/>
    <circle cx="1320" cy="760" r="260" fill="#facc15" opacity=".18"/>
    <g filter="url(#shadow)" transform="translate(760 150) rotate(5)">
      <rect width="460" height="620" rx="34" fill="#ffffff"/>
      <rect x="0" y="0" width="460" height="170" rx="34" fill="#ed1648"/>
      <text x="38" y="96" font-family="Arial, Helvetica, sans-serif" font-size="52" font-weight="900" fill="#ffffff">WEEKEND</text>
      <text x="38" y="145" font-family="Arial, Helvetica, sans-serif" font-size="44" font-weight="900" fill="#ffffff">BIG DEALS</text>
      <g transform="translate(42 220)">${miniProduct("#dc2626", "#16a34a")}</g>
      <g transform="translate(242 220)">${miniPackage("#f59e0b", "MILK")}</g>
      <g transform="translate(42 420)">${miniPackage("#2563eb", "RICE")}</g>
      <g transform="translate(242 420)">${miniProduct("#facc15", "#22c55e")}</g>
    </g>
    <g filter="url(#shadow)" transform="translate(270 265) rotate(-7)">
      <rect width="360" height="480" rx="30" fill="#ffffff"/>
      <rect width="360" height="134" rx="30" fill="#facc15"/>
      <text x="34" y="84" font-family="Arial, Helvetica, sans-serif" font-size="38" font-weight="900" fill="#111827">FRESH TODAY</text>
      <g transform="translate(88 185)">${miniProduct("#ef4444", "#16a34a")}</g>
      <g transform="translate(88 315)">${miniProduct("#f97316", "#65a30d")}</g>
    </g>
  </svg>`

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function svgShell(width: number, height: number, bg: string, artwork: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 400 400">
    <defs>
      <filter id="softShadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="16" stdDeviation="14" flood-color="#0f172a" flood-opacity=".18"/>
      </filter>
      <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity=".95"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity=".3"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" rx="46" fill="${bg}"/>
    <circle cx="328" cy="82" r="54" fill="#ffffff" opacity=".5"/>
    <circle cx="76" cy="326" r="74" fill="#ffffff" opacity=".42"/>
    <ellipse cx="200" cy="328" rx="120" ry="22" fill="#0f172a" opacity=".12"/>
    ${artwork}
  </svg>`
}

function productArtwork(name: string, primary: string, accent: string, seed: number) {
  const lower = name.toLowerCase()

  if (lower.includes("tomato") || lower.includes("apple")) return fruit(primary, accent, seed)
  if (lower.includes("onion")) return onion()
  if (lower.includes("potato")) return potatoes()
  if (lower.includes("banana")) return bananas()
  if (lower.includes("watermelon")) return watermelon()
  if (lower.includes("egg")) return eggs()
  if (lower.includes("salmon") || lower.includes("fish")) return salmon()
  if (lower.includes("oil")) return bottle("#facc15", "OIL")
  if (lower.includes("cola")) return bottle("#dc2626", "COLA")
  if (lower.includes("milk")) return carton("#2563eb", "MILK")
  if (lower.includes("butter")) return pack("#facc15", "BUTTER")
  if (lower.includes("paneer")) return pack("#f8fafc", "PANEER", "#0f172a")
  if (lower.includes("rice")) return sack("#f8fafc", "RICE")
  if (lower.includes("atta")) return sack("#fed7aa", "ATTA")
  if (lower.includes("noodle") || lower.includes("maggi")) return pack("#facc15", "NOODLES")
  if (lower.includes("lay") || lower.includes("chip")) return pouch("#facc15", "CHIPS")
  if (lower.includes("surf")) return pack("#38bdf8", "DETERGENT")
  if (lower.includes("harpic")) return bottle("#2563eb", "CLEAN")
  if (lower.includes("colgate")) return tube("#ef4444", "PASTE")

  return pack(primary, shortLabel(name), "#ffffff")
}

function fruit(primary: string, accent: string, seed: number) {
  const offset = seed % 18
  return `<g filter="url(#softShadow)">
    <circle cx="${186 - offset / 2}" cy="205" r="82" fill="${primary}"/>
    <circle cx="${232 + offset / 3}" cy="218" r="72" fill="${primary}" opacity=".92"/>
    <path d="M192 126c18 10 36 10 57-7-4 30-24 45-60 46-19-19-15-36 3-39z" fill="${accent}"/>
    <circle cx="166" cy="175" r="18" fill="url(#shine)" opacity=".72"/>
  </g>`
}

function onion() {
  return `<g filter="url(#softShadow)">
    <path d="M203 112c-72 58-92 112-68 171 24 58 121 59 152 5 35-60 9-127-84-176z" fill="#c084fc"/>
    <path d="M204 123c-26 68-28 142-6 216" fill="none" stroke="#7e22ce" stroke-width="10" opacity=".55"/>
    <path d="M152 152c38 20 82 20 125 2" fill="none" stroke="#f5d0fe" stroke-width="11" opacity=".7"/>
  </g>`
}

function potatoes() {
  return `<g filter="url(#softShadow)" fill="#b7793d">
    <ellipse cx="158" cy="222" rx="70" ry="52" transform="rotate(-18 158 222)"/>
    <ellipse cx="232" cy="206" rx="76" ry="55" transform="rotate(14 232 206)"/>
    <ellipse cx="211" cy="264" rx="66" ry="48" transform="rotate(-6 211 264)"/>
    <g fill="#7c4a22" opacity=".42"><circle cx="142" cy="214" r="6"/><circle cx="243" cy="190" r="5"/><circle cx="218" cy="270" r="5"/></g>
  </g>`
}

function bananas() {
  return `<g filter="url(#softShadow)" fill="none" stroke="#facc15" stroke-linecap="round">
    <path d="M112 172c56 86 138 112 218 62" stroke-width="36"/>
    <path d="M98 213c76 68 153 79 224 14" stroke-width="32"/>
    <path d="M128 250c78 43 148 35 203-32" stroke-width="28"/>
    <path d="M104 164l18 18M323 227l18-14" stroke="#854d0e" stroke-width="10"/>
  </g>`
}

function watermelon() {
  return `<g filter="url(#softShadow)">
    <ellipse cx="200" cy="220" rx="122" ry="88" fill="#166534"/>
    <path d="M93 220c48-38 102-58 160-57 30 1 56 9 78 23-27 65-90 108-163 100-31-4-55-17-75-66z" fill="#22c55e"/>
    <path d="M116 218c44 38 110 52 193 2" fill="none" stroke="#bbf7d0" stroke-width="14" opacity=".7"/>
  </g>`
}

function eggs() {
  return `<g filter="url(#softShadow)">
    <rect x="88" y="188" width="224" height="108" rx="24" fill="#d6b889"/>
    <g fill="#fff7ed">
      <ellipse cx="128" cy="184" rx="28" ry="42"/>
      <ellipse cx="174" cy="176" rx="29" ry="43"/>
      <ellipse cx="220" cy="180" rx="29" ry="43"/>
      <ellipse cx="266" cy="186" rx="28" ry="42"/>
    </g>
  </g>`
}

function salmon() {
  return `<g filter="url(#softShadow)">
    <path d="M91 217c74-73 175-78 249-9-75 68-177 74-249 9z" fill="#fb7185"/>
    <path d="M121 216c52-40 123-44 186-5" fill="none" stroke="#fecdd3" stroke-width="18"/>
    <circle cx="291" cy="210" r="7" fill="#111827"/>
  </g>`
}

function bottle(color: string, label: string) {
  return `<g filter="url(#softShadow)">
    <rect x="164" y="82" width="72" height="54" rx="14" fill="#e5e7eb"/>
    <rect x="142" y="122" width="116" height="214" rx="38" fill="${color}"/>
    <rect x="160" y="182" width="80" height="86" rx="18" fill="#ffffff" opacity=".9"/>
    <text x="200" y="233" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="900" fill="#111827">${escapeXml(label)}</text>
    <path d="M164 144c20-18 45-20 72-5" fill="none" stroke="#ffffff" stroke-width="12" opacity=".45"/>
  </g>`
}

function carton(color: string, label: string) {
  return `<g filter="url(#softShadow)">
    <path d="M128 126l70-42 74 42v218H128V126z" fill="${color}"/>
    <path d="M198 84v93l74-51z" fill="#ffffff" opacity=".35"/>
    <rect x="148" y="184" width="104" height="92" rx="18" fill="#ffffff" opacity=".92"/>
    <text x="200" y="236" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="25" font-weight="900" fill="#111827">${escapeXml(label)}</text>
  </g>`
}

function pack(color: string, label: string, text = "#111827") {
  return `<g filter="url(#softShadow)">
    <rect x="105" y="118" width="190" height="210" rx="30" fill="${color}"/>
    <rect x="130" y="172" width="140" height="88" rx="20" fill="#ffffff" opacity=".88"/>
    <text x="200" y="225" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="23" font-weight="900" fill="${text}">${escapeXml(label)}</text>
    <path d="M125 142c46 28 100 27 150 0" fill="none" stroke="#ffffff" stroke-width="13" opacity=".42"/>
  </g>`
}

function sack(color: string, label: string) {
  return `<g filter="url(#softShadow)">
    <path d="M133 100h134l28 236H105l28-236z" fill="${color}"/>
    <path d="M133 100c31 23 88 23 134 0" fill="none" stroke="#b45309" stroke-width="12" opacity=".35"/>
    <rect x="136" y="178" width="128" height="90" rx="18" fill="#ffffff" opacity=".88"/>
    <text x="200" y="232" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="900" fill="#111827">${escapeXml(label)}</text>
  </g>`
}

function pouch(color: string, label: string) {
  return `<g filter="url(#softShadow)">
    <path d="M112 102c48 18 112 18 176 0l-20 244H132L112 102z" fill="${color}"/>
    <path d="M130 151c44 22 94 22 144 0" fill="none" stroke="#ffffff" stroke-width="11" opacity=".52"/>
    <rect x="140" y="190" width="120" height="78" rx="20" fill="#ffffff" opacity=".9"/>
    <text x="200" y="238" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="900" fill="#111827">${escapeXml(label)}</text>
  </g>`
}

function tube(color: string, label: string) {
  return `<g filter="url(#softShadow)">
    <rect x="78" y="188" width="244" height="92" rx="28" fill="${color}" transform="rotate(-8 200 234)"/>
    <rect x="284" y="190" width="44" height="88" rx="14" fill="#e5e7eb" transform="rotate(-8 306 234)"/>
    <text x="190" y="242" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="25" font-weight="900" fill="#ffffff" transform="rotate(-8 190 242)">${escapeXml(label)}</text>
  </g>`
}

function miniProduct(primary: string, accent: string) {
  return `<g><circle cx="62" cy="62" r="50" fill="${primary}"/><path d="M58 18c18 10 30 9 44-4-2 24-18 35-46 34-13-15-12-28 2-30z" fill="${accent}"/></g>`
}

function miniPackage(color: string, label: string) {
  return `<g><rect width="122" height="122" rx="20" fill="${color}"/><rect x="18" y="42" width="86" height="42" rx="12" fill="#ffffff" opacity=".9"/><text x="61" y="69" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="900" fill="#111827">${escapeXml(label)}</text></g>`
}

function shortLabel(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .join(" ")
    .toUpperCase()
}

function stableSeed(input: string): number {
  let hash = 0

  for (let index = 0; index < input.length; index++) {
    hash = (hash << 5) - hash + input.charCodeAt(index)
    hash |= 0
  }

  return Math.abs(hash) % 1_000_000
}

function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&apos;")
}
