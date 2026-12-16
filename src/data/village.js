// Promofy - Winter Village on Fir Hill
// Shared map geometry (no three.js dependency) used by the UI data, the scene
// layout and the camera paths.
//
// World axes: +X east, +Z south (towards the overview camera), +Y up.
// The village is built along one winding high street that climbs from the
// southern gate, brushes the east rim of the tree plaza and climbs to an upper
// terrace. Land rises into snowy hills all around - softest on the south-east
// side so the overview camera keeps a clear view down the lane.

export const PLAZA = { x: 0, z: 0, r: 13.4 }
export const TERRACE_Y = 2.6
export const POND = { x: -26.5, z: 31, r: 7.2, iceRx: 8.3, iceRz: 9.3 }

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/* ------------------------------------------------------------------ */
/* Terrain                                                             */
/* ------------------------------------------------------------------ */

/** Ground elevation at any world (x, z). */
export function groundY(x, z) {
  // upper terrace: flat lower village south of z ≈ -13.5, climbs to +2.6 by z ≈ -22
  let y = smoothstep(-13.5, -22, z) * TERRACE_Y
  // hillside rising behind the upper terrace
  y += smoothstep(-42, -74, z) * 9.5

  // outer bowl of snowy hills, kept low on the south-east (overview camera) side
  const r = Math.hypot(x, z * 0.94)
  const ang = Math.atan2(x, -z) // 0 = north, +π/2 = east
  const camDir = Math.cos(ang - 2.1) // 1 towards the overview camera (SE)
  const camSide = smoothstep(0.12, 0.92, camDir)
  const start = 40 + 15 * camSide
  const t = smoothstep(start, start + 54, r)
  const ridge = 0.84 + 0.18 * Math.sin(ang * 3 + 0.6) + 0.12 * Math.sin(ang * 5 - 1.2)
  y += t * t * 25 * ridge * (1 - 0.64 * camSide)

  // gentle rolling drifts outside the flat village core
  const drift = smoothstep(41, 52, r)
  y += drift * (0.6 * Math.sin(x * 0.17 + 0.7) * Math.cos(z * 0.15 - 0.4) + 0.32 * Math.sin((x - z) * 0.11 + 1.3))

  // frozen pond basin in the south-west
  const pd = Math.hypot(x - POND.x, (z - POND.z) * 1.12)
  y -= smoothstep(POND.r + 4.2, POND.r - 1.2, pd) * 0.95
  return y
}

/* ------------------------------------------------------------------ */
/* The high street                                                     */
/* ------------------------------------------------------------------ */

/** Control points [x, z] from the southern approach up to the upper square. */
export const STREET_POINTS = [
  [16.5, 57.0],
  [12.8, 46.0],
  [8.6, 38.0],
  [6.4, 33.6], // festive gateway
  [5.6, 27.0],
  [6.2, 20.5],
  [9.4, 14.5],
  [13.6, 9.0],
  [16.2, 3.5],
  [16.6, -2.5],
  [15.0, -8.5],
  [12.2, -14.5],
  [9.0, -20.0],
  [5.8, -24.8],
  [3.2, -28.3], // upper square
]

export const STREET_HALF_WIDTH = 3.3

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t
  const t3 = t2 * t
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ]
}

export function sampleSpline(pts, perSeg = 24) {
  const out = []
  const n = pts.length
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(n - 1, i + 2)]
    for (let j = 0; j < perSeg; j++) out.push(cr(p0, p1, p2, p3, j / perSeg))
  }
  out.push(pts[n - 1].slice())
  return out
}

function withFrames(points) {
  const n = points.length
  let s = 0
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)]
    const b = points[Math.min(n - 1, i + 1)]
    let tx = b.x - a.x
    let tz = b.z - a.z
    const len = Math.hypot(tx, tz) || 1
    tx /= len
    tz /= len
    if (i > 0) s += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z)
    return {
      x: p.x,
      z: p.z,
      y: groundY(p.x, p.z),
      tx,
      tz,
      // right-hand side of the travel direction (heading north → +X)
      rx: -tz,
      rz: tx,
      s,
    }
  })
}

/** Resample a dense [x, z] polyline at a fixed spacing, with frames + ground height. */
export function resamplePath(dense, spacing) {
  const cum = [0]
  for (let i = 1; i < dense.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]))
  }
  const total = cum[cum.length - 1]
  const count = Math.max(2, Math.round(total / spacing) + 1)
  const pts = []
  let j = 0
  for (let i = 0; i < count; i++) {
    const target = (i / (count - 1)) * total
    while (j < cum.length - 2 && cum[j + 1] < target) j++
    const seg = cum[j + 1] - cum[j] || 1
    const u = clamp((target - cum[j]) / seg, 0, 1)
    pts.push({
      x: dense[j][0] + (dense[j + 1][0] - dense[j][0]) * u,
      z: dense[j][1] + (dense[j + 1][1] - dense[j][1]) * u,
    })
  }
  return withFrames(pts)
}

function buildStreet() {
  const dense = sampleSpline(STREET_POINTS, 26)
  const samples = resamplePath(dense, 0.85)
  return { samples, length: samples[samples.length - 1].s }
}

