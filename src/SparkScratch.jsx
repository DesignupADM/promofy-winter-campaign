import { useLayoutEffect, useRef, useState } from 'react'
import { GameCard, MeetingLink } from './GameCard'
import './scratch.css'

const symbols = [
  { name: 'Cherries', coins: 50, art: <>
    <path d="M17 37Q33 28 36 7Q48 17 45 39" stroke="#429343" strokeWidth="5" fill="none" />
    <path d="M36 8Q18 0 11 19Q30 24 36 8" fill="#87e43d" stroke="#37803a" strokeWidth="2" />
    {[17, 45].map(x => <g key={x}>
      <circle cx={x} cy="43" r="14" fill="#b41146" />
      <circle cx={x} cy="40" r="12" fill="#ff3158" />
      <circle cx={x - 4} cy="36" r="3" fill="#ffced5" />
    </g>)}
  </> },
  { name: 'Stars', coins: 75, art: <>
    <path d="M32 2 41 21 62 25 47 40 51 60 32 50 13 60 17 40 2 25 23 21Z" fill="#ffad20" stroke="#cf611c" strokeWidth="2" />
    <path d="M32 6 32 34 6 26 24 23ZM32 34 58 26 40 23ZM32 34 16 56 32 47Z" fill="#fff49c" />
  </> },
  { name: 'Bells', coins: 100, art: <>
    <circle cx="32" cy="52" r="9" fill="#d46816" />
    <circle cx="32" cy="10" r="6" fill="none" stroke="#dc7d15" strokeWidth="5" />
    <path d="M6 50Q14 43 14 29C14 4 50 4 50 29Q50 42 58 50Z" fill="#ffbd18" stroke="#c56c12" strokeWidth="3" />
    <path d="M21 34Q21 20 29 18" stroke="#fff9af" strokeWidth="5" strokeLinecap="round" fill="none" />
    <rect x="4" y="46" width="56" height="8" rx="4" fill="#ffda50" stroke="#df8214" strokeWidth="2" />
  </> },
  { name: 'Diamonds', coins: 250, art: <>
    <path d="M3 24 15 9H49L61 24 32 57Z" fill="#50dfff" stroke="#2365ca" strokeWidth="3" />
    <path d="M4 24H60L32 56Z" fill="#2977ed" />
    <path d="M19 24 32 10 45 24 32 56Z" fill="#9afaff" />
    <path d="M5 24H59M19 24 15 10M45 24 49 10" stroke="white" strokeWidth="2" />
  </> },
  { name: 'Sevens', coins: 500, art: <>
    <path d="M10 6H55V19Q36 38 36 58H15Q19 35 37 22H23V28H8Z" fill="#f32251" stroke="#941442" strokeWidth="3" strokeLinejoin="round" />
    <path d="M15 19V12H48" stroke="#ffb5ce" strokeWidth="4" fill="none" />
  </> },
]

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

function deal() {
  // One guaranteed triple. Each other symbol appears at most twice.
  const [winner, a, b, c, d] = shuffle([...symbols])
  return shuffle([winner, winner, winner, a, a, b, b, c, d])
}

const cell = 180
const size = cell * 3

function paintFoil(ctx) {
  const foil = ctx.createLinearGradient(0, 0, cell, cell)
  const colors = ['#68cfc8', '#e3feff', '#b1aff6', '#faf3ff', '#72dacd']
  colors.forEach((color, i) => foil.addColorStop(i / (colors.length - 1), color))
  ctx.fillStyle = foil
  ctx.fillRect(0, 0, cell, cell)
  ctx.strokeStyle = '#51349788'
  ctx.lineWidth = 3
  ctx.setLineDash([6, 6])
  ctx.beginPath()
  ctx.roundRect(15, 15, 150, 150, 20)
  ctx.stroke()
  ctx.fillStyle = '#422476'
  ctx.fill(new Path2D('M88 37H127L98 77H127L65 146L79 95H53Z'))
}

