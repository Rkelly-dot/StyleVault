export const AESTHETICS = [
  'Archive',
  'Minimalist',
  'Opium',
  'Avant-Garde',
  'Streetwear',
  'Luxury',
  'Techwear',
  'Casual',
]

export const AESTHETIC_STYLES = {
  Archive: 'bg-amber-950 text-amber-300',
  Minimalist: 'bg-stone-800 text-stone-300',
  Opium: 'bg-red-950 text-red-300',
  'Avant-Garde': 'bg-purple-950 text-purple-300',
  Streetwear: 'bg-zinc-800 text-zinc-300',
  Luxury: 'bg-yellow-950 text-yellow-300',
  Techwear: 'bg-cyan-950 text-cyan-300',
  Casual: 'bg-neutral-800 text-neutral-300',
}

export const VISIBILITY_LABELS = {
  vault: 'Vault',
  shared: 'Shared',
  gallery: 'Gallery',
}

/**
 * Turns a curator's archive into a percentage breakdown, e.g.
 * [{ tag: 'Archive', count: 21, pct: 42 }, { tag: 'Minimalist', ... }]
 */
export function computeDna(items = []) {
  const counts = new Map()
  for (const item of items) {
    if (!item?.mood) continue
    counts.set(item.mood, (counts.get(item.mood) || 0) + 1)
  }

  const total = [...counts.values()].reduce((sum, n) => sum + n, 0)
  if (!total) return []

  return [...counts.entries()]
    .map(([tag, count]) => ({
      tag,
      count,
      pct: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.pct - a.pct || b.count - a.count)
}

/**
 * Shareable overlap between two aesthetic DNAs, 0–100.
 * 100 means the two archives have an identical mood distribution.
 */
export function tasteMatch(dnaA, dnaB) {
  if (!dnaA.length || !dnaB.length) return null

  const a = Object.fromEntries(dnaA.map((entry) => [entry.tag, entry.pct / 100]))
  const b = Object.fromEntries(dnaB.map((entry) => [entry.tag, entry.pct / 100]))
  const tags = new Set([...Object.keys(a), ...Object.keys(b)])

  let distance = 0
  for (const tag of tags) {
    distance += Math.abs((a[tag] || 0) - (b[tag] || 0))
  }

  return Math.round((1 - distance / 2) * 100)
}

const KEYWORD_HINTS = {
  Archive: ['archive', 'vintage', '90s', '2000s', 'margiela', 'helmut', 'raf', 'prada', 'y2k'],
  Opium: ['opium', 'leather', 'boots', 'black', 'dark', 'chrome', 'studs'],
  Minimalist: ['minimal', 'clean', 'tailored', 'neutral', 'white', 'beige'],
  'Avant-Garde': ['avant', 'deconstructed', 'drape', 'asymmetric', 'runway'],
  Streetwear: ['street', 'sneaker', 'hoodie', 'denim', 'skate'],
  Luxury: ['luxury', 'silk', 'cashmere', 'couture', 'gold'],
  Techwear: ['techwear', 'gore-tex', 'utility', 'cargo', 'nylon'],
  Casual: ['casual', 'everyday', 'jeans', 'tee'],
}

/**
 * Caption-only fallback for when the tag-aesthetic Edge Function can't be
 * reached. The real aesthetic decision is made there, not here.
 * Returns null when the caption gives us nothing to work with.
 */
export function suggestAesthetic(text = '') {
  const lower = text.toLowerCase()
  let best = null
  let bestScore = 0

  for (const [tag, words] of Object.entries(KEYWORD_HINTS)) {
    const score = words.reduce((total, word) => (lower.includes(word) ? total + 1 : total), 0)
    if (score > bestScore) {
      best = tag
      bestScore = score
    }
  }

  return best
}

export function provenanceLine(item) {
  const source = item?.source_handle
  const via = item?.via_handle
  if (!source) return null
  return via && via !== source ? `from @${source}, via @${via}` : `from @${source}`
}
