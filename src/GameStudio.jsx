import { useEffect, useRef, useState } from 'react'
import { GameCard, MeetingLink, StudioContext } from './GameCard'
import ArcadeWheel from './ArcadeWheel'
import Jackpot from './Jackpot'
import SparkScratch from './SparkScratch'
import SportGame from './SportGame'
import './studio.css'

const library = [
  { title: 'Winter Pairs', icon: 'matching-cards', hint: 'Find three matching pairs', play: WinterPairs, setup: 'Shuffling the cards' },
  { title: 'Prize Wheel', icon: 'reward-wheel', hint: 'Spin for coins and gems', play: ArcadeWheel, setup: 'Setting up the prizes' },
  { title: 'Scratch & Win', icon: 'spark-portal', hint: 'Match three symbols to win', play: SparkScratch, setup: 'Wrapping your reward' },
  { title: 'Winter Cup', icon: 'sports-stadium', hint: 'Predict a football result', play: SportGame, setup: 'Preparing the fixture' },
  { title: 'Winter Slots', icon: 'jackpot-chest', hint: 'Unlock the jackpot in three spins', play: Jackpot, setup: 'Lining up the reels' },
]
const image = name => '/opt/icons/' + name + '.webp'

function shuffle() {
  const icons = ['gifts', 'christmas-tree', 'reward-coins']
  const deck = [...icons, ...icons]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = deck[i]
    deck[i] = deck[j]
    deck[j] = temp
  }
  return deck
}

function WinterPairs({ stopTour }) {
  const [deck, setDeck] = useState(shuffle)
  const [flipped, setFlipped] = useState([])
  const [pairs, setPairs] = useState([])
  const [moves, setMoves] = useState(0)
  const won = pairs.length === deck.length / 2

  useEffect(() => {
    if (flipped.length !== 2) return
    const timeout = setTimeout(() => setFlipped([]), 900)
    return () => clearTimeout(timeout)
  }, [flipped])

  function flip(i) {
    if (flipped.length === 2 || flipped.includes(i) || pairs.includes(deck[i])) return
    stopTour()
    if (!flipped.length) return setFlipped([i])
    setMoves(moves + 1)
    if (deck[flipped[0]] === deck[i]) {
      setPairs([...pairs, deck[i]])
      setFlipped([])
    } else {
      setFlipped([...flipped, i])
    }
  }

  return (
    <GameCard title="Winter Pairs" theme="studio-panel" icon={image('matching-cards')} won={won} stopTour={stopTour}>
      <h2>Winter Pairs</h2>
      <p className="studio-score" role="status">{pairs.length}/3 pairs · {moves} {moves === 1 ? 'move' : 'moves'}</p>
      <div className="studio-grid">
        {deck.map((icon, i) => {
          const matched = pairs.includes(icon)
          const show = matched || flipped.includes(i)
          return (
            <button key={i} className={matched ? 'matched' : ''} onClick={() => flip(i)}
              aria-disabled={show || flipped.length === 2}
              aria-label={'Card ' + (i + 1) + (show ? ', ' + icon.replace('-', ' ') : '') + (matched ? ', matched' : '')}>
              {show ? <img src={image(icon)} alt="" /> : '?'}
            </button>
          )
        })}
      </div>
      {won ? (
        <>
          <p role="status">You found all three pairs!</p>
          <MeetingLink>Book a meeting</MeetingLink>
          <button className="vault-replay" onClick={() => { setDeck(shuffle()); setPairs([]); setMoves(0) }}>Play again</button>
        </>
      ) : <p className="vault-result">Flip two cards at a time to find the pairs.</p>}
    </GameCard>
  )
}

export default function GameStudio({ stopTour }) {
  const panel = useState(false)
  const [choice, setChoice] = useState(null)
  const [stage, setStage] = useState('choose')
  const lastButton = useRef(null)
  const playing = stage === 'play'
  const Game = choice?.play

  useEffect(() => {
    if (stage !== 'prepare') return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => setStage('play'), reduced ? 250 : 1800)
    return () => clearTimeout(timer)
  }, [stage])

  useEffect(() => {
    if (!choice) return
    const card = document.getElementById('vault-game')
    card.scrollTop = 0
    if (stage === 'choose') lastButton.current?.focus({ preventScroll: true })
    else card.focus({ preventScroll: true })
  }, [stage, choice])

  function select(game) {
    stopTour()
    setChoice(game)
    setStage('prepare')
  }

  const studio = {
    panel,
    launcher: stage === 'choose' ? 'Choose a game' : 'Resume game',
    back: stage === 'choose' ? null : () => setStage('choose'),
  }

  return (
    <StudioContext.Provider value={studio}>
      {playing ? <Game stopTour={stopTour} /> : (
        <GameCard title="Game Studio" theme="studio-panel" stopTour={stopTour} icon={image('matching-cards')}>
          {stage === 'choose' ? (
            <>
              <h2>Choose a game</h2>
              <div className="studio-list">
                {library.map(game => (
                  <button key={game.title} ref={game === choice ? lastButton : null} onClick={() => select(game)}>
                    <img src={image(game.icon)} alt="" />
                    <span>{game.title}<small>{game.hint}</small></span>
                    <span aria-hidden="true">›</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="studio-setup" role="status">
              <img src={image(choice.icon)} alt="" />
              <h2>{choice.title}</h2>
              <p>{choice.setup}…</p>
              <div className="studio-progress" />
              <button className="vault-replay" onClick={() => setStage('play')}>Play now</button>
            </div>
          )}
        </GameCard>
      )}
    </StudioContext.Provider>
  )
}
