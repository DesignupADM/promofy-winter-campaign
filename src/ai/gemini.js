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
export async function streamGemini({ prompt, history = [], signal, onChunk }) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, history }),
    signal,
  })
  if (!res.ok) throw Object.assign(new Error('Chat unavailable'), { status: res.status })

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
  if (s === 429) return 'AI Lab is busy. Please try again in a minute.'
  if (err?.code === 'EMPTY') return 'No answer came back. Try rephrasing your question.'
  return 'AI Lab could not connect. Please try again shortly.'
}
