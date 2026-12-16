import * as THREE from 'three'
import { DESTINATIONS, STORE_SCALE } from '../data/district'
import {
  PLAZA, TERRACE_Y, POND, UPPER_SQUARE, SITES, GATEWAY as GATE_SITE,
  groundY, streetAt, streetAtZ, streetSideAtZ, nearestStreet, smoothstep,
} from '../data/village'
import { mulberry32 } from './textures'
import { modelUrl } from './models'

const D = Math.PI / 180

/** Polar → [x, z]. theta: 0° = south (+Z), 90° = east (+X). */
export const polar = (theta, r) => [Math.sin(theta * D) * r, Math.cos(theta * D) * r]

/** Heading (rotY) that makes a model's +Z front face the direction (dx, dz). */
const faceY = (dx, dz) => Math.atan2(dx, dz)

/** Ground height including the raised paving of the plaza and the upper square. */
const baseY = (x, z) => {
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r - 0.3) return 0.12
  if (Math.hypot(x - UPPER_SQUARE.x, z - UPPER_SQUARE.z) < UPPER_SQUARE.r - 0.3) return UPPER_SQUARE.y + 0.1
  return groundY(x, z)
}

/* ---------------------------------------------------------------- */
/* Hero pieces                                                       */
/* ---------------------------------------------------------------- */

export const TREE = { model: 'hero-christmas-tree', position: [0, 0.14, 0], height: 11.4, rotY: 0.12 }

export const GATEWAY = {
  model: 'festive-gateway',
  position: [GATE_SITE.x, GATE_SITE.y + 0.02, GATE_SITE.z],
  height: 8.2,
  rotY: GATE_SITE.rotY,
}

export const STOREFRONTS = DESTINATIONS.filter((d) => d.model).map((d) => {
  const s = SITES[d.id]
  return {
    id: d.id,
    model: d.model,
    position: [s.x, s.y + 0.02, s.z],
    rotY: s.rotY,
    height: d.modelHeight * STORE_SCALE,
    markerY: d.markerY,
  }
})

/* ---------------------------------------------------------------- */
/* Street lamps + the strings of lights between them                 */
/* ---------------------------------------------------------------- */

const lamp = (x, z, rotY, height = 4.6) => ({
  model: 'double-street-lamp',
  position: [x, groundY(x, z), z],
  rotY,
  height,
})

const streetLamp = (z, side, extra = 0.62, height = 4.6) => {
  const p = streetSideAtZ(z, side, extra)
  // arms run along the lane (local +X → tangent)
  return lamp(p.x, p.z, Math.atan2(-p.tz, p.tx), height)
}

const S1 = streetLamp(41.8, -1, 0.6, 4.5)
const S2 = streetLamp(37.2, 1, 0.6, 4.5)
const S3 = streetLamp(28.8, -1)
const S4 = streetLamp(20.8, 1)
const S5 = streetLamp(15.3, -1, 0.9)
const S6 = streetLamp(9.4, 1)
const S6B = streetLamp(0.2, -1, 0.55, 4.7) // stands on the plaza rim
const S7 = streetLamp(-3.4, 1)
const S8 = streetLamp(-9.6, -1, 0.6)
const S9 = streetLamp(-15.8, 1)
const S10 = streetLamp(-20.6, -1)
const U1 = lamp(0.1, -23.2, 1.35, 4.7)
const U2 = lamp(10.9, -30.8, 0.35, 4.7)
const FA = lamp(-17.4, 6.4, 0.2, 4.6)
const FB = lamp(-17.4, -5.6, Math.PI - 0.2, 4.6)
const RIM = lamp(-10.7, 11.9, -0.55, 4.6)
const PONDL = lamp(-17.3, 31.2, 0.9, 4.5)

export const LAMPS = [S1, S2, S3, S4, S5, S6, S6B, U1, S7, S8, S9, S10, U2, FA, FB, RIM, PONDL]

/** World position of one of a lamp's two lanterns (`sign` = ±1 along its arms). */
function lanternPos(l, sign) {
  const s = l.height / 2.96
  const off = 0.74 * s
  const dx = Math.cos(l.rotY)
  const dz = -Math.sin(l.rotY)
  return [l.position[0] + dx * sign * off, l.position[1] + l.height * 0.76, l.position[2] + dz * sign * off]
}

function nearestLantern(a, b) {
  let best = null
  for (const sign of [-1, 1]) {
    const p = lanternPos(a, sign)
    const d = Math.hypot(p[0] - b.position[0], p[2] - b.position[2])
    if (!best || d < best.d) best = { d, p }
  }
  return best.p
}

