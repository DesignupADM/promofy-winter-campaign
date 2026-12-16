import { useCallback, useEffect, useRef, useState } from 'react'
import { streamGemini, describeGeminiError } from './ai/gemini'

const GREETING =
  "What would you like players to do next? Pick a starting point or tell me about your audience and goal."

const CHIPS = [
  ['Convert visitors', 'How could a Spark mini-game turn first-time visitors into registered players?'],
  ['Build a predictor', 'Design a free weekend prediction game with a leaderboard and clear tie-break rules.'],
  ['Plan a mission', 'Plan a seven-day mission for new members. What reward and retention metric would you use?'],
  ['Compare segments', 'How would you adapt the same winter challenge for new and returning players using AI Suite?'],
]

let seq = 0
const uid = () => `m${++seq}`

const SendIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />
  </svg>
)
const StopIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3" /></svg>
)
const NewChatIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M4 4v4.2h4.2" />
  </svg>
)
const MinusIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M5 12h14" />
  </svg>
)

/* ------------------------------------------------------------------ */
/* Tiny markdown renderer (bold, italic, code, lists, headings, ---)   */
/* ------------------------------------------------------------------ */

function renderInline(text, keyPrefix = 'i') {
  const out = []
  const re = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*|_[^_\n]+_)/g
  let last = 0
  let k = 0
  let m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('**')) out.push(<strong key={`${keyPrefix}b${k++}`}>{tok.slice(2, -2)}</strong>)
    else if (tok.startsWith('`')) out.push(<code key={`${keyPrefix}c${k++}`}>{tok.slice(1, -1)}</code>)
    else out.push(<em key={`${keyPrefix}e${k++}`}>{tok.slice(1, -1)}</em>)
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function RichText({ text }) {
  const blocks = []
  let list = null
  let code = null
  const flushList = () => { if (list) { blocks.push(list); list = null } }
  const flushCode = () => { if (code) { blocks.push({ type: 'code', text: code.join('\n') }); code = null } }
  for (const raw of String(text || '').split('\n')) {
    const line = raw.replace(/\r$/, '')
    if (line.trim().startsWith('```')) {
      if (code) flushCode()
      else { flushList(); code = [] }
      continue
    }
    if (code) { code.push(line); continue }
    const trimmed = line.trim()
    if (!trimmed) { flushList(); continue }
    if (/^([-*_])\1{2,}$/.test(trimmed)) { flushList(); blocks.push({ type: 'hr' }); continue }
    const h = trimmed.match(/^#{1,4}\s+(.*)$/)
    if (h) { flushList(); blocks.push({ type: 'h', text: h[1].replace(/\*\*/g, '') }); continue }
    const ul = trimmed.match(/^[-*•]\s+(.*)$/)
    if (ul) {
      if (!list || list.type !== 'ul') { flushList(); list = { type: 'ul', items: [] } }
      list.items.push(ul[1])
      continue
    }
    const ol = trimmed.match(/^\d+[.)]\s+(.*)$/)
    if (ol) {
      if (!list || list.type !== 'ol') { flushList(); list = { type: 'ol', items: [] } }
      list.items.push(ol[1])
      continue
    }
    flushList()
    blocks.push({ type: 'p', text: trimmed })
  }
  flushList()
  flushCode()
  return (
    <>
      {blocks.map((b, i) => {
        if (b.type === 'ul') return <ul key={i}>{b.items.map((it, j) => <li key={j}>{renderInline(it, `${i}-${j}`)}</li>)}</ul>
        if (b.type === 'ol') return <ol key={i}>{b.items.map((it, j) => <li key={j}>{renderInline(it, `${i}-${j}`)}</li>)}</ol>
        if (b.type === 'h') return <h4 key={i}>{renderInline(b.text, `${i}`)}</h4>
        if (b.type === 'code') return <pre key={i}><code>{b.text}</code></pre>
        if (b.type === 'hr') return <hr key={i} />
        return <p key={i}>{renderInline(b.text, `${i}`)}</p>
      })}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* AI Studio panel - the AI Lab agent (Gemini powered)                 */
/* ------------------------------------------------------------------ */

export default function AiStudio({ active, shared }) {
  const [open, setOpen] = useState(true)
  useEffect(() => {
    shared.chatMinimized = active && !open
  }, [active, open, shared])
  const [messages, setMessages] = useState(() => [{ id: 'hello', role: 'assistant', text: GREETING }])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copiedId, setCopiedId] = useState(null)

  const abortRef = useRef(null)
  const scrollRef = useRef(null)
  const inputRef = useRef(null)
  const wasActive = useRef(false)

  const focusInput = useCallback(() => {
    // avoid popping the soft keyboard on phones when the panel opens
    if (typeof window !== 'undefined' && window.innerWidth > 760) {
      inputRef.current?.focus({ preventScroll: true })
    }
  }, [])

  /* auto-expand every time the visitor arrives at the AI Lab */
  useEffect(() => {
    if (active && !wasActive.current) {
      wasActive.current = true
      setOpen(true)
      setError('')
    }
    if (!active) wasActive.current = false
  }, [active])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, error])

  useEffect(() => () => { abortRef.current?.abort() }, [])

  const stop = useCallback(() => { abortRef.current?.abort() }, [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    setMessages([{ id: 'hello', role: 'assistant', text: GREETING }])
    setError('')
    setInput('')
    setBusy(false)
  }, [])

  const send = useCallback(async (raw) => {
    const text = (raw ?? input).trim()
    if (!text || busy) return
    const history = messages
      .filter((m) => m.id !== 'hello' && m.text && !m.streaming)
      .slice(-12)
      .map((m) => ({ role: m.role, text: m.text }))
    const replyId = uid()
    setInput('')
    setError('')
    setBusy(true)
    setMessages((prev) => [...prev, { id: uid(), role: 'user', text }, { id: replyId, role: 'assistant', text: '', streaming: true }])
    if (inputRef.current) inputRef.current.style.height = 'auto'
    const ctrl = new AbortController()
    abortRef.current = ctrl
    try {
      await streamGemini({
        history,
        prompt: text,
        signal: ctrl.signal,
        onChunk: (_chunk, all) => {
          setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, text: all } : m)))
        },
      })
      setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, streaming: false } : m)))
    } catch (err) {
      if (err?.name === 'AbortError') {
        setMessages((prev) => prev.flatMap((m) => {
          if (m.id !== replyId) return [m]
          return m.text ? [{ ...m, streaming: false, stopped: true }] : []
        }))
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== replyId))
        setError(describeGeminiError(err))
      }
    } finally {
      abortRef.current = null
      setBusy(false)
      if (active) setTimeout(focusInput, 40)
    }
  }, [active, busy, focusInput, input, messages])

  const copy = useCallback(async (id, text) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch { /* clipboard unavailable - the text stays selectable */ }
    setCopiedId(id)
    setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800)
  }, [])

  if (!active) return null

  const hasChat = messages.length > 1

  return (
    <>
      {!open && (
        <button type="button" className="ai-fab" onClick={() => setOpen(true)}>
          <span className="ai-fab-orb" aria-hidden="true"><img src="/opt/icons/ai-orb.webp" alt="" width="28" height="28" /></span>
          <span>Ask AI Studio</span>
          <span className="ai-fab-spark" aria-hidden="true">✦</span>
        </button>
      )}

      {open && (
        <section className="ai-studio" aria-label="AI Studio - Promofy AI Lab agent">
          <header className="ai-head">
            <div className="ai-id">
              <span className="ai-orb" aria-hidden="true"><img src="/opt/icons/ai-orb.webp" alt="" width="38" height="38" /></span>
              <div className="ai-id-text">
                <p className="ai-eyebrow">
                  Promofy AI Lab
                  <span className={`ai-status ${busy ? 'is-on' : ''}`} aria-hidden="true" />
                </p>
                <h3>
                  AI Studio
                </h3>
              </div>
            </div>
            <div className="ai-head-actions">
              <button type="button" className="ai-icon-btn" onClick={reset} aria-label="New chat" title="New chat">
                <NewChatIcon />
              </button>
              <button type="button" className="ai-icon-btn" onClick={() => setOpen(false)} aria-label="Minimise AI Studio" title="Minimise">
                <MinusIcon />
              </button>
            </div>
          </header>

          <div className="ai-messages" ref={scrollRef} role="log" aria-live="polite">
            {messages.map((m) => (
              <div key={m.id} className={`ai-msg is-${m.role}`}>
                {m.role === 'assistant' && (
                  <span className="ai-msg-orb" aria-hidden="true"><img src="/opt/icons/ai-orb.webp" alt="" width="22" height="22" /></span>
                )}
                <div className="ai-msg-body">
                  <div className="ai-bubble">
                    {m.role === 'assistant' ? <RichText text={m.text} /> : m.text}
                    {m.streaming && !m.text && (
                      <span className="ai-typing" aria-label="Thinking"><i /><i /><i /></span>
                    )}
                    {m.streaming && m.text && <span className="ai-caret" aria-hidden="true" />}
                  </div>
                  {m.role === 'assistant' && !m.streaming && m.text && m.id !== 'hello' && (
                    <div className="ai-msg-actions">
                      <button type="button" className="ai-mini-btn" onClick={() => copy(m.id, m.text)}>
                        {copiedId === m.id ? 'Copied ✓' : 'Copy'}
                      </button>
                      {m.stopped && <span className="ai-stopped">stopped</span>}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {error && <div className="ai-error" role="alert">{error}</div>}
          </div>

          {!hasChat && (
            <div className="ai-chips" aria-label="Prompt suggestions">
              {CHIPS.map(([label, prompt]) => (
                <button key={label} title={prompt} type="button" className="ai-chip" onClick={() => send(prompt)} disabled={busy}>
                  {label}
                </button>
              ))}
            </div>
          )}

          <form className="ai-composer" onSubmit={(e) => { e.preventDefault(); send() }}>
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                const el = e.target
                el.style.height = 'auto'
                el.style.height = `${Math.min(el.scrollHeight, 116)}px`
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  send()
                }
              }}
              placeholder="Ask about missions, rewards or player journeys…"
              maxLength={2000}
            />
            {busy ? (
              <button type="button" className="ai-send is-stop" onClick={stop} aria-label="Stop generating" title="Stop">
                <StopIcon />
              </button>
            ) : (
              <button type="submit" className="ai-send" disabled={!input.trim()} aria-label="Send message" title="Send">
                <SendIcon />
              </button>
            )}
          </form>
          <p className="ai-foot">AI suggestions may need review. Avoid sharing player data.</p>
        </section>
      )}
    </>
  )
}
