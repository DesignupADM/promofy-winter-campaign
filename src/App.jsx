import { useCallback, useEffect, useRef, useState } from 'react'
import ArcadeWheel from './ArcadeWheel'
import GameStudio from './GameStudio'
import Jackpot from './Jackpot'
import SparkScratch from './SparkScratch'
import SportGame from './SportGame'
import { MeetingLink } from './GameCard'
import Scene from './scene/Scene'
import AiStudio from './AiStudio'
import { DESTINATIONS, byId } from './data/district'

const games = { studio: GameStudio, spark: SparkScratch, arcade: ArcadeWheel, sport: SportGame, jackpot: Jackpot }

const SnowIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <path d="M12 2v20M4 6l16 12M20 6L4 18M12 2l-2.5 2.5M12 2l2.5 2.5M12 22l-2.5-2.5M12 22l2.5-2.5" />
  </svg>
)
const HomeIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 11l9-7 9 7M5 9v11h14V9" />
  </svg>
)
const PlayIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4l14 8-14 8z" /></svg>
)
const StopIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>
)

const Logo = () => <img src="/images/Promofy%20Logo.svg" width="117" height="34" alt="Promofy" />
const WELCOME_ICONS = [
  '/opt/icons/spark-portal.webp',
  '/opt/icons/arcade-machine.webp',
  '/opt/icons/jackpot-chest.webp',
  '/opt/icons/sports-stadium.webp',
  '/opt/icons/christmas-tree.webp',
]

function prefetchIcon(src) {
  const img = new Image()
  img.src = src
}

