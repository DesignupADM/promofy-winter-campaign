import { CatmullRomCurve3, Vector3, MathUtils } from 'three'
import { groundY, streetAt, streetAtZ, smoothstep } from '../data/village.js'

export const ROUNDABOUT = { x: 2.4, z: -28, r: 2.95 }

function drivingLine() {
  const points = []
  const start = streetAtZ(52.4)
  const end = streetAtZ(-23)
  const steps = Math.ceil((end.s - start.s) / 2)
  // Work in the road's local frame so each turn joins both lanes tangentially.
  function add(frame, side, forward = 0, center = frame) {
    const x = center.x + frame.rx * side + frame.tx * forward
    const z = center.z + frame.rz * side + frame.tz * forward
    points.push(new Vector3(x, groundY(x, z) + 0.095, z))
  }
  function lane(i, direction) {
    const p = streetAt(MathUtils.lerp(start.s, end.s, i / steps))
    add(p, direction * (1.5 + 0.45 * (1 - smoothstep(0, 6, p.s - start.s))))
  }
  for (let i = 0; i <= steps; i++) lane(i, 1)
  const r = ROUNDABOUT.r
  add(end, r, -3.4, ROUNDABOUT)
  for (let i = 0; i <= 8; i++) {
    const angle = Math.PI * i / 8
    add(end, r * Math.cos(angle), r * Math.sin(angle), ROUNDABOUT)
  }
  add(end, -2.35, -2.8, ROUNDABOUT)
  for (let i = steps; i >= 0; i--) lane(i, -1)
  for (let i = 1; i < 8; i++) {
    const angle = Math.PI * i / 8
    add(start, -1.95 * Math.cos(angle), -2.05 * Math.sin(angle))
  }
  const curve = new CatmullRomCurve3(points, true)
  curve.arcLengthDivisions = 4096
  return curve
}

// Bake the steering, suspension and speed profile once for all three vehicles.
function buildTrafficLoop() {
  const curve = drivingLine()
  const count = 1536
  const spacing = curve.getLength() / count
  const raw = curve.getSpacedPoints(count)
  const wrap = i => (i + count) % count
  const radius = Math.round(1.25 / spacing)
  const samples = Array.from({ length: count }, (_, i) => {
    // Smooth over the wheelbase to avoid a steering kick at spline joins.
    const point = new Vector3()
    for (let k = -radius; k <= radius; k++) {
      point.addScaledVector(raw[wrap(i + k)], radius + 1 - Math.abs(k))
    }
    point.divideScalar((radius + 1) ** 2)
    const rear = raw[wrap(i - radius)]
    const front = raw[wrap(i + radius)]
    const direction = front.clone().sub(rear).normalize()
    point.y = (front.y + rear.y) / 2
    const yaw = Math.atan2(direction.x, direction.z)
    const dz = Math.sin(yaw) * 0.8
    const bank = Math.atan2(groundY(point.x, point.z - dz) - groundY(point.x, point.z + dz), 1.6)
    return { point, direction, bank }
  })

  const bends = samples.map(({ direction }, i) => {
    const before = samples[wrap(i - radius)].direction
    const after = samples[wrap(i + radius)].direction
    const turn = (before.z * after.x - before.x * after.z) / (2 * radius * spacing)
    return { turn, speed: MathUtils.lerp(3.2, 1.45, smoothstep(0.06, 0.42, Math.abs(turn))) }
  })
  // Look ahead through a weighted window: brake before a bend and ease back
  // up to cruising speed as the rear axle clears it.
  const lead = Math.round(radius / 2)
  const windowSize = Math.round(4.6 / spacing)
  for (const [i, sample] of samples.entries()) {
    let speed = 0
    for (let k = -windowSize; k <= windowSize; k++) {
      speed += bends[wrap(i + lead + k)].speed * (windowSize + 1 - Math.abs(k))
    }
    sample.speed = speed / (windowSize + 1) ** 2
    sample.bank += bends[i].turn * sample.speed ** 2 * 0.009
  }
  let duration = 0
  for (const [i, sample] of samples.entries()) {
    const next = samples[wrap(i + 1)]
    sample.time = duration
    sample.brake = smoothstep(0.06, 0.55, sample.speed - samples[wrap(i + radius)].speed)
    duration += 2 * sample.point.distanceTo(next.point) / (sample.speed + next.speed)
  }
  return { samples, duration }
}

export const TRAFFIC = buildTrafficLoop()

// Interpolate direction vectors across ±π and the lap seam without allocating per frame.
export function driveVehicle(group, seconds) {
  const { samples, duration } = TRAFFIC
  const t = seconds % duration
  let lo = 0, hi = samples.length
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (samples[mid].time <= t) lo = mid
    else hi = mid
  }
  const a = samples[lo]
  const b = samples[hi] ?? samples[0]
  const u = (t - a.time) / ((b.time || duration) - a.time)
  group.position.lerpVectors(a.point, b.point, u)
  const x = MathUtils.lerp(a.direction.x, b.direction.x, u)
  const y = MathUtils.lerp(a.direction.y, b.direction.y, u)
  const z = MathUtils.lerp(a.direction.z, b.direction.z, u)
  group.rotation.set(-Math.atan2(y, Math.hypot(x, z)), Math.atan2(x, z), MathUtils.lerp(a.bank, b.bank, u), 'YXZ')
  return MathUtils.lerp(a.brake, b.brake, u)
}