// lamp order: S1 S2 S3 S4 S5 S6 S6B U1 S7 S8 S9 S10 U2 FA FB RIM PONDL
const STRING_PAIRS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 8], [8, 9], [9, 10], [10, 11]]

/** Catenary strings of bulbs zig-zagging across the lane from lamp to lamp. */
export const STRING_LIGHTS = STRING_PAIRS.map(([ia, ib], i) => ({
  a: nearestLantern(LAMPS[ia], LAMPS[ib]),
  b: nearestLantern(LAMPS[ib], LAMPS[ia]),
  sag: 0.8 + (i % 3) * 0.16,
  tint: i % 3,
}))

/* ---------------------------------------------------------------- */
/* Decor, street furniture and landmarks                             */
/* ---------------------------------------------------------------- */

const at = (model, x, z, height, rotY = 0) => ({
  model,
  position: [x, baseY(x, z), z],
  height,
  rotY,
})

const cane = (z, side, extra = 0.85) => {
  const p = streetSideAtZ(z, side, extra)
  return at('candy-cane', p.x, p.z, 3.3, p.tx * 0.6 * side)
}

/** Christmas market kiosks on the plaza rim and by the frozen pond. */
export const KIOSKS = [
  { x: -4.95, z: 10.6, rotY: faceY(4.95, -10.6), scale: 1.45, tint: '#ff8fc4' },
  { x: -6.94, z: -9.55, rotY: faceY(6.94, 9.55), scale: 1.45, tint: '#ffb066' },
  { x: -26.2, z: 47.0, rotY: faceY(POND.x + 26.2, POND.z - 47.0), scale: 1.45, tint: '#ff9d6b' },
].map((k) => ({ ...k, y: baseY(k.x, k.z) }))

/** Aurora star monument - planted on the frozen pond like a north star on the ice. */
export const STAR = { x: POND.x, z: POND.z, rotY: 0.3, scale: 1.7, y: -0.6 }

/** Roundabout island in the middle of the upper square (the lane circles this grand planter). */
export const ROUNDABOUT = { x: 2.4, z: -28.0, r: 2.75 }

/** Lit promenade arch across the top of the ramp, welcoming visitors to the square. */
function buildArch() {
  const p = streetAtZ(-23.0)
  const x = p.x
  const z = p.z
  return {
    x, z,
    y: groundY(x, z) + 0.03,
    rotY: Math.atan2(-p.tx, -p.tz),
    scale: 1.72,
  }
}
export const ARCH = buildArch()

/** Cafe tables arranged on the Arcade forecourt and beside the vault. */
const tableAt = (theta, r) => {
  const [x, z] = polar(theta, r)
  return { x, z, rotY: theta * D + Math.PI, s: 1.35 }
}
const TABLES = [
  tableAt(269, 11.6),
  tableAt(257, 11.6),
  tableAt(245, 11.6),
  { x: -4.4, z: -29.8, rotY: faceY(6.6, 0.8), s: 1.35 },
].map((t) => ({ ...t, y: baseY(t.x, t.z) }))

/** Festive planters marking street corners, the gateway and the upper terrace. */
const P1 = streetSideAtZ(32.0, -1, 1.35)
const P2 = streetSideAtZ(30.6, 1, 1.35)
const P3 = streetSideAtZ(40.8, 1, 1.7)
const P4 = polar(20, 11.8)
const P7 = polar(196, 11.8)
const PLANTERS = [
  { x: P1.x, z: P1.z },
  { x: P2.x, z: P2.z },
  { x: P3.x, z: P3.z },
  { x: P4[0], z: P4[1] },
  { x: -2.9, z: -26.4 },
  { x: 11.4, z: -26.9 },
  { x: P7[0], z: P7[1] },
].map((p, i) => ({ model: 'festive-planter', position: [p.x, baseY(p.x, p.z), p.z], rotY: i * 1.3, height: 1.42 + (i % 3) * 0.07 }))

/* ---- pond guardrail: a curved run of railing along the south-west shore ---- */
function buildGuardrails() {
  const out = []
  const R = 13.6
  for (let i = 0; i < 9; i++) {
    const th = (210 + i * 16.7) * D
    const x = POND.x + Math.sin(th) * R
    const z = POND.z + Math.cos(th) * R
    // sit on the lowest point of the segment so no post floats over the drifts
    const half = 2.0
    const y = Math.min(
      groundY(x, z),
      groundY(x + Math.cos(th) * half, z - Math.sin(th) * half),
      groundY(x - Math.cos(th) * half, z + Math.sin(th) * half)
    )
    out.push({ model: 'guardrail-01', position: [x, y + 0.02, z], height: 0.92, rotY: th })
  }
  return out
}

