import { useEffect, useRef, useState } from 'react'
import { GameCard, MeetingLink } from './GameCard'
import './wheel.css'

const prizes = [
  [500, 'coins', '#ab326e'], [10, 'gems', '#5226a3'],
  [75, 'coins', '#14687f'], [25, 'gems', '#7727a7'],
  [150, 'coins', '#ab326e'], [5, 'gems', '#5226a3'],
  [50, 'coins', '#14687f'], [15, 'gems', '#7727a7'],
]
const step = 360 / prizes.length
const edge = step * Math.PI / 360
const x = 106 * Math.sin(edge)
const y = -106 * Math.cos(edge)
const wedge = 'M0 0 L' + -x + ' ' + y + ' A106 106 0 0 1 ' + x + ' ' + y + ' Z'

// Keep the peak speed and both ramps identical on every spin. Only the
// cruising time changes to bring the chosen sector under the pointer.
function animateSpin(disc, from, to) {
  const distance = 3 * 360 + (to - from + 360) % 360
  const peak = 540 // degrees per second
  const ramp = 0.5
  const coast = 2.7
  // Quadratic ease-in and cubic ease-out travel at 1/2 and 1/3 peak on average.
  const rampArc = peak * ramp / 2
  const coastArc = peak * coast / 3
  const cruise = (distance - rampArc - coastArc) / peak
  const duration = ramp + cruise + coast
  const frame = (arc, time, easing = 'linear') => ({
    transform: 'rotate(' + (from + arc) + 'deg)',
    offset: time / duration,
    easing,
  })
  return disc.animate([
    frame(0, 0, 'cubic-bezier(.333333,0,.666667,.333333)'),
    frame(rampArc, ramp),
    frame(distance - coastArc, ramp + cruise, 'cubic-bezier(.333333,1,.666667,1)'),
    frame(distance, duration),
  ], { duration: duration * 1000, fill: 'forwards' })
}

function WheelFace({ disc }) {
  return (
    <div className="wheel-frame" aria-hidden="true">
      <div className="wheel-viewport">
        <svg viewBox="-120 -120 240 240" ref={disc}>
          <defs>
            <linearGradient id="wheel-gold" x2="0" y2="1">
              <stop stopColor="#fff5aa" /><stop offset=".5" stopColor="#ff9e38" /><stop offset="1" stopColor="#fff0a0" />
            </linearGradient>
            <g id="wheel-coins">
              <circle r="12" fill="url(#wheel-gold)" stroke="#ffed95" strokeWidth="2" />
              <circle r="8" fill="#ffb430" stroke="#dc7219" />
              <path d="M0 -6 4 0 0 6 -4 0Z" fill="#fff5ae" />
            </g>
            <g id="wheel-gems">
              <path d="M-14 -4 -8 -11 H8 L14 -4 0 12Z" stroke="#d7ffff" fill="#51e1ff" />
              <path d="M-14 -4 H14 L0 12Z" fill="#478bf9" />
              <path d="M-6 -4 0 -11 6 -4 0 12Z" fill="#a5faff" />
            </g>
          </defs>
          <circle r="119" fill="url(#wheel-gold)" />
          <circle r="115" fill="#411958" />
          {prizes.map(([amount, unit, color], i) => (
            <g key={i} transform={'rotate(' + i * step + ')'}>
              <path d={wedge} fill={color} stroke="#ffc780" strokeWidth="1.2" />
              <use href={'#wheel-' + unit} y="-83" />
              <text y="-49" fill="white" textAnchor="middle" fontSize="17" fontWeight="800">{amount}</text>
              {[-15, 0, 15].map(angle => <circle key={angle} transform={'rotate(' + angle + ')'} cy="-111" r="2.4" fill="#fff4b1" />)}
            </g>
          ))}
          <circle r="106" fill="none" stroke="#ffcf71" strokeWidth="2" />
        </svg>
      </div>
      <span className="wheel-pin" />
      <span className="wheel-hub"><img src="/images/Favicon.svg" alt="" /></span>
    </div>
  )
}

export default function ArcadeWheel({ stopTour }) {
  const disc = useRef(null)
  const animation = useRef(null)
  const [spinning, setSpinning] = useState(false)
  const [prize, setPrize] = useState(null)

  useEffect(() => () => {
    if (animation.current) {
      animation.current.onfinish = null
      animation.current.cancel()
      animation.current = null
    }
  }, [])

  function spin() {
    if (animation.current) return
    stopTour()
    const next = Math.floor(Math.random() * prizes.length)
    const from = -(prize ?? 0) * step
    const to = -next * step
    const wheel = disc.current
    // Set the resting angle underneath the animation so removing it never
    // exposes the old prize, even when the frame rate drops.
    wheel.style.transform = 'rotate(' + to + 'deg)'
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPrize(next)
      return
    }
    setSpinning(true)
    const turn = animateSpin(wheel, from, to)
    animation.current = turn
    turn.onfinish = () => {
      turn.cancel()
      animation.current = null
      setPrize(next)
      setSpinning(false)
    }
  }

  const won = prize !== null && !spinning
  return (
    <GameCard title="Gamification Arcade" icon="/opt/icons/reward-wheel.webp" theme="arcade-wheel"
      label={won ? 'View prize' : 'Spin the wheel'} stopTour={stopTour} won={won}>
      <h2>Prize Wheel</h2>
      <WheelFace disc={disc} />
      <p className="wheel-result" role="status">
        {spinning ? 'Spinning…' : won ? 'You won ' + prizes[prize][0] + ' ' + prizes[prize][1] + '!' : 'Every spin wins coins or gems.'}
      </p>
      <div className="wheel-actions">
        {won && <MeetingLink>Book a demo with Promofy</MeetingLink>}
        <button className={won ? 'vault-replay' : 'cta-btn card-cta'} onClick={spin} aria-disabled={spinning}>
          {spinning ? 'Spinning…' : won ? 'Spin again' : 'Spin the wheel'}
        </button>
      </div>
      <p className="card-note">Free to play · Demo prizes have no cash value</p>
    </GameCard>
  )
}
