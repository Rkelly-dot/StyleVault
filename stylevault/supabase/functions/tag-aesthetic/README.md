# tag-aesthetic

Edge Function that makes the aesthetic decision for a piece. It loads the piece
with the caller's JWT, asks a vision model to pick one label from the
`AESTHETICS` list in `src/lib/aesthetics.js`, and writes the answer to
`items.mood`.

The write uses the caller's token, never the service role key, so the existing
policies on `items` are what actually allow it — the function also refuses to
tag a piece the caller does not own.

## Deploy

```bash
supabase functions deploy tag-aesthetic
```

## Secrets

Only `AI_API_KEY` is required. The other two default to OpenAI's endpoint and
`gpt-4o-mini`.

```bash
supabase secrets set AI_API_KEY=sk-...
# optional
supabase secrets set AI_BASE_URL=https://api.openai.com/v1
supabase secrets set AI_VISION_MODEL=gpt-4o-mini
```

Any OpenAI-compatible `/chat/completions` endpoint that accepts `image_url`
content works, e.g. Gemini's shim
(`https://generativelanguage.googleapis.com/v1beta/openai` with
`gemini-2.0-flash`).

## Request

```bash
curl -X POST "$SUPABASE_URL/functions/v1/tag-aesthetic" \
  -H "Authorization: Bearer $USER_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"itemId":"<uuid of a piece you own>"}'
```

```json
{ "mood": "Opium", "confidence": 0.82 }
```

`items.mood` is already written by the time that comes back, so the client only
has to merge it into its local list.