export const STREET = buildStreet()

/** Interpolated street frame at arclength s. */
export function streetAt(s) {
  const { samples } = STREET
  const sc = clamp(s, 0, STREET.length)
  const f = sc / 0.85
  const i = Math.min(samples.length - 2, Math.floor(f))
  const u = clamp(f - i, 0, 1)
  const a = samples[i]
  const b = samples[i + 1]
  const lerp = (k) => a[k] + (b[k] - a[k]) * u
  const tx = lerp('tx')
  const tz = lerp('tz')
  const l = Math.hypot(tx, tz) || 1
  return {
    x: lerp('x'), z: lerp('z'), y: a.y + (b.y - a.y) * u,
    tx: tx / l, tz: tz / l, rx: -tz / l, rz: tx / l,
    s: a.s + (b.s - a.s) * u,
  }
}

/** Project a world point onto the street. Returns { s, dist, point }. */
export function nearestStreet(x, z) {
  let best = null
  for (const p of STREET.samples) {
    const d = Math.hypot(p.x - x, p.z - z)
    if (!best || d < best.dist) best = { s: p.s, dist: d, point: p }
  }
  return best
}

/** Street sample for a given world z (z decreases monotonically along the lane). */
export function streetAtZ(z) {
  const { samples } = STREET
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i]
    const b = samples[i + 1]
    if ((a.z >= z && b.z <= z) || (a.z <= z && b.z >= z)) {
      const u = (z - a.z) / (b.z - a.z || 1)
      return streetAt(a.s + (b.s - a.s) * u)
    }
  }
  return samples[0]
}

/** A point offset sideways from the street at height z (`side` +1 = right of travel/north). */
export function streetSideAtZ(z, side, extra = 0) {
  const p = streetAtZ(z)
  const off = side * (STREET_HALF_WIDTH + extra)
  return { ...p, x: p.x + p.rx * off, z: p.z + p.rz * off }
}

/* ------------------------------------------------------------------ */
/* Building sites                                                      */
/* ------------------------------------------------------------------ */

/**
 * Each site is the model's footprint centre, the point its facade should look
 * at, the depth of its facade from that centre, and the arrival camera set-up.
 */
const RAW_SITES = {
  spark:   { x: 16.9,  z: 25.8,  look: [4.0, 25.0],  w: 12.7, front: 5.32, cam: [0.2, 25.8],  camH: 8.2 },
  sport:   { x: -6.2,  z: 24.5,  look: [6.0, 25.0],  w: 13.4, front: 6.77, cam: [10.8, 12.6], camH: 8.2 },
  studio:  { x: 25.6,  z: 6.0,   look: [2.0, 4.0],   w: 12.7, front: 5.33, cam: [6.4, 6.2],   camH: 8.2 },
  arcade:  { x: -24.5, z: 0.5,   look: [2.0, 1.0],   w: 12.7, front: 5.33, cam: [-5.8, 2.9],  camH: 8.2 },
  jackpot: { x: -11.0, z: -28.6, look: [2.0, -27.0], w: 12.0, front: 5.16, cam: [9.2, -27.3], camH: 8.2 },
  ai:      { x: 6.2,   z: -37.2, look: [5.0, -22.0], w: 12.7, front: 5.33, cam: [5.9, -18.4], camH: 12.8 },
}

function resolveSite(site) {
  const dx = site.look[0] - site.x
  const dz = site.look[1] - site.z
  const l = Math.hypot(dx, dz) || 1
  const fx = dx / l
  const fz = dz / l
  const rotY = Math.atan2(fx, fz)
  const y = groundY(site.x, site.z)
  const facade = [site.x + fx * site.front, site.z + fz * site.front]
  return { ...site, fx, fz, rotY, y, facade }
}

export const SITES = Object.fromEntries(
  Object.entries(RAW_SITES).map(([id, site]) => [id, resolveSite(site)])
)

// Keep the orbit pivot on the building. Screen composition is handled by CameraRig.
export function storefrontView(id) {
  const { cam: [x, z], camH, y, facade, fx, fz, front } = SITES[id]
  const pos = [x, groundY(x, z) + camH, z]
  const poi = [facade[0] - fx * front * 0.35, y + (id === 'jackpot' ? 5.2 : 4.5), facade[1] - fz * front * 0.35]
  const distance = Math.hypot(x - poi[0], pos[1] - poi[1], z - poi[2])
  return {
    pos, poi,
    minDistance: distance * 0.74,
    maxDistance: distance * 1.16,
    station: nearestStreet(x, z).s,
  }
}

/** The festive gateway sits across the lane at the southern entrance. */
function resolveGateway() {
  const g = streetAtZ(33.6)
  // face arriving visitors (towards the south approach) while squaring up to the lane
  return { x: g.x, z: g.z, y: groundY(g.x, g.z), rotY: Math.atan2(-g.tx, -g.tz), station: g.s }
}
export const GATEWAY = resolveGateway()

/** Upper terrace square in front of the AI Lab, where the lane ends. */
export const UPPER_SQUARE = { x: 3.0, z: -28.3, r: 6.6, y: TERRACE_Y, station: STREET.length }