/* ---- fixed decor (everything except the auto-spaced snowbanks) ---- */
const FIXED_DECOR = [
  // snowmen: pond shore, plaza edge, upper square
  at('snowman', -20.4, 23.0, 2.4, -0.8),
  at('snowman', -11.6, 7.4, 2.3, 2.2),
  at('snowman', -3.8, -23.9, 2.2, 0.9),

  // ribboned gifts at the shop fronts and plaza corners
  at('gift-stack', 10.25, 26.5, 2.4, 0.5),
  at('gift-stack', 2.1, 19.6, 2.3, -0.4),
  at('gift-stack', -19.6, 10.2, 2.5, 2.6),
  at('gift-stack', 14.2, -23.4, 2.3, 1.1),
  at('gift-box', 5.4, 45.8, 1.5, 0.3),
  at('gift-box', -18.3, -7.9, 1.5, 1.1),
  at('gift-box', -7.2, 12.6, 1.5, 0.4),

  // candy canes along the pond boardwalk
  at('candy-cane', -18.6, 25.6, 3.2, -0.3),
  at('candy-cane', -17.6, 37.2, 3.2, 0.35),

  // photo-opportunity wreath on the plaza's south-west rim, facing the tree
  at('christmas-wreath', ...polar(315, 12.3), 3.0, 315 * D + Math.PI),

  // snowy street benches: plaza rim, pond shore
  at('snowy-street-bench', ...polar(292, 12.4), 1.38, 292 * D + Math.PI),
  at('snowy-street-bench', ...polar(232, 12.4), 1.38, 232 * D + Math.PI),
  at('snowy-street-bench', ...polar(172, 12.4), 1.38, 172 * D + Math.PI),
  at('snowy-street-bench', -16.8, 28.2, 1.38, Math.atan2(POND.x + 16.8, POND.z - 28.2)),
  at('snowy-street-bench', -17.2, 34.4, 1.38, Math.atan2(POND.x + 17.2, POND.z - 34.4)),

  // market kiosks + flower barrows
  ...KIOSKS.map((k) => ({ model: 'christmas-market-kiosk', position: [k.x, k.y, k.z], rotY: k.rotY, height: 3.05 * k.scale })),
  at('xvic-market-barrow', ...polar(354, 11.6), 1.35, 354 * D + Math.PI + 0.2),
  at('xvic-market-barrow', -19.8, 45.8, 1.35, 0.9),

  // cafe terraces
  ...TABLES.map((t) => ({ model: 'cafe-table-set-01', position: [t.x, t.y, t.z], rotY: t.rotY, height: 0.9 * t.s })),

  // planters, pond guardrail
  ...PLANTERS,
  ...buildGuardrails(),

  // street furniture: signposts, corner mirrors, bicycles, vending machines
  at('wayfinding-signpost', ...polar(48, 12.6), 2.85, faceY(6 - 9.36, 20 - 8.43)),
  (() => {
    const p = streetSideAtZ(-21.4, 1, 1.15)
    return at('wayfinding-signpost', p.x, p.z, 2.85, faceY(-3, 8.8))
  })(),
  at('wayfinding-signpost', -13.0, 34.4, 2.85, faceY(19, -1.4)),
  (() => {
    const p = streetSideAtZ(16.0, 1, 1.35)
    return at('convex-mirror-01', p.x, p.z, 2.35, faceY(5.5 - p.x, 24 - p.z))
  })(),
  (() => {
    const p = streetSideAtZ(-13.2, 1, 1.1)
    return at('convex-mirror-01', p.x, p.z, 2.35, faceY(10 - p.x, -22 - p.z))
  })(),
  at('city-bicycle-01', -13.5, -4.5, 1.05, 0.2),
  at('city-bicycle-01', -22.8, 46.6, 1.05, 0.9),
  at('vending-machine-01', 12.6, 16.4, 1.9, faceY(7.5 - 12.6, 19.5 - 16.4)),
  at('vending-machine-01', 2.4, 17.4, 1.9, faceY(6.5 - 2.4, 19 - 17.4)),

  // star monument on the ice, roundabout planter on the square, promenade arch
  { model: 'aurora-star-sculpture', position: [STAR.x, STAR.y, STAR.z], rotY: STAR.rotY, height: 2.53 * STAR.scale },
  { model: 'festive-planter', position: [ROUNDABOUT.x, TERRACE_Y + 0.1, ROUNDABOUT.z], rotY: 0.4, height: 1.78 },
  { model: 'illuminated-promenade-arch', position: [ARCH.x, ARCH.y, ARCH.z], rotY: ARCH.rotY, height: 3.99 * ARCH.scale },

  // winter street life: parked snowmobile by the pond + a sedan at the kerb
  at('arctic-snowmobile', -15.6, 40.6, 1.7, 2.35),
  { ...carAtSouthKerb(), height: 1.42 },
]

