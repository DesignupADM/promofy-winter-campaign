// Promofy - Winter Village on Fir Hill
// World axes: +X east, +Z south (towards the overview camera), +Y up.
// Six Promofy storefronts line the winding high street: Spark Portal and Sport
// F2P flank the gated southern entrance, Game Studio and the Arcade face each
// other across the tree plaza, and the AI Lab and Jackpot Vault crown the
// upper terrace at the top of the lane. `theta`-style compass words in each
// eyebrow still match where each stop sits on the map.

import { PLAZA, nearestStreet, streetAt, storefrontView, clamp } from './village'

export const RING_R = 20.5 // kept for reference / legacy imports
export const STORE_SCALE = 1.72
export const PLAZA_R = PLAZA.r

/** Point on a ring around the plaza. `a` is in radians. */
export const ringXZ = (a, r) => [Math.sin(a) * r, Math.cos(a) * r]

export const OVERVIEW = {
  id: 'overview',
  pos: [63, 66, 75],
  poi: [-0.9, 2.2, -1.4],
  minDistance: 34,
  maxDistance: 145,
}

const PLAZA_VIEW = {
  pos: [4.4, 8.8, 28.4],
  poi: [0, 5.9, 0],
  minDistance: 16,
  maxDistance: 31,
  station: nearestStreet(4.4, 28.4).s,
}

export const DESTINATIONS = [
  {
    id: 'plaza',
    name: 'Winter Plaza',
    short: 'Plaza',
    eyebrow: 'The heart of the district',
    tagline: 'A giant lavender fir, golden light and snowfall all evening.',
    description:
      'The high street curls past the plaza and every storefront faces the fir. Meet under the eleven-metre Promofy tree, follow the trail of ribboned gifts and watch the snow glow in neon.',
    features: ['Eleven-metre Promofy fir', 'Golden gift trail', 'Snowfall every evening'],
    cta: 'Claim a plaza gift',
    promoCode: 'DEMO-PLAZA-25',
    accent: '#ffd166',
    icon: '/opt/icons/christmas-tree.webp',
    photo: '/opt/scenes/harbor-960.webp',
    view: PLAZA_VIEW,
    markerY: 12.4,
  },
  {
    id: 'spark',
    name: 'Spark Portal',
    short: 'Spark',
    eyebrow: 'Rewards hub · South-east gate',
    tagline: 'One tap through the portal and the reward lands.',
    description:
      'The Spark Portal is where every visit begins. Scan, tap and a bolt of instant rewards shoots back - made for onboarding queues, event check-ins and surprise drops.',
    features: ['Instant reward drops', 'QR & NFC check-in', 'Bolt streaks and bonus spins'],
    cta: 'Open the portal',
    promoCode: 'DEMO-SPARK-25',
    accent: '#3ee6c4',
    icon: '/opt/icons/spark-portal.webp',
    theta: 30,
    model: 'spark-portal',
    modelHeight: 4.95,
    view: storefrontView('spark'),
    markerY: 10.6,
  },
  {
    id: 'studio',
    name: 'Game Studio',
    short: 'Studio',
    eyebrow: 'Instant games · East avenue',
    tagline: 'Matching cards, daily missions and quick-fire games built to play in seconds.',
    description:
      'Promofy’s Game Studio turns any campaign into a shelf of instant-play games. Flip matching cards, chase daily missions and climb seasonal leaderboards - no download required.',
    features: ['Matching cards & daily missions', 'New game drops every week', 'Winter tournament series'],
    cta: 'Play a demo round',
    promoCode: 'DEMO-STUDIO-25',
    accent: '#ff6fb5',
    icon: '/opt/icons/matching-cards.webp',
    theta: 90,
    model: 'game-studio',
    modelHeight: 4.21,
    view: storefrontView('studio'),
    markerY: 9.8,
  },
  {
    id: 'ai',
    name: 'AI Lab',
    short: 'AI Lab',
    eyebrow: 'Smart rewards · Hilltop terrace',
    tagline: 'An AI orb that tunes every campaign while it runs.',
    description:
      'The AI Lab is Promofy’s brain. The AI Suite studies how your audience plays, then suggests rewards, timing and creative on the fly - so every promotion lands sharper than the last.',
    features: ['AI Suite co-pilot', 'Self-tuning reward engine', 'Instant creative generation'],
    cta: 'Meet the AI Suite',
    promoCode: 'DEMO-AI-25',
    accent: '#8ab4ff',
    icon: '/opt/icons/ai-orb.webp',
    theta: 150,
    model: 'ai-laboratory',
    modelHeight: 4.43,
    view: storefrontView('ai'),
    markerY: 10.2,
  },
  {
    id: 'jackpot',
    name: 'Jackpot Vault',
    short: 'Jackpot',
    eyebrow: 'Shared prize pool · North-west terrace',
    tagline: 'A shared chest that grows with every play.',
    description:
      'Every spin, tap and prediction feeds the vault. When the dial hits, the lid cracks open and coins, gems and milestone bonuses spill out for everyone who chipped in.',
    features: ['Live growing jackpot', 'Vault dial & milestone drops', 'Community prize draws'],
    cta: 'Peek inside the vault',
    promoCode: 'DEMO-JACKPOT-25',
    accent: '#ff9d3f',
    icon: '/opt/icons/jackpot-chest.webp',
    theta: 210,
    model: 'jackpot-vault',
    modelHeight: 5.4,
    view: storefrontView('jackpot'),
    markerY: 11.6,
  },
  {
    id: 'arcade',
    name: 'Gamification Arcade',
    short: 'Arcade',
    eyebrow: 'Engagement engine · West avenue',
    tagline: 'Wheels, cards, coins and streaks under violet light.',
    description:
      'The Arcade is the engine room of fun: a prize wheel, daily missions, reward coins and rare gems - the full gamification suite stacked into one glowing cabinet.',
    features: ['Reward wheel & daily missions', 'Coins, gems and gift drops', 'Streaks and leaderboards'],
    cta: 'Spin the wheel',
    promoCode: 'DEMO-ARCADE-30',
    accent: '#b07cff',
    icon: '/opt/icons/arcade-machine.webp',
    theta: 270,
    model: 'gamification-arcade',
    modelHeight: 4.9,
    view: storefrontView('arcade'),
    markerY: 10.8,
  },
  {
    id: 'sport',
    name: 'Sport F2P',
    short: 'Sport',
    eyebrow: 'Free-to-play sports · South-west',
    tagline: 'Predict the weekend, score the season.',
    description:
      'The stadium is Promofy’s free-to-play sports desk. Call the match results, collect points for every correct pick and trade them for club rewards before the final whistle.',
    features: ['Match-day predictions', 'Stadium leaderboards', 'Season reward passes'],
    cta: 'Make your picks',
    promoCode: 'DEMO-SPORT-25',
    accent: '#7be36b',
    icon: '/opt/icons/sports-stadium.webp',
    theta: 330,
    model: 'sport-f2p-stadium',
    modelHeight: 3.92,
    view: storefrontView('sport'),
    markerY: 9.4,
  },
]

