// tags a piece with one aesthetic label and writes it to items.mood
// so the mood is decided server-side, not by the browser.
//
// the write runs with the caller's JWT, so the existing row policies on
// `items` still apply — this function never touches the service role key.

import { createClient } from 'npm:@supabase/supabase-js@2'

// Keep in sync with AESTHETICS in stylevault/src/lib/aesthetics.js — the client
// renders these labels and its offline fallback returns them.
const AESTHETICS = [
  'Archive',
  'Minimalist',
  'Opium',
  'Avant-Garde',
  'Streetwear',
  'Luxury',
  'Techwear',
  'Casual',
]

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}

// the model is asked for one of the labels, but never trusted to spell it right.
// the label the reply leads with wins — "Luxury streetwear" is Luxury while
// "streetwear with luxury details" is Streetwear — and only whole words count,
// so "Archival minimalism" is not Archive.
function matchLabel(raw: unknown) {
  const value = String(raw ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
  if (!value) return null

  const exact = AESTHETICS.find((tag) => tag.toLowerCase() === value)
  if (exact) return exact

  let best: string | null = null
  let bestAt = Number.POSITIVE_INFINITY

  for (const tag of AESTHETICS) {
    const phrase = tag.toLowerCase().replace(/-/g, '[- ]')
    const match = new RegExp(`(^|[^a-z])${phrase}([^a-z]|$)`).exec(value)
    if (!match) continue

    const at = match.index + match[1].length
    // earliest mention wins; a tie goes to the longer label
    if (at < bestAt || (at === bestAt && best !== null && tag.length > best.length)) {
      best = tag
      bestAt = at
    }
  }

  return best
}

// providers may return content as a string or as an array of parts
function textFromContent(content: unknown) {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && typeof part.text === 'string') return part.text
        return ''
      })
      .join('\n')
  }
  if (content == null) return ''
  return JSON.stringify(content)
}

// the reply may be bare JSON, fenced JSON, or JSON wrapped in prose — take the
// first object that actually carries a `mood` key
function readJson(text: string) {
  const candidates = [
    text,
    ...(text.match(/\{[\s\S]*?\}/g) ?? []),
    ...(text.match(/\{[\s\S]*\}/g) ?? []),
  ]

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && 'mood' in parsed) return parsed
    } catch {
      // not JSON, try the next candidate
    }
  }

  return null
}

async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return json({ error: 'Missing Authorization header' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseKey =
    Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')
  if (!supabaseUrl || !supabaseKey) {
    return json({ error: 'Function is missing SUPABASE_URL or an anon/publishable key' }, 500)
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: authHeader } },
  })

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) return json({ error: 'Not signed in' }, 401)

  let body: { itemId?: string; force?: boolean }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }

  const itemId = body?.itemId
  if (!itemId) return json({ error: 'itemId is required' }, 400)

  // read through RLS: the caller only sees pieces they are allowed to see
  const { data: item, error: itemError } = await supabase
    .from('items')
    .select('id, image, caption, mood, user_id')
    .eq('id', itemId)
    .maybeSingle()

  if (itemError) return json({ error: itemError.message }, 500)
  if (!item) return json({ error: 'Piece not found' }, 404)
  if (item.user_id !== user.id) return json({ error: 'You can only tag your own pieces' }, 403)

  // a tag the curator picked (or a previous run) is kept; re-tagging is opt-in
  // so a retry never turns into a second paid vision request
  if (item.mood && body.force !== true) {
    return json({ mood: item.mood, skipped: 'Piece is already tagged' })
  }

  if (!item.image) return json({ error: 'Piece has no image' }, 400)

  const apiKey = Deno.env.get('AI_API_KEY')
  if (!apiKey) return json({ error: 'AI_API_KEY secret is not set' }, 500)

  const baseUrl = (Deno.env.get('AI_BASE_URL') ?? 'https://api.openai.com/v1').replace(/\/+$/, '')
  const model = Deno.env.get('AI_VISION_MODEL') ?? 'gpt-4o-mini'

  const prompt = `You are tagging a piece in a fashion archive.
Choose exactly one aesthetic from this list: ${AESTHETICS.join(', ')}.
Judge the garment, silhouette, palette, styling and era. Do not guess from the brand alone.
${item.caption ? `The curator's caption: "${item.caption}"` : 'There is no caption, so rely on the image.'}
Reply with JSON only, no prose: {"mood": "<one label from the list>", "confidence": <number from 0 to 1>}`

  let aiRes: Response
  try {
    aiRes = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 60,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: item.image, detail: 'low' } },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    })
  } catch (err) {
    return json({ error: 'Could not reach the vision model', detail: String(err) }, 502)
  }

  if (!aiRes.ok) {
    const detail = await aiRes.text()
    return json(
      { error: 'Vision model request failed', status: aiRes.status, detail: detail.slice(0, 400) },
      502,
    )
  }

  const payload = await aiRes.json()
  const content = textFromContent(payload?.choices?.[0]?.message?.content)
  const parsed = readJson(content)
  const mood = matchLabel(parsed?.mood)

  if (!mood) {
    return json({ error: 'Model did not return a known aesthetic', raw: content.slice(0, 200) }, 422)
  }

  // written with the caller's token: the row policies on items decide the rest.
  // asking for the row back is what turns "no rows matched" into a real error —
  // an update blocked by RLS returns success with zero rows otherwise.
  const { data: written, error: writeError } = await supabase
    .from('items')
    .update({ mood })
    .eq('id', itemId)
    .select('id')
    .maybeSingle()

  if (writeError) {
    const denied = writeError.code === '42501'
    return json({ error: writeError.message, code: writeError.code }, denied ? 403 : 500)
  }

  if (!written) {
    return json(
      {
        error:
          'The tag was not saved. items needs an UPDATE policy for the owner, and the piece must still exist.',
      },
      403,
    )
  }

  return json({ mood, confidence: parsed?.confidence ?? null })
}

Deno.serve(async (req) => {
  try {
    return await handle(req)
  } catch (err) {
    console.error('tag-aesthetic failed:', err)
    return json({ error: 'Unexpected error while tagging' }, 500)
  }
})
