import { useContext, useEffect, useState } from 'react'
import { GameCard, MeetingLink, StudioContext } from './GameCard'
import './sport.css'

const picks = ['Frost FC', 'Draw', 'Blaze FC']
// Each fictional fixture records the minute and side of each goal.
const matches = [
  [[18, 0], [52, 1], [84, 0]],
  [[29, 1], [73, 0]],
  [[37, 1], [62, 0], [88, 1]],
  [[49, 0]],
  [[12, 0], [33, 1], [64, 1], [89, 0]],
  [[23, 1], [70, 1]],
]

function Crest({ away = false }) {
  return (
    <div className="match-team">
      <svg viewBox="0 0 56 60" width="48" height="52" aria-hidden="true">
        <path d="M28 2 52 10V29Q50 47 28 58Q6 47 4 29V10Z" fill={away ? '#a92c56' : '#234caa'} stroke={away ? '#ffbd79' : '#87ecff'} strokeWidth="3" />
        {away ? (
          <path fill="#ffcf77" d="M29 10Q30 20 18 27L17 21Q8 44 29 46Q49 41 39 21L36 27Q37 17 29 10Z" />
        ) : (
          <path stroke="#bafaff" strokeWidth="3" strokeLinecap="round" d="M28 13V43M15 20L41 36M15 36L41 20M23 16L28 21L33 16M23 40L28 35L33 40M16 26L21 24L20 18M36 38L35 32L40 30M16 30L21 32L20 38M36 18L35 24L40 26" />
        )}
      </svg>
      {away ? picks[2] : picks[0]}
    </div>
  )
}

export default function SportGame({ stopTour }) {
  const [pick, setPick] = useState(null)
  const [match, setMatch] = useState(null)
  const [minute, setMinute] = useState(0)
  const [points, setPoints] = useState(0)
  const finished = minute === 90
  const playing = match !== null && !finished
  const score = [0, 0]
  for (const [time, side] of match ?? []) if (time <= minute) score[side]++
  const result = Math.sign(score[1] - score[0]) + 1
  const won = finished && pick === result
  const studio = useContext(StudioContext)
  const showBooking = won || (finished && !!studio)

  useEffect(() => {
    if (!playing) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMinute(90)
      return
    }
    const timer = setInterval(() => setMinute(m => Math.min(90, m + 3)), 85)
    return () => clearInterval(timer)
  }, [playing])

  function submit() {
    if (match || pick === null) return
    stopTour()
    setMatch(matches[Math.floor(Math.random() * matches.length)])
  }

  function replay() {
    if (won) setPoints(points + 100)
    setMatch(null)
    setMinute(0)
    setPick(null)
  }

  return (
    <GameCard title="Sport F2P" theme="sport-game" icon="/opt/icons/sports-stadium.webp"
      label={match ? 'View match' : 'Predict the match'} stopTour={stopTour} won={won}>
      <h2>{won ? 'Winning pick!' : 'Winter Cup'}</h2>
      <div className="match-meta">Simulated football · {points + (won ? 100 : 0)} pts</div>
      <div className="match-board">
        <Crest />
        <div className="match-score">
          <small>{finished ? 'Full time' : playing ? minute + '′' : 'Kickoff'}</small>
          <strong>{match ? score.join(' – ') : 'VS'}</strong>
        </div>
        <Crest away />
        <div className="match-time" style={{ transform: 'scaleX(' + minute / 90 + ')' }} />
      </div>
      <div className="match-picks" role="group" aria-label="Predict the result">
        {picks.map((name, i) => (
          <button key={name} disabled={!!match} aria-pressed={pick === i}
            className={finished && result === i ? 'correct' : ''}
            onClick={() => { stopTour(); setPick(i) }}>
            <small>{['Home', 'Tie', 'Away'][i]}</small>{name}
          </button>
        ))}
      </div>
      <p className="vault-result" role="status">
        {finished ? (won ? 'You earned 100 points! See how Promofy brings predictions to your fans.' :
          (result === 1 ? 'The match ended in a draw.' : picks[result] + ' won.') + ' Try another match.')
          : playing ? 'Your pick is locked. Match in progress…' : 'Pick the result to win 100 points.'}
      </p>
      {showBooking && <MeetingLink>Book a demo with Promofy</MeetingLink>}
      {finished ? (
        <button className={showBooking ? 'vault-replay' : 'cta-btn card-cta'} onClick={replay}>Play again</button>
      ) : (
        <button className="cta-btn card-cta match-submit" disabled={pick === null || playing} onClick={submit}>
          {playing ? 'Playing…' : 'Lock in prediction'}
        </button>
      )}
      <p className="card-note">Free to play · Demo points have no cash value</p>
    </GameCard>
  )
}
