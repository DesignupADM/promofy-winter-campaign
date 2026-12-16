import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { glowTexture, mulberry32 } from './textures'

const skyVertex = /* glsl */ `
  varying vec3 vPos;
  void main() {
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const skyFragment = /* glsl */ `
  uniform float uTime;
  varying vec3 vPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.02 + vec2(11.3, 7.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vPos);
    float h = d.y;
    vec3 top = vec3(0.016, 0.007, 0.060);
    vec3 upper = vec3(0.070, 0.030, 0.210);
    vec3 mid = vec3(0.195, 0.068, 0.410);
    vec3 horizon = vec3(0.360, 0.130, 0.500);
    vec3 col = mix(horizon, mid, smoothstep(-0.02, 0.15, h));
    col = mix(col, upper, smoothstep(0.12, 0.42, h));
    col = mix(col, top, smoothstep(0.36, 0.86, h));
    // magenta + warm city glow hugging the horizon
    float band = max(0.0, 1.0 - abs(h + 0.03));
    col += vec3(0.40, 0.11, 0.33) * pow(band, 7.0) * 0.55;
    col += vec3(0.34, 0.15, 0.035) * pow(band, 15.0) * 0.65;

    // GPU aurora borealis - curtains of teal / indigo / rose drifting over the northern hills
    float az = atan(d.x, -d.z);             // 0 = north, ±π = south
    float north = 1.0 - smoothstep(0.7, 2.8, abs(az));
    float t = uTime * 0.022;
    float warp = fbm(vec2(az * 2.1 + t * 1.5, t * 0.8 + 1.7));
    float e = (h - 0.012) + (warp - 0.5) * 0.2;
    float bandLow = smoothstep(-0.025, 0.085, e) * (1.0 - smoothstep(0.2, 0.55, e));
    float wave = sin(az * 3.8 + warp * 6.0 + t * 3.0) * 0.5 + 0.5;
    float wave2 = sin(az * 8.5 - warp * 8.5 - t * 2.4) * 0.5 + 0.5;
    float curtains = pow(wave, 1.35) * (0.42 + 0.58 * wave2);
    float rays = 0.62 + 0.38 * sin(az * 37.0 + warp * 26.0 + uTime * 0.22);
    float a = bandLow * north * curtains * rays;
    vec3 aCol = mix(vec3(0.14, 0.95, 0.7), vec3(0.42, 0.4, 1.0), smoothstep(0.02, 0.34, e));
    aCol = mix(aCol, vec3(0.95, 0.36, 0.74), smoothstep(0.55, 0.95, warp) * 0.55);
    col += aCol * a * 2.0;

    gl_FragColor = vec4(col, 1.0);
  }
`

const starVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute vec3 aColor;
  attribute float aPhase;
  attribute float aSize;
  varying vec3 vColor;
  varying float vTw;
  void main() {
    vColor = aColor;
    float tw = 0.55 + 0.45 * sin(uTime * (0.7 + fract(aPhase * 3.7) * 1.5) + aPhase * 6.2831);
    vTw = tw;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (0.7 + 0.55 * tw) * uPixelRatio;
  }
`

const starFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vTw;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = 1.0 - smoothstep(0.02, 0.5, d);
    float a = core * core * (0.3 + 0.7 * vTw);
    gl_FragColor = vec4(vColor * (0.7 + 0.6 * vTw), a);
  }
`

/** Gradient night-sky dome with a GPU aurora, twinkling stars and a haloed moon. */
export default function Sky() {
  const dpr = useThree((s) => s.viewport.dpr)
  const glow = useMemo(() => glowTexture(), [])
  const skyUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const starUniforms = useMemo(() => ({ uTime: { value: 0 }, uPixelRatio: { value: 1 } }), [])
  const skyRef = useRef(null)

  // Real material instances so our uniform objects keep their references (R3F copies
  // uniforms passed through JSX, which would freeze uTime).
  const skyMaterial = useMemo(() => new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  }), [skyUniforms])

  const starMaterial = useMemo(() => new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: starVertex,
    fragmentShader: starFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  }), [starUniforms])

  useEffect(() => () => {
    skyMaterial.dispose()
    starMaterial.dispose()
  }, [skyMaterial, starMaterial])

  const starGeometry = useMemo(() => {
    const rnd = mulberry32(99)
    const count = 1100
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const phase = new Float32Array(count)
    const size = new Float32Array(count)
    const palette = ['#e6ddff', '#ffffff', '#bcd4ff', '#ffe6c4', '#d9b8ff', '#a8f0ff'].map((c) => new THREE.Color(c))
    let i = 0
    while (i < count) {
      const v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1)
      if (v.lengthSq() > 1 || v.y < 0.06) continue
      v.normalize().multiplyScalar(250)
      pos.set([v.x, v.y, v.z], i * 3)
      const c = palette[(rnd() * palette.length) | 0]
      col.set([c.r, c.g, c.b], i * 3)
      phase[i] = rnd()
      size[i] = rnd() < 0.08 ? 3.4 + rnd() * 1.8 : 1.0 + rnd() * 1.9
      i++
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return g
  }, [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    skyUniforms.uTime.value = t
    starUniforms.uTime.value = t
    starUniforms.uPixelRatio.value = dpr
  })

  return (
    <group>
      <mesh ref={skyRef} material={skyMaterial} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[275, 48, 26]} />
      </mesh>
      <points geometry={starGeometry} material={starMaterial} frustumCulled={false} renderOrder={-9} />
      <group position={[-104, 92, -168]}>
        <mesh>
          <circleGeometry args={[8.2, 40]} />
          <meshBasicMaterial color="#fbf0d8" fog={false} />
        </mesh>
        <sprite scale={[58, 58, 1]}>
          <spriteMaterial
            map={glow}
            color="#ffc670"
            transparent
            opacity={0.42}
            depthWrite={false}
            fog={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      </group>
    </group>
  )
}