/* ---- snowbanks ploughed along the lane kerbs (auto-spaced around furniture) ---- */
const PROP_RADIUS = {
  'christmas-market-kiosk': 2.5, 'cafe-table-set-01': 1.7, 'festive-planter': 2.0, 'snowy-street-bench': 2.0,
  'xvic-market-barrow': 1.8, 'gift-stack': 1.6, 'gift-box': 1.2, 'wayfinding-signpost': 1.0,
  'convex-mirror-01': 0.9, 'city-bicycle-01': 1.9, 'vending-machine-01': 1.4, 'snowman': 1.2, 'candy-cane': 0.9,
  'arctic-snowmobile': 1.8, 'car-sedan-01': 2.6, 'christmas-wreath': 1.3, 'aurora-star-sculpture': 2.2,
  'illuminated-promenade-arch': 3.6, 'guardrail-01': 0.5,
}

function buildSnowbanks() {
  const avoid = [
    { x: GATE_SITE.x, z: GATE_SITE.z, r: 4.5 },
    ...LAMPS.map((l) => ({ x: l.position[0], z: l.position[2], r: 2.1 })),
    ...FIXED_DECOR.map((d) => ({ x: d.position[0], z: d.position[2], r: PROP_RADIUS[d.model] ?? 1.5 })),
  ]
  const out = []
  for (const side of [-1, 1]) {
    let last = null
    for (let z = 50.6; z > -12.6; z -= 0.9) {
      const p = streetSideAtZ(z, side, 0.62)
      // keep the plaza rim clear (the lane hugs it)
      if (Math.hypot(p.x - PLAZA.x, p.z - PLAZA.z) < PLAZA.r + 1.7) continue
      if (last && Math.hypot(p.x - last.x, p.z - last.z) < 3.42) continue
      if (avoid.some((b) => Math.hypot(p.x - b.x, p.z - b.z) < b.r + 0.9)) continue
      const rotY = Math.atan2(-p.tz, p.tx)
      const bank = {
        model: 'modular-snowbank', side, x: p.x, z: p.z,
        position: [p.x, baseY(p.x, p.z), p.z],
        height: 0.56 + ((out.length * 7) % 4) * 0.035,
        rotY,
      }
      out.push(bank)
      last = bank
    }
  }
  return out.map(({ model, position, height, rotY }) => ({ model, position, height, rotY }))
}

const SNOWBANKS = buildSnowbanks()

export const DECOR = [...FIXED_DECOR, ...SNOWBANKS]

function carAtSouthKerb() {
  // parked snug against the west kerb in front of the winter lodge, clear of the driving lanes
  const p = streetAtZ(38.4)
  const off = -3.75
  const x = p.x + p.rx * off
  const z = p.z + p.rz * off
  return {
    model: 'car-sedan-01',
    position: [x, groundY(x, z) + 0.09, z],
    rotY: Math.atan2(-p.tx, -p.tz),
  }
}

/* ---------------------------------------------------------------- */
/* Townhouses, lodges and apartments framing the streets             */
/* ---------------------------------------------------------------- */

const FOOT = {
  'xvic-bookshop': [4.0, 3.95],
  'xvic-tea-room': [4.0, 3.95],
  'xvic-terrace-mid-bay': [4.0, 4.0],
  'apartment-block-01': [7.63, 6.79],
  'a-frame-chalet': [4.77, 6.62],
  'aurora-loft': [5.9, 4.71],
  'snowy-townhouse': [5.1, 4.52],
  'winter-lodge': [5.3, 4.7],
}

const bld = (model, x, z, look, scale, { y = groundY(x, z), turn = 0 } = {}) => {
  const [w, d] = FOOT[model]
  return {
    model,
    position: [x, y, z],
    rotY: faceY(look[0] - x, look[1] - z) + turn,
    scale,
    anchor: 'base',
    foot: [w * scale, d * scale],
  }
}

