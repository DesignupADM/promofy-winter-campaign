import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { POND } from '../data/village'

/** Shared 2D value-noise helpers for the GPU atmosphere shaders. */
const NOISE = /* glsl */ `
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
      p = p * 2.03 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
  }
`

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/** GPU shimmer over the frozen pond: drifting aurora reflections, skate streaks and ice glints. */
export function PondShimmer() {
  const matRef = useRef(null)
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float edge = 1.0 - smoothstep(0.58, 1.0, r);
        vec2 p = vUv * vec2(5.0, 4.2);
        float n = fbm(p + vec2(uTime * 0.045, -uTime * 0.03));
        float n2 = fbm(p * 1.9 - vec2(uTime * 0.07, uTime * 0.02));
        float streak = pow(smoothstep(0.35, 0.85, 0.5 + 0.5 * sin(vUv.x * 26.0 + n * 9.0 + uTime * 0.35)), 4.0);
        float glint = pow(smoothstep(0.7, 1.0, vnoise(vUv * vec2(96.0, 28.0) + vec2(uTime * 0.55, 0.0))), 3.0) * (0.35 + 0.65 * n2);
        float aurora = smoothstep(0.42, 0.9, fbm(p * 0.7 + vec2(-uTime * 0.02, uTime * 0.025)));
        vec3 col = mix(vec3(0.35, 0.72, 1.0), vec3(0.62, 0.52, 1.0), aurora * 0.7);
        col = mix(col, vec3(0.78, 0.96, 1.0), clamp(streak * 0.65 + glint, 0.0, 1.0));
        float a = (streak * 0.17 + glint * 0.55 + aurora * 0.09) * edge;
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  }), [uniforms])

  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime
  })

  return (
    <mesh
      ref={matRef}
      material={material}
      position={[POND.x, -0.595, POND.z]}
      rotation={[-Math.PI / 2, 0, 0]}
      scale={[POND.iceRx * 0.95, POND.iceRz * 0.95, 1]}
      renderOrder={2}
    >
      <circleGeometry args={[1, 64]} />
    </mesh>
  )
}

/** Low drifting ground mist rendered in one fragment shader across the village floor. */
export function SnowMist() {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = (vUv - 0.5) * vec2(170.0, 160.0);
        p += vec2(4.0, 2.0);
        float t = uTime * 0.55;
        float warp = fbm(p * 0.028 + vec2(t * 0.03, t * 0.012));
        float body = fbm(p * 0.062 + vec2(warp * 1.5, -t * 0.018) + vec2(3.7, 9.1));
        float wisp = smoothstep(0.5, 0.82, body + warp * 0.28);
        float detail = fbm(p * 0.17 - vec2(t * 0.035, 0.0));
        float a = wisp * (0.45 + 0.55 * detail) * 0.1;
        // thin out near the outer rim so the plane never shows a hard edge
        float rim = 1.0 - smoothstep(0.36, 0.5, length(vUv - 0.5));
        gl_FragColor = vec4(vec3(0.74, 0.7, 1.0), a * rim);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  }), [uniforms])

  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime
  })

  return (
    <mesh material={material} position={[4, 0.55, 6]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[172, 162]} />
    </mesh>
  )
}
