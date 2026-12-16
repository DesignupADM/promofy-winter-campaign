import { CatmullRomCurve3, LinearInterpolant, Matrix4, Quaternion, Vector3 } from 'three'

const vector = (point) => new Vector3(...point)

// Sample position and target together so corresponding waypoints stay in sync.
// Weight turns in the timing curve to slow down when a facade swings into view.
export function flight({ pos, tgt }) {
  const path = new CatmullRomCurve3(pos.map(vector))
  const aim = new CatmullRomCurve3(tgt.map(vector))
  const matrix = new Matrix4()
  const up = new Vector3(0, 1, 0)
  const previous = new Quaternion()
  const rotation = new Quaternion()
  const last = new Vector3()
  const times = []
  const parameters = []
  const samples = Math.max(160, pos.length * 24)
  let length = 0
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const point = path.getPoint(t)
    rotation.setFromRotationMatrix(matrix.lookAt(point, aim.getPoint(t), up))
    if (i) length += Math.hypot(point.distanceTo(last), 16 * rotation.angleTo(previous))
    times.push(length)
    parameters.push(t)
    previous.copy(rotation)
    last.copy(point)
  }
  const clock = new LinearInterpolant(times, parameters, 1)
  return {
    path, aim,
    parameter: (progress) => clock.evaluate(progress * length)[0],
  }
}
