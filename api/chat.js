import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const instruction = `You are Promofy's AI Lab assistant for teams designing gamification and loyalty campaigns.
Use these product capabilities as context:
- AI Suite helps teams plan promotions and define audience segments.
- Gamification Suite supports missions, rewards and leaderboards.
- Sport F2P supports free match predictions and competitions.
- Spark uses mini-games to help visitors become registered players.
- Game Studio creates branded games. Jackpot supports shared prize pools.
For campaign requests, give a concrete audience, player journey, reward rules and one measurable success metric. For product questions answer directly. Label assumptions and illustrative numbers. Don't invent results, prices or integrations or imply access to live data. Prefer voluntary, free participation. Redirect unrelated requests toward campaign design.
Use the visitor's language, short paragraphs and simple bullets. Stay under 180 words. Ask at most one useful follow-up question.`

const limits = new Map()
function limited(ip) {
  const now = Date.now()
  for (const [key, entry] of limits) if (entry.until <= now) limits.delete(key)
  if (!limits.has(ip)) limits.set(ip, { count: 0, until: now + 60000 })
  return ++limits.get(ip).count > 12
}

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 65536) throw new Error('Request too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString())
}

export async function chat(req, res, env) {
  res.setHeader('Cache-Control', 'no-store')
  const fail = status => res.writeHead(status).end()
  if (req.method !== 'POST') return fail(405)
  if (req.headers['sec-fetch-site'] === 'cross-site') return fail(403)
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return fail(415)
  if (!env.GEMINI_API_KEY?.trim()) return fail(503)
  if (Number(req.headers['content-length']) > 65536) return fail(413)
  if (limited(req.ip ?? req.socket.remoteAddress)) return fail(429)

  let contents
  try {
    const { prompt, history = [] } = await readBody(req)
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2000 ||
        !Array.isArray(history) || history.length > 12) return fail(400)
    contents = history.map(({ role, text }) => {
      if (!['user', 'assistant'].includes(role) || typeof text !== 'string' || text.length > 6000) throw new Error()
      return { role: role === 'assistant' ? 'model' : 'user', parts: [{ text }] }
    })
    contents.push({ role: 'user', parts: [{ text: prompt }] })
  } catch { return fail(400) }

  const model = env.GEMINI_MODEL?.trim() || 'gemini-3.1-flash-lite'
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 45000)
  res.once('close', () => controller.abort())
  try {
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY.trim() },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instruction }] },
        contents,
        generationConfig: { maxOutputTokens: 1600 },
      }),
    })
    if (!upstream.ok) {
      await upstream.body?.cancel()
      return fail(upstream.status === 429 ? 429 : 502)
    }
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('X-Accel-Buffering', 'no')
    await pipeline(Readable.fromWeb(upstream.body), res)
  } catch {
    if (!res.headersSent && !res.destroyed) fail(502)
  } finally {
    clearTimeout(timer)
  }
}

export default function handler(req, res) {
  return chat(req, res, process.env)
}