export const BUILDINGS = [
  // west edge of the plaza - lit townhouses and the Arcade facing the tree
  bld('aurora-loft', -24.3, -12.8, [0, -6], 1.85),
  bld('snowy-townhouse', -24.5, 13.2, [0, 6], 1.8),
  bld('apartment-block-01', -34.0, -23.5, [0, -10], 1.55),
  // second row behind the Arcade
  bld('snowy-townhouse', -36.4, 2.6, [0, 2.5], 1.85),
  bld('xvic-tea-room', -36.6, 14.2, [0, 13.5], 2.15),

  // entrance lane: the winter lodge, townhouses and brick row houses
  bld('winter-lodge', -0.5, 41.4, [10.6, 40.6], 1.95),
  bld('xvic-bookshop', 4.7, 51.5, [15.5, 51.0], 2.3),
  bld('xvic-terrace-mid-bay', 19.4, 41.6, [11.0, 40.6], 2.3),
  bld('snowy-townhouse', 22.8, 51.5, [14.8, 51.0], 1.9),

  // east side of the village: a second lakeside-style lodge beyond Studio
  bld('winter-lodge', 35.5, 14.0, [22, 9], 1.9),

  // upper terrace framing the square and the AI Lab
  bld('a-frame-chalet', 23.5, -35.5, [8, -28], 2.35, { y: TERRACE_Y }),
  bld('aurora-loft', -23.6, -31.5, [0, -26], 1.85, { y: TERRACE_Y }),
  bld('xvic-tea-room', -2.5, -47.0, [2, -30], 2.4, { y: TERRACE_Y }),
  bld('aurora-loft', 15.0, -48.0, [4, -34], 1.8, { y: TERRACE_Y, turn: -0.2 }),
  bld('apartment-block-01', 33.5, -19.5, [2, -14], 1.5),
]

/** Snow-dusted stone plinths so nothing floats on the sloping hillside. */
export const PLINTHS = [
  ...STOREFRONTS.map((s) => {
    const site = SITES[s.id]
    return {
      position: [site.x, site.y + 0.04, site.z],
      rotY: site.rotY,
      w: site.w + 1.7,
      d: site.front * 2 + 1.7,
      base: site.y + 0.04,
      depth: 2.2,
    }
  }),
  ...BUILDINGS.map((b) => ({
    position: [b.position[0], b.position[1] + 0.05, b.position[2]],
    rotY: b.rotY,
    w: b.foot[0] + 1.3,
    d: b.foot[1] + 1.3,
    base: b.position[1] + 0.05,
    depth: b.position[1] > 2 ? 3.6 : 2.2,
  })),
]

/* ---------------------------------------------------------------- */
/* Distant skyline + snowy ridge backdrops                           */
/* ---------------------------------------------------------------- */

export const TOWERS = [
  { model: 'glass-supertall-01', x: -26, z: -88, scale: 2.0, turn: 0.2 },
  { model: 'glass-skyscraper-01', x: 6, z: -96, scale: 2.15, turn: -0.3 },
  { model: 'glass-supertall-01', x: 34, z: -82, scale: 1.85, turn: 0.4 },
  { model: 'glass-skyscraper-01', x: -56, z: -74, scale: 1.7, turn: 0.1 },
  { model: 'glass-skyscraper-01', x: 58, z: -58, scale: 1.65, turn: -0.2 },
  { model: 'glass-supertall-01', x: -10, z: -108, scale: 2.2, turn: 0.3 },
].map((t) => ({
  model: t.model,
  position: [t.x, groundY(t.x, t.z) - 2.5, t.z],
  rotY: faceY(-t.x, -t.z) + t.turn,
  scale: t.scale,
  anchor: 'base',
}))

export const RIDGES = [
  { x: -24, z: -98, rotY: 0.12, height: 10.5 },
  { x: -66, z: -68, rotY: 0.86, height: 9.5 },
  { x: 30, z: -96, rotY: -0.22, height: 11 },
  { x: 72, z: -48, rotY: -1.05, height: 8.5 },
  { x: -88, z: -16, rotY: 1.5, height: 8 },
  { x: 86, z: 6, rotY: -1.5, height: 6.5 },
].map((r) => ({
  model: 'hill-ridge-backdrop-01',
  position: [r.x, groundY(r.x, r.z) - 1.6, r.z],
  rotY: r.rotY,
  height: r.height,
}))

/* ---------------------------------------------------------------- */
/* Snow-laden forest: hand-placed accents + procedural hillside      */
/* (rendered as GPU-instanced, wind-swayed batches in District.jsx)  */
/* ---------------------------------------------------------------- */