export default function App() {
  const [selected, setSelected] = useState('overview')
  const [arrived, setArrived] = useState('overview')
  const [travellingTo, setTravellingTo] = useState(null)
  const [tour, setTour] = useState(false)
  const [snow, setSnow] = useState(
    () => typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
  const [copied, setCopied] = useState(false)
  const [progress, setProgress] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [introMounted, setIntroMounted] = useState(true)
  const sharedRef = useRef({ progressEl: null, skip: null, chatMinimized: false })
  const shared = sharedRef.current

  const select = useCallback((id) => {
    setTour(false)
    setCopied(false)
    setSelected(id)
  }, [])

  const handleTravelStart = useCallback((id) => {
    setTravellingTo(id)
    setSelected(id)
    setArrived(null)
    setCopied(false)
  }, [])

  const handleArrive = useCallback((id) => {
    setTravellingTo(null)
    setArrived(id)
    setSelected(id)
  }, [])

  const toggleTour = useCallback(() => setTour((t) => !t), [])

  const handleProgress = useCallback((p) => {
    setProgress((prev) => (p > prev ? p : prev))
  }, [])

  const handleLoaded = useCallback(() => {
    setProgress(1)
    setLoaded(true)
  }, [])

  const copyPromo = useCallback(async (code) => {
    try {
      await navigator.clipboard.writeText(code)
    } catch { /* clipboard unavailable - the code is shown on the button */ }
    setCopied(true)
    setTimeout(() => setCopied(false), 2600)
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      // never steal keystrokes while the visitor is typing to the AI Studio agent
      const t = e.target
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.key === 'Escape') { setTour(false); select('overview') }
      else if (e.key === '0') select('overview')
      else if (e.key >= '1' && e.key <= '7') select(DESTINATIONS[Number(e.key) - 1].id)
      else if (e.key.toLowerCase() === 't') toggleTour()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [select, toggleTour])

  useEffect(() => {
    if (!loaded) return
    const t = setTimeout(() => setIntroMounted(false), 1200)
    return () => clearTimeout(t)
  }, [loaded])

  const dest = arrived ? byId(arrived) : null
  const Game = games[dest?.id]
  const travellingDest = travellingTo ? byId(travellingTo) : null
  const showWelcome = arrived === 'overview' && !travellingTo && loaded
  const pct = Math.round(progress * 100)

  return (
    <div className="app">
      <Scene
        selected={selected}
        tour={tour}
        snow={snow}
        shared={shared}
        loaded={loaded}
        onSelect={select}
        onProgress={handleProgress}
        onLoaded={handleLoaded}
        onTravelStart={handleTravelStart}
        onArrive={handleArrive}
      />

      {/* travel progress */}
      <div className={`progress-track ${travellingTo ? 'is-visible' : ''}`} aria-hidden="true">
        <div className="progress-bar" ref={(el) => { shared.progressEl = el }} />
      </div>

      <header className="topbar">
        <div className="brand">
          <Logo />
          <span className="brand-sub">Winter Arcade District</span>
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className={`pill-btn ${tour ? 'is-active' : ''}`}
            onClick={toggleTour}
            aria-pressed={tour}
          >
            {tour ? <StopIcon /> : <PlayIcon />}
            <span>{tour ? 'Stop tour' : 'Cinematic tour'}</span>
          </button>
          <button
            type="button"
            className={`icon-btn ${snow ? 'is-active' : ''}`}
            onClick={() => setSnow((s) => !s)}
            aria-pressed={snow}
            aria-label={snow ? 'Turn snowfall off' : 'Turn snowfall on'}
            title="Snowfall"
          >
            <SnowIcon />
          </button>
        </div>
      </header>

      {showWelcome && (
        <section className="welcome" aria-label="Welcome">
          <p className="welcome-eyebrow">Season’s greetings · Promofy presents</p>
          <h1>Seven glowing stops. <span className="grad">One snowy plaza.</span></h1>
          <p className="welcome-text">
            Wander a snow-dusted arcade district built from the Promofy 3D kit - glowing
            storefronts, a giant lavender fir and a snowfall that never clocks off.
          </p>
          <div className="welcome-row">
            <button type="button" className="cta-btn" onClick={toggleTour}>
              <PlayIcon /> Start the cinematic tour
            </button>
            <div className="welcome-stack" aria-hidden="true">
              {WELCOME_ICONS.map((src) => (
                <img key={src} src={src} alt="" width="34" height="34" loading="lazy" decoding="async" />
              ))}
              <span>7 stops</span>
            </div>
          </div>
        </section>
      )}

      {travellingTo && (
        <div className="travel-caption" role="status">
          <span className="travel-dot" aria-hidden="true" />
          Travelling to{' '}
          <strong>{travellingTo === 'overview' ? 'the overview' : travellingDest?.name}</strong>
          <button type="button" className="skip-btn" onClick={() => shared.skip?.()}>
            Skip&nbsp;→
          </button>
        </div>
      )}

      {Game && <Game stopTour={() => setTour(false)} />}

      {dest && (
        <aside className="product-card" key={dest.id} style={{ '--accent': dest.accent }} aria-label={dest.name}>
          <button
            type="button"
            className="card-close"
            onClick={() => select('overview')}
            aria-label="Back to overview"
          >
            ✕
          </button>
          <div className={`card-hero ${dest.photo ? 'has-photo' : ''}`}>
            {dest.photo && (
              <img className="card-photo" src={dest.photo} alt="" width="960" height="540" decoding="async" />
            )}
            <div className="card-hero-shade" aria-hidden="true" />
            <img className="card-icon" src={dest.icon} alt="" width="420" height="420" decoding="async" />
            <div className="card-heading">
              <p className="card-eyebrow">{dest.eyebrow}</p>
              <h2>{dest.name}</h2>
            </div>
          </div>
          <div className="card-body">
            <p className="card-tagline">{dest.tagline}</p>
            <p className="card-desc">{dest.description}</p>
            <ul className="card-features">
              {dest.features.map((f) => (
                <li key={f}><span aria-hidden="true">✦</span>{f}</li>
              ))}
            </ul>
            {Game ? (
              <>
                <MeetingLink>{dest.cta}</MeetingLink>
                <p className="card-note">Meet the Promofy team for a live demo.</p>
              </>
            ) : (
              <>
                <button type="button" className="cta-btn card-cta" onClick={() => copyPromo(dest.promoCode)}>
                  {copied ? `Copied · ${dest.promoCode}` : dest.cta}
                </button>
                <p className="card-note">
                  Tap to copy a demo code - not redeemable. Press Esc for overview.
                </p>
              </>
            )}
          </div>
        </aside>
      )}

      {loaded && (
        <AiStudio shared={shared} active={arrived === 'ai' && !travellingTo} />
      )}

      {!travellingTo && !dest && loaded && (
        <p className="hint">Drag to orbit · Scroll to zoom · Click a storefront or the tree</p>
      )}

      <nav className="dock" aria-label="Attractions">
        <button
          type="button"
          className={`dock-btn ${selected === 'overview' && !travellingTo ? 'is-active' : ''}`}
          onClick={() => select('overview')}
          aria-pressed={selected === 'overview'}
        >
          <HomeIcon />
          <span>Overview</span>
        </button>
        {DESTINATIONS.map((d, i) => (
          <button
            type="button"
            key={d.id}
            className={`dock-btn ${selected === d.id ? 'is-active' : ''}`}
            style={{ '--accent': d.accent }}
            onClick={() => select(d.id)}
            onPointerEnter={() => prefetchIcon(d.icon)}
            aria-pressed={selected === d.id}
          >
            <span className="dock-dot" aria-hidden="true" />
            <span>{d.short}</span>
            <kbd>{i + 1}</kbd>
          </button>
        ))}
      </nav>

      {introMounted && (
        <div className={`intro ${loaded ? 'is-loaded' : ''}`} aria-hidden={loaded}>
          <div className="intro-bg" aria-hidden="true" />
          <div className="intro-shade" aria-hidden="true" />
          <div className="intro-inner">
            <h1 className="intro-title"><Logo /></h1>
            <p className="intro-sub">Winter Arcade District</p>
          </div>
          <div className="intro-loading">
            <div
              className="intro-progress"
              role="progressbar"
              aria-label="Loading the district"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={pct}
            >
              <span style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
            </div>
            <p className="intro-status">
              {loaded ? 'Ready - welcome to the district' : `Lighting up the district · ${pct}%`}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
