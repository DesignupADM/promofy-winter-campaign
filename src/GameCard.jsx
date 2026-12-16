import { createContext, useContext, useRef, useState } from 'react'
import './jackpot.css'

export const StudioContext = createContext(null)

const booking = 'https://meetings-eu1.hubspot.com/contact-promofy/gamification-demo'

export function MeetingLink({ children }) {
  const studio = useContext(StudioContext)
  return (
    <a className="cta-btn card-cta meeting-link" href={booking} target="_blank" rel="noopener noreferrer">
      {studio ? 'Book a meeting' : children}
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 13 13 3M3 3h10v10" />
      </svg>
    </a>
  )
}

export function GameCard({ title, icon, label, theme = '', stopTour, won, children }) {
  const studio = useContext(StudioContext)
  const localPanel = useState(false)
  const [open, setOpen] = studio?.panel ?? localPanel
  const launcher = useRef(null)
  const close = useRef(null)

  return (
    <>
      <button className="vault-launch" aria-expanded={open} aria-controls="vault-game" ref={launcher}
        onClick={() => { stopTour(); setOpen(true); requestAnimationFrame(() => close.current?.focus()) }}>
        <img src={icon} alt="" /> {studio?.launcher ?? label} <span>›</span>
      </button>
      <section tabIndex={-1} id="vault-game" className={'vault-game ' + theme + (open ? ' is-open' : '')} aria-label={title}>
        <button className="card-close vault-close" aria-label="Show product card" ref={close}
          onClick={() => { setOpen(false); requestAnimationFrame(() => launcher.current?.focus()) }}>×</button>
        {studio?.back ? (
          <button className="studio-back" onClick={studio.back}>‹ All games</button>
        ) : <div className="vault-kicker">{title}</div>}
        {won && (
          <div className="vault-burst" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ left: (i * 7 + 4) + '%', animationDelay: (i % 4) * 70 + 'ms' }} />
            ))}
          </div>
        )}
        {children}
      </section>
    </>
  )
}