const NEAR_TREES = [
  // skyline behind the AI Lab
  at('snow-fir', 12.5, -44.5, 11.5, 1.2),
  at('snow-fir', -1.0, -44.0, 10.2, 2.4),
  at('snow-fir', 19.0, -45.0, 12.2, 0.4),
  at('pine-snow', -10.0, -43.5, 9.6, 1.8),
  // upper terrace + square
  at('snow-fir', 12.6, -26.2, 8.4, 0.8),
  at('pine-snow', -7.0, -20.2, 8.0, 2.1),
  at('pine-snow', -19.5, -18.5, 8.8, 0.5),
  at('snowy-pine', -3.0, -35.0, 5.2, 1.0),
  // pocket garden between Spark and Studio
  at('snowy-pine', 15.9, 15.2, 5.8, 0.5),
  at('snowy-pine', 17.8, 12.6, 4.4, 2.2),
  at('snow-fir', 21.2, 16.4, 7.6, 1.1),
  // plaza corners
  at('snowy-pine', -16.5, 10.8, 5.4, 0.4),
  at('pine-snow', -18.5, -8.8, 6.4, 1.9),
  at('snowy-pine', -12.8, 16.4, 5.0, 2.8),
  // around the pond
  at('snow-fir', -33.8, 30.2, 8.4, 0.9),
  at('pine-snow', -20.4, 37.6, 6.8, 2.3),
  at('snowy-pine', -29.5, 21.0, 5.6, 3.1),
  at('snowy-pine', -37.0, 41.8, 6.2, 1.6),
  at('pine-snow', -13.8, 49.4, 7.6, 1.2),
  // behind Spark, Studio and the terrace houses
  at('snow-fir', 28.5, 29.4, 8.6, 1.2),
  at('pine-snow', 26.5, 34.8, 7.6, 2.6),
  at('snow-fir', 33.6, 2.6, 9.4, 0.6),
  at('snow-fir', 27.5, -10.5, 10.2, 1.5),
  at('pine-snow', 22.8, -14.2, 6.4, 0.9),
  at('snow-fir', 33.5, -16.0, 9.6, 2.4),
  at('snowy-pine', 36.5, 22.0, 6.4, 0.8),
  at('snow-fir', 26.0, 56.0, 9.2, 2.0),
  // around the east-side winter lodge
  at('snow-fir', 41.6, 17.4, 9.8, 0.7),
  at('pine-snow', 41.8, 8.6, 8.2, 2.2),
  // south-west of the gateway
  at('snowy-pine', -4.2, 35.2, 5.6, 1.3),
  at('pine-snow', -14.5, 38.5, 7.8, 2.9),
  at('pine-snow', -10.0, 46.5, 8.4, 0.6),
  // north-west of the village
  at('pine-snow', -27.0, -18.5, 8.2, 1.4),
  at('lineside-pine', -29.5, -37.5, 9.8, 0.3),
  // foreground right framing tree
  at('pine-snow', 30.5, 47.5, 7.8, 2.2),
  // outer hillsides: bigger firs on the snowy ridges
  at('snow-fir', -47.5, -33.0, 10.6, 0.4),
  at('pine-snow', -44.0, -15.0, 9.6, 1.7),
  at('snow-fir', -52.0, -3.0, 10.2, 2.9),
  at('snow-fir', 48.0, -36.0, 11.2, 0.8),
  at('pine-snow', 43.5, -49.0, 9.8, 2.2),
  at('snow-fir', 52.5, -4.0, 10.6, 1.3),
  at('lineside-pine', 59.0, -26.0, 11.5, 0.5),
  at('snow-fir', -59.0, -24.0, 11.0, 1.9),
  at('snow-pine', -36.0, 50.0, 8.6, 0.7),
]

// lighter models carry the bulk of the hillside forest; the heavy firs are accents
const PINE_MIX = [
  'lineside-pine', 'lineside-pine', 'lineside-pine',
  'cedar-sugi-01', 'cedar-sugi-01',
  'snowy-pine', 'snowy-pine',
  'pine-snow', 'pine-snow',
  'snow-fir', 'snow-pine',
]

const blockers = [
  { x: PLAZA.x, z: PLAZA.z, r: PLAZA.r + 3.4 },
  { x: POND.x, z: POND.z, r: 15.6 },
  { x: UPPER_SQUARE.x, z: UPPER_SQUARE.z, r: 8.8 },
  { x: GATE_SITE.x, z: GATE_SITE.z, r: 5.6 },
  ...STOREFRONTS.map((s) => ({ x: s.position[0], z: s.position[2], r: 9.6 })),
  ...BUILDINGS.map((b) => ({ x: b.position[0], z: b.position[2], r: Math.max(b.foot[0], b.foot[1]) * 0.62 + 2.0 })),
  ...DECOR.map((d) => ({ x: d.position[0], z: d.position[2], r: d.model === 'guardrail-01' || d.model === 'modular-snowbank' ? 0.4 : 1.9 })),
  ...LAMPS.map((l) => ({ x: l.position[0], z: l.position[2], r: 1.3 })),
]

const keepOpen = (x, z, r) => {
  // south-east foreground (overview camera side) and the southern approach stay readable
  if (x > 11 && z > 15 && r < 58) return true
  if (z > 42 && x > 0 && x < 30) return true
  return false
}