export const DEST_BY_ID = Object.fromEntries(DESTINATIONS.map((d) => [d.id, d]))
export const byId = (id) => DEST_BY_ID[id] || null

/** Order visited by the cinematic tour. */
export const TOUR_ORDER = ['plaza', 'spark', 'studio', 'ai', 'jackpot', 'arcade', 'sport']

export const viewFor = (id) => (id === 'overview' || !DEST_BY_ID[id] ? OVERVIEW : DEST_BY_ID[id].view)

/* ------------------------------------------------------------------ */
/* Camera travel paths                                                 */
/* ------------------------------------------------------------------ */

const smooth = (t) => t * t * (3 - 2 * t)
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const TREE_LOOK = [0, 5.0, 0]

/** A look-ahead point further along the lane (used while flying down the street). */
function aheadPoint(s, dir, ahead) {
  const p = streetAt(s + dir * ahead)
  return [p.x, p.y + 3.2, p.z]
}

/**
 * Keep the camera off the giant fir when a leg crosses the plaza: whenever a
 * straight leg would pass within 5 units of the tree, bow it round the plaza
 * on a wide arc instead.
 */
function routeAroundTree(pos, tgt) {
  const outP = [pos[0]]
  const outT = [tgt[0]]
  for (let i = 1; i < pos.length; i++) {
    const A = outP[outP.length - 1]
    const B = pos[i]
    const ax = A[0], az = A[2], bx = B[0], bz = B[2]
    const dx = bx - ax, dz = bz - az
    const len2 = dx * dx + dz * dz || 1
    const u = clamp(-(ax * dx + az * dz) / len2, 0, 1)
    const cx = ax + dx * u, cz = az + dz * u
    const nearTree = Math.hypot(cx, cz) < 5.0 && Math.hypot(ax, az) > 4.0 && Math.hypot(bx, bz) > 4.0
    if (nearTree) {
      const a0 = Math.atan2(ax, az)
      const a1 = Math.atan2(bx, bz)
      let da = a1 - a0
      while (da > Math.PI) da -= Math.PI * 2
      while (da < -Math.PI) da += Math.PI * 2
      const R = 8.8
      const y0 = A[1] + (B[1] - A[1]) * 0.33
      const y1 = A[1] + (B[1] - A[1]) * 0.66
      for (let k = 1; k <= 2; k++) {
        const a = a0 + da * (k / 3)
        outP.push([Math.sin(a) * R, (k === 1 ? y0 : y1), Math.cos(a) * R])
        outT.push(lerp3(tgt[i - 1], tgt[i], k / 3))
      }
    }
    outP.push(B)
    outT.push(tgt[i])
  }
  return { pos: outP, tgt: outT }
}