function ScratchTicket({ deck, stopTour, onReveal, revealed, winner }) {
  const board = useRef(null)
  const stroke = useRef(null)
  const covers = useRef([])
  const masks = useRef([])

  useLayoutEffect(() => {
    stroke.current = null
    masks.current = deck.map((_, i) => {
      const ctx = covers.current[i].getContext('2d')
      ctx.save()
      ctx.globalCompositeOperation = 'source-over'
      paintFoil(ctx)
      ctx.restore()
      ctx.globalCompositeOperation = 'destination-out'
      // Measure coverage on a tiny copy so retracing a line never counts twice.
      const copy = document.createElement('canvas')
      copy.width = copy.height = 18
      const mask = copy.getContext('2d', { willReadFrequently: true })
      mask.scale(0.1, 0.1)
      return mask
    })
  }, [deck])

  function scratch(event) {
    if (!event.isPrimary || winner) return
    const rect = board.current.getBoundingClientRect()
    const x = (event.clientX - rect.left) * size / rect.width
    const y = (event.clientY - rect.top) * size / rect.height
    if (event.type === 'pointerdown') {
      if (event.button !== 0) return
      stopTour()
      event.target.setPointerCapture(event.pointerId)
      stroke.current = { x, y, startX: x, startY: y, moved: false }
    }
    const last = stroke.current
    if (!last) return
    if (Math.hypot(x - last.startX, y - last.startY) > 10) last.moved = true
    if (event.type === 'pointerup') {
      stroke.current = null
      if (!last.moved) {
        const tile = event.target.closest('button')
        if (tile) onReveal([Number(tile.dataset.tile)])
        return
      }
    }

    const cleared = []
    masks.current.forEach((mask, i) => {
      if (revealed.includes(i)) return
      const left = i % 3 * cell
      const top = Math.floor(i / 3) * cell
      const radius = 44
      if (Math.max(last.x, x) < left - radius || Math.min(last.x, x) > left + cell + radius ||
          Math.max(last.y, y) < top - radius || Math.min(last.y, y) > top + cell + radius) return
      for (const ctx of [covers.current[i].getContext('2d'), mask]) {
        ctx.lineWidth = radius * 2
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(last.x - left, last.y - top)
        ctx.lineTo(x - left, y - top)
        ctx.stroke()
      }
      const pixels = mask.getImageData(0, 0, 18, 18).data
      let coverage = 0
      for (let j = 3; j < pixels.length; j += 4) coverage += pixels[j]
      if (coverage >= 18 * 18 * 255 * 0.36) cleared.push(i)
    })
    last.x = x
    last.y = y
    if (cleared.length) onReveal(cleared)
  }

  return (
    <div className="scratch-ticket" ref={board} onPointerDown={scratch} onPointerMove={scratch}
      onPointerUp={scratch} onLostPointerCapture={() => { stroke.current = null }}>
      {deck.map((symbol, i) => {
        const open = !!winner || revealed.includes(i)
        return (
          <button key={i} data-tile={i} className={winner === symbol ? 'winning' : ''} aria-disabled={open}
            aria-label={'Tile ' + (i + 1) + (open ? ', ' + symbol.name + ', ' + symbol.coins + ' coins' : ', scratch to reveal')}
            onClick={event => {
              // Pointer taps are handled on release. Keep native keyboard activation.
              if (open || event.detail !== 0) return
              stopTour()
              onReveal([i])
            }}>
            <svg viewBox="0 0 64 64" aria-hidden="true">{symbol.art}</svg>
            <strong>{symbol.coins}</strong>
            <canvas width={cell} height={cell} hidden={open} ref={node => { covers.current[i] = node }} />
          </button>
        )
      })}
    </div>
  )
}

export default function SparkScratch({ stopTour }) {
  const [deck, setDeck] = useState(deal)
  const [revealed, setRevealed] = useState([])
  const winner = symbols.find(symbol => revealed.filter(i => deck[i] === symbol).length === 3)

  function reveal(indices) {
    setRevealed(prev => [...new Set([...prev, ...indices])])
  }

  return (
    <GameCard title="Spark Portal" theme="spark-game" icon="/opt/icons/spark-portal.webp"
      label={winner ? 'View reward' : 'Scratch a card'} stopTour={stopTour} won={!!winner}>
      <h2>Scratch &amp; Win</h2>
      <p className="scratch-message" role="status">
        {winner ? 'Three ' + winner.name.toLowerCase() + '! You won ' + winner.coins + ' coins.' : 'Match 3 symbols anywhere to win.'}
      </p>
      <ScratchTicket deck={deck} revealed={revealed} winner={winner} onReveal={reveal} stopTour={stopTour} />
      <div className="scratch-actions">
        {winner ? (
          <>
            <MeetingLink>Book a meeting</MeetingLink>
            <button className="vault-replay" onClick={() => { setDeck(deal()); setRevealed([]) }}>Scratch another card</button>
          </>
        ) : (
          <>
            <small>Scratch or tap each tile</small>
            <button className="cta-btn card-cta" onClick={() => { stopTour(); reveal(deck.map((_, i) => i)) }}>Reveal all</button>
          </>
        )}
      </div>
      <p className="card-note">Free to play · Demo coins have no cash value</p>
    </GameCard>
  )
}