function scatterTrees(count, seed, { minR, maxR, minH, maxH, farBoost, clearance, blockersExtra, cluster = false }) {
  const rnd = mulberry32(seed)
  const out = []
  let tries = 0
  while (out.length < count && tries < count * 34) {
    tries++
    const a = rnd() * Math.PI * 2
    const r = minR + Math.pow(rnd(), 0.86) * (maxR - minR)
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r * 0.96
    if (keepOpen(x, z, r)) continue
    if (blockers.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + blockersExtra)) continue
    if (nearestStreet(x, z).dist < clearance) continue
    const height = minH + rnd() * (maxH - minH) + smoothstep(46, 108, r) * farBoost
    const model = cluster ? 'snowy-pine-cluster' : PINE_MIX[(rnd() * PINE_MIX.length) | 0]
    out.push({ model, position: [x, groundY(x, z) - 0.12, z], height, rotY: rnd() * Math.PI * 2 })
  }
  return out
}

export const FOREST = [
  ...NEAR_TREES,
  // lone snowy pines across the hillsides
  ...scatterTrees(140, 4711, { minR: 42, maxR: 120, minH: 5.4, maxH: 10.5, farBoost: 2.6, clearance: 6.8, blockersExtra: 1.8 }),
  // natural clumps of two-three pines for a denser, more organic forest edge
  ...scatterTrees(54, 8823, { minR: 34, maxR: 112, minH: 4.6, maxH: 8.4, farBoost: 1.8, clearance: 7.6, blockersExtra: 2.5, cluster: true }),
]

/** Soft snow drifts dotted around the village edge to break up the flat snow. */
export const DRIFTS = [
  { x: 29.0, z: 31.0, rx: 7.0, rz: 4.4, h: 1.05, rot: 0.5 },
  { x: 37.5, z: 21.5, rx: 6.4, rz: 4.2, h: 1.15, rot: -0.4 },
  { x: 37.5, z: -8.0, rx: 7.0, rz: 4.6, h: 1.35, rot: 0.9 },
  { x: -9.0, z: 52.5, rx: 7.2, rz: 4.2, h: 1.05, rot: 0.2 },
  { x: -41.0, z: 46.5, rx: 5.5, rz: 4.0, h: 1.05, rot: -0.6 },
  { x: -42.0, z: -6.5, rx: 6.6, rz: 4.6, h: 1.4, rot: 0.3 },
  { x: 26.0, z: 56.5, rx: 6.5, rz: 4.0, h: 1.0, rot: -0.2 },
  { x: -16.5, z: 58.0, rx: 6.8, rz: 4.0, h: 1.1, rot: 0.4 },
  { x: 43.0, z: 24.0, rx: 5.8, rz: 4.0, h: 1.1, rot: 0.25 },
  { x: -30.0, z: -40.0, rx: 6.6, rz: 4.4, h: 1.3, rot: -0.5 },
].map((d) => ({ ...d, y: groundY(d.x, d.z) - 0.18 }))

/* ---------------------------------------------------------------- */
/* Street life paths                                                 */
/* ---------------------------------------------------------------- */

/**
 * Closed driving loop: up the right-hand lane, once around the star monument
 * on the upper square, then back down the left-hand lane.
 */