/**
 * Smooth camera flight from the current viewpoint to a destination.
 *  - From the overview: swoop over the rooftops, pick up the lane and glide in.
 *  - Between stops: fly along the high street above the string lights, looking
 *    ahead down the lane before turning to the next facade.
 *  - Back to the overview: rise off the lane and arc up to the vantage point.
 */
export function buildTravel({ fromPos, fromTarget, destId }) {
  const view = viewFor(destId)
  const toPos = view.pos
  const toTarget = view.poi
  const toOverview = destId === 'overview'
  const fromHigh = fromPos[1] > 16

  const sFrom = nearestStreet(fromPos[0], fromPos[2]).s
  const sTo = toOverview ? sFrom : (view.station ?? nearestStreet(toPos[0], toPos[2]).s)

  const pos = [fromPos]
  const tgt = [fromTarget]

  if (toOverview) {
    const p = streetAt(sFrom)
    const q0 = [p.x, p.y + 6.2, p.z]
    const q1 = [toPos[0] * 0.55 + q0[0] * 0.45, Math.max(toPos[1] * 0.72, 20), toPos[2] * 0.55 + q0[2] * 0.45]
    pos.push(q0, q1, toPos)
    tgt.push(lerp3(fromTarget, toTarget, 0.4), lerp3(fromTarget, toTarget, 0.82), toTarget)
  } else if (fromHigh) {
    const p = streetAt(sTo)
    const mid = [p.x + (fromPos[0] - p.x) * 0.42, Math.max(23, fromPos[1] * 0.45), p.z + (fromPos[2] - p.z) * 0.42]
    const lane = [p.x, p.y + 10.5, p.z]
    pos.push(mid, lane, toPos)
    tgt.push(lerp3(fromTarget, TREE_LOOK, 0.4), lerp3(TREE_LOOK, toTarget, 0.35), toTarget)
  } else {
    const delta = sTo - sFrom
    const dist = Math.abs(delta)
    if (dist < 7.5) {
      // neighbours (e.g. Spark ↔ Sport across the lane, AI Lab ↔ Jackpot vault)
      const mid = [(fromPos[0] + toPos[0]) / 2, Math.max(fromPos[1], toPos[1]) + 2.8, (fromPos[2] + toPos[2]) / 2]
      pos.push(mid, toPos)
      tgt.push(lerp3(fromTarget, toTarget, 0.5), toTarget)
    } else {
      const dir = Math.sign(delta) || 1
      const steps = Math.max(2, Math.round(dist / 4.6))
      // rise off the facade into the lane, looking ahead
      const p0 = streetAt(sFrom + dir * 2.2)
      pos.push([p0.x, p0.y + 8.6, p0.z])
      tgt.push(lerp3(fromTarget, aheadPoint(sFrom, dir, 6), 0.7))
      for (let i = 1; i < steps; i++) {
        const s = sFrom + delta * (i / steps)
        const q = streetAt(s)
        const u = i / steps
        pos.push([q.x, q.y + 9.0 + Math.sin(u * Math.PI) * 1.0, q.z])
        const ahead = aheadPoint(s, dir, 7.5)
        tgt.push(u < 0.62 ? ahead : lerp3(ahead, toTarget, smooth((u - 0.62) / 0.38)))
      }
      const p1 = streetAt(sTo - dir * 1.6)
      pos.push([p1.x, p1.y + 8.6, p1.z])
      tgt.push(lerp3(aheadPoint(sTo, dir, 3), toTarget, 0.62))
      pos.push(toPos)
      tgt.push(toTarget)
    }
  }

  return routeAroundTree(pos, tgt)
}
