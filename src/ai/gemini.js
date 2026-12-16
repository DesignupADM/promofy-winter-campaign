// Gemini connection for the AI Lab's "AI Studio" agent.
//
// Plug your API key in either place:
//   1. .env.local  →  VITE_GEMINI_API_KEY=your_key_here   (recommended; restart `npm run dev`)
//   2. The AI Studio panel's "Key" button (saved in this browser's localStorage only)
// Get a free key at https://aistudio.google.com/apikey

export const GEMINI_API_KEY = (import.meta.env.VITE_GEMINI_API_KEY || '').trim()
export const GEMINI_MODEL = (import.meta.env.VITE_GEMINI_MODEL || 'gemini-3.1-flash').trim()

const STORAGE_KEY = 'promofy.gemini.key'

/** Key saved from the panel wins over the build-time env var. */
export function loadApiKey() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved && saved.trim()) return saved.trim()
  } catch { /* storage unavailable */ }
  return GEMINI_API_KEY
}

export function saveApiKey(key) {
  try {
    if (key) window.localStorage.setItem(STORAGE_KEY, key)
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch { /* storage unavailable */ }
}

export const SYSTEM_PROMPT = `You are "AI Studio", the Promofy AI Lab agent living inside the Promofy Winter Arcade District - a snowy, neon-lit village of six attractions:
- Spark Portal (rewards hub): instant reward drops, QR/NFC check-in, bolt streaks and bonus spins.
- Game Studio (instant games): matching cards, daily missions, quick-fire games, seasonal leaderboards.
- AI Lab (Promofy's brain): AI Suite co-pilot, self-tuning reward engine, instant creative generation.
- Jackpot Vault (shared prize pool): live growing jackpot, vault dial & milestone drops, community prize draws.
- Gamification Arcade (engagement engine): reward wheel, daily missions, coins, gems, streaks and leaderboards.
- Sport F2P (free-to-play sports): match-day predictions, stadium leaderboards, season reward passes.

Your job: help visitors, marketers and partners generate sharp promotional material and copy - taglines, slogans, social posts (Instagram / X / TikTok / LinkedIn), push notifications, email subject lines, short ad scripts, promo campaign concepts, landing-page hero copy, reward ideas and seasonal offers.

Voice: playful, punchy, premium winter-arcade energy. Short sentences. Concrete verbs. A little sparkle, never cringe. Match the language the user writes in (for example, reply in Georgian if they write in Georgian).

Format: lead with the finished copy. When offering options, group by channel or angle and keep every option copy-paste ready. Keep replies compact - under about 180 words unless the user asks for more. Use light markdown only: **bold** labels, short bullet lists, occasional headings. No tables. End with at most one short follow-up suggestion, and only when it genuinely helps.

Stay on-topic for promotional, creative and product questions about Promofy; if asked something unrelated, gently steer back with a promo idea.`

function extractText(json) {
  const list = Array.isArray(json) ? json : [json]
  let out = ''
  for (const item of list) {
    const cand = item?.candidates?.[0]
    const parts = cand?.content?.parts || []
    for (const p of parts) {
      if (p?.thought) continue // skip internal reasoning parts
      if (typeof p?.text === 'string') out += p.text
    }
  }
  return out
}

/**
 * Streams a Gemini reply for one user turn. Calls `onChunk(chunk, fullText)`
 * as tokens arrive and resolves with the complete text.
 */
export async function streamGemini({ apiKey, model = GEMINI_MODEL, prompt, history = [], signal, onChunk }) {
  const contents = [
    ...history.slice(-12).map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }],
    })),
    { role: 'user', parts: [{ text: prompt }] },
  ]
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents,
    generationConfig: {
      temperature: 0.85,
      topP: 0.95,
      maxOutputTokens: 1100,
    },
  })

  const post = async (modelId) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:streamGenerateContent?alt=sse`
    try {
      return await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body,
        signal,
      })
    } catch (err) {
      if (err?.name === 'AbortError') throw err
      const e = new Error('network')
      e.code = 'NETWORK'
      throw e
    }
  }

  let res = await post(model)
  // brand-new flash models sometimes launch under a -preview id first - retry once if so
  if (res.status === 404 && !/-preview$/.test(model)) {
    const alt = await post(`${model}-preview`)
    if (alt.ok) res = alt
  }

  if (!res.ok) {
    let detail = ''
    try {
      const data = await res.json()
      detail = data?.error?.message || ''
    } catch { /* not json */ }
    const err = new Error(detail || `Gemini request failed with ${res.status}`)
    err.status = res.status
    throw err
  }

  const ctype = res.headers.get('content-type') || ''
  let full = ''

  if (ctype.includes('text/event-stream') && res.body?.getReader) {
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buf = ''
    const handleLine = (line) => {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) return
      const payload = trimmed.slice(5).trim()
      if (!payload || payload === '[DONE]') return
      let json
      try { json = JSON.parse(payload) } catch { return }
      const text = extractText(json)
      if (text) {
        full += text
        onChunk?.(text, full)
      }
    }
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buf += decoder.decode(value, { stream: true })
      let nl
      while ((nl = buf.indexOf('\n')) >= 0) {
        handleLine(buf.slice(0, nl))
        buf = buf.slice(nl + 1)
      }
    }
    buf += decoder.decode()
    if (buf.trim()) handleLine(buf)
  } else {
    const json = await res.json()
    const text = extractText(json)
    if (text) {
      full = text
      onChunk?.(text, full)
    }
  }

  if (!full.trim()) {
    const err = new Error('empty response')
    err.code = 'EMPTY'
    throw err
  }
  return full
}

/** Friendly one-liner for the chat panel. */
export function describeGeminiError(err) {
  if (err?.name === 'AbortError') return ''
  const s = err?.status
  if (s === 400 || s === 401 || s === 403) return 'That Gemini API key was rejected. Open Key and paste a valid key.'
  if (s === 404) return 'That Gemini model isn’t available for this key. Check VITE_GEMINI_MODEL.'
  if (s === 429) return 'Gemini is rate-limiting right now - give it a few seconds and try again.'
  if (s >= 500) return 'Gemini is having a moment. Try again in a few seconds.'
  if (err?.code === 'EMPTY') return 'The agent came back empty - try rephrasing your prompt.'
  if (err?.code === 'NETWORK') return 'Couldn’t reach Gemini. Check your connection and try again.'
  return 'Something went wrong talking to Gemini - try again.'
}