function buildTrafficLoop() {
  const pts = []
  const sStart = streetAtZ(52.5).s
  const sTopIn = streetAtZ(-23.9).s
  const sTopOut = streetAtZ(-22.6).s
  const gap = 1.5
  const push = (p, off) => {
    const x = p.x + p.rx * off
    const z = p.z + p.rz * off
    pts.push(new THREE.Vector3(x, groundY(x, z) + 0.14, z))
  }
  for (let s = sStart; s < sTopIn; s += 3.2) push(streetAt(s), gap)
  const inP = streetAt(sTopIn)
  push(inP, gap)
  const outP = streetAt(sTopOut)
  const outX = outP.x - outP.rx * gap
  const outZ = outP.z - outP.rz * gap
  const nEndX = inP.x + inP.rx * gap
  const nEndZ = inP.z + inP.rz * gap
  // roundabout around the grand planter in the middle of the square
  const R = ROUNDABOUT.r
  const a0 = Math.atan2(nEndX - ROUNDABOUT.x, nEndZ - ROUNDABOUT.z)
  let a1 = Math.atan2(outX - ROUNDABOUT.x, outZ - ROUNDABOUT.z)
  while (a1 <= a0) a1 += Math.PI * 2
  const arcSteps = 11
  for (let k = 0; k <= arcSteps; k++) {
    const a = a0 + (a1 - a0) * (k / arcSteps)
    const x = ROUNDABOUT.x + Math.sin(a) * R
    const z = ROUNDABOUT.z + Math.cos(a) * R
    pts.push(new THREE.Vector3(x, groundY(x, z) + 0.14, z))
  }
  for (let s = sTopOut - 2.4; s > sStart; s -= 3.2) push(streetAt(s), -gap)
  // wide turn off the southern approach, mostly outside the overview frame
  for (const [x, z] of [[17.4, 53.6], [18.6, 56.6], [16.6, 58.8], [13.8, 57.0], [14.9, 53.4]]) {
    pts.push(new THREE.Vector3(x, groundY(x, z) + 0.14, z))
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal')
  const N = 320
  const raw = curve.getSpacedPoints(N)
  const samples = []
  let s = 0
  for (let i = 0; i < N; i++) {
    const p = raw[i]
    if (i > 0) s += p.distanceTo(raw[i - 1])
    samples.push({ x: p.x, y: p.y, z: p.z, s })
  }
  const total = s + raw[N].distanceTo(raw[N - 1])
  for (let i = 0; i < N; i++) {
    const a = samples[(i - 1 + N) % N]
    const b = samples[(i + 1) % N]
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
    samples[i].tx = (b.x - a.x) / len
    samples[i].tz = (b.z - a.z) / len
  }
  return { samples, length: total, count: N }
}

export const TRAFFIC = buildTrafficLoop()

/** Vehicles sharing the loop: two sedans and the festive shuttle tram. */
export const VEHICLES = [
  { model: 'car-sedan-01', height: 1.42, axis: 'z', speed: 2.9, phase: 0.05, tint: null, lightY: 0.58, lightHalf: 0.5, pool: [4.2, 6.4] },
  { model: 'festive-shuttle-tram', height: 2.15, axis: 'x', speed: 2.9, phase: 0.39, tint: null, lightY: 0.82, lightHalf: 0.55, pool: [5.2, 5.6] },
  { model: 'car-sedan-01', height: 1.42, axis: 'z', speed: 2.9, phase: 0.72, tint: '#d6e8ff', lightY: 0.58, lightHalf: 0.5, pool: [4.2, 6.4] },
]

/** Interpolated point + heading on a closed loop at arclength s. */
export function pointOnLoop(loop, s) {
  const total = loop.length
  const sc = ((s % total) + total) % total
  const f = (sc / total) * loop.count
  const i = Math.floor(f) % loop.count
  const j = (i + 1) % loop.count
  const u = f - Math.floor(f)
  const a = loop.samples[i]
  const b = loop.samples[j]
  const tx = a.tx + (b.tx - a.tx) * u
  const tz = a.tz + (b.tz - a.tz) * u
  const len = Math.hypot(tx, tz) || 1
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    z: a.z + (b.z - a.z) * u,
    rotY: Math.atan2(tx / len, tz / len),
  }
}

/* ---------------------------------------------------------------- */
/* Accent lights for the scene (position, colour, intensity)         */
/* ---------------------------------------------------------------- */

export const STREET_LIGHTS = [
  { position: [0, 3.8, 0], color: '#ffca7a', intensity: 150, distance: 36 }, // under the tree
  { position: [GATE_SITE.x, 4.4, GATE_SITE.z], color: '#ff6fb5', intensity: 72, distance: 24 },
  { position: [5.9, 4.6, 21.8], color: '#ffb86b', intensity: 88, distance: 27 }, // lower lane between Spark & Sport
  { position: [15.2, 4.8, 3.4], color: '#7fe3ff', intensity: 78, distance: 26 }, // plaza east lane by Studio
  { position: [-16.6, 4.8, 0.6], color: '#b88cff', intensity: 86, distance: 26 }, // Arcade forecourt
  { position: [3.4, 7.4, -26.2], color: '#9b8bff', intensity: 72, distance: 27 }, // upper square
  { position: [POND.x, 3.6, POND.z], color: '#8fd4ff', intensity: 62, distance: 25 }, // frozen pond + aurora star
  { position: [KIOSKS[0].x, 3.1, KIOSKS[0].z], color: '#ff8fc4', intensity: 34, distance: 12 },
  { position: [KIOSKS[1].x, 3.1, KIOSKS[1].z], color: '#ffb066', intensity: 34, distance: 12 },
  { position: [KIOSKS[2].x, 3.3, KIOSKS[2].z - 0.6], color: '#ff9d6b', intensity: 36, distance: 13 },
]

/* ---------------------------------------------------------------- */
/* Derived asset manifest                                            */
/* ---------------------------------------------------------------- */

export const ALL_PLACEMENTS = [
  { model: TREE.model },
  { model: GATEWAY.model },
  ...STOREFRONTS,
  ...LAMPS,
  ...DECOR,
  ...BUILDINGS,
  ...TOWERS,
  ...RIDGES,
  ...FOREST,
  ...VEHICLES,
]

export const ASSET_URLS = [...new Set(ALL_PLACEMENTS.map((p) => modelUrl(p.model)))]
