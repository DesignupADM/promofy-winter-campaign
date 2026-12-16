import { useEffect, useState } from 'react'
import { GameCard, MeetingLink } from './GameCard'

const symbols = ['reward-coins', 'gifts', 'jackpot-chest', 'christmas-tree', 'reward-wheel']
const rounds = [
  { reels: [0, 1, 2], total: 0 },
  { reels: [0, 0, 3], total: 50 },
  { reels: [1, 4, 1], total: 200 },
  { reels: [2, 2, 2], total: 1200 },
]
const icon = id => '/opt/icons/' + symbols[id] + '.webp'

function Reel({ from, to, index, spinning }) {
  const strip = spinning ? [from, ...symbols.map((_, i) => (i + index) % symbols.length), to] : [from]
  return (
    <div className="vault-reel">
      <div className="vault-strip" style={{ '--duration': (820 + index * 240) + 'ms' }}>
        {strip.map((id, i) => <img key={i} src={icon(id)} alt="" />)}
      </div>
    </div>
  )
}

export default function Jackpot({ stopTour }) {
  const [round, setRound] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const won = round === rounds.length - 1
  const current = rounds[round]

  useEffect(() => {
    if (!spinning) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => {
      setRound(r => r + 1)
      setSpinning(false)
    }, reduced ? 180 : 1350)
    return () => clearTimeout(timer)
  }, [spinning])

  function spin() {
    if (won || spinning) return
    stopTour()
    setSpinning(true)
  }

  return (
    <GameCard title="Jackpot Vault" icon={icon(2)} label={won ? 'View jackpot' : 'Play winter slots'} stopTour={stopTour} won={won}>
      <h2>{won ? 'Jackpot!' : 'Winter Slots'}</h2>
      <div className="vault-balance">
        <img src={icon(0)} alt="" /> {current.total.toLocaleString('en-US')} coins
      </div>
      <div className={'vault-machine' + (spinning ? ' spinning' : '') + (won ? ' won' : '')} aria-hidden="true">
        {current.reels.map((id, i) => (
          <Reel key={i} index={i} from={id} to={rounds[round + 1]?.reels[i]} spinning={spinning} />
        ))}
      </div>
      <div className="vault-prizes" aria-label="Prizes by spin">
        {rounds.slice(1).map((item, i) => (
          <div key={i} className={round > i ? 'earned' : round === i ? 'next' : ''}>
            <small>{round > i && (
              <svg width="13" height="10" viewBox="0 0 13 10" fill="none" stroke="currentColor" strokeWidth="1.8" aria-label="Won">
                <path d="m1 5 3 3 6-6" />
              </svg>
            )}{i === 2 ? 'Jackpot' : 'Spin ' + (i + 1)}</small>
            +{(item.total - rounds[i].total).toLocaleString('en-US')}
          </div>
        ))}
      </div>
      <p className="vault-result" role="status" aria-live="polite">
        {spinning ? 'Spinning…' : [
          'Three free spins. Jackpot on spin three!',
          'You won 50 coins! Two spins left.',
          'You won 150 coins! One spin to the jackpot.',
          'You won 1,000 coins! Bring a jackpot like this to your players.',
        ][round]}
      </p>
      {won ? (
        <>
          <MeetingLink>Book a call with Promofy</MeetingLink>
          <button className="vault-replay" onClick={() => setRound(0)}>Play again</button>
        </>
      ) : (
        <button type="button" className="cta-btn card-cta vault-spin" aria-disabled={spinning} onClick={spin}>
          {spinning ? 'Spinning…' : 'Spin for free · ' + (round + 1) + '/3'}
        </button>
      )}
      <p className="card-note">Demo coins only · No cash value</p>
    </GameCard>
  )
}
