import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { glowTexture, mulberry32 } from './textures'

const BOX = { x0: -38, x1: 38, z0: -44, z1: 56, h: 36 }

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uScale;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aSize;
  varying float vAlpha;
  void main() {
    // loop each flake down through the valley, wrapping back to the top
    float fall = mod(position.y - uTime * aSpeed, ${BOX.h}.0);
    vec3 p = vec3(position.x, fall, position.z);
    // wind sway (GPU-side, zero CPU per frame)
    p.x += sin(uTime * 0.55 + aPhase + position.y * 0.35) * 1.5 + sin(uTime * 0.17 + aPhase * 1.7) * 2.2;
    p.z += cos(uTime * 0.43 + aPhase * 1.3) * 1.15;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(1.0, -mv.z);
    gl_PointSize = clamp(aSize * uScale / dist, 1.2, 46.0);
    vAlpha = smoothstep(0.0, 1.8, fall) * (1.0 - smoothstep(${BOX.h - 4}.0, ${BOX.h}.0, fall))
           * smoothstep(0.6, 2.2, dist) * (1.0 - smoothstep(48.0, 115.0, dist));
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float a = texture2D(uMap, gl_PointCoord).a * uOpacity * vAlpha;
    if (a < 0.012) discard;
    gl_FragColor = vec4(uColor, a);
  }
`

/**
 * Drifting lavender snowfall rendered entirely on the GPU: one static buffer of
 * flake seeds, a vertex shader that loops them down through the valley with
 * wind sway and distance fade. Zero per-frame CPU work.
 */
export default function Snowfall({ enabled }) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)

  const { geometry, material } = useMemo(() => {
    const count = typeof window !== 'undefined' && window.innerWidth < 760 ? 2000 : 4600
    const rnd = mulberry32(20251225)
    const pos = new Float32Array(count * 3)
    const speed = new Float32Array(count)
    const phase = new Float32Array(count)
    const size = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = BOX.x0 + rnd() * (BOX.x1 - BOX.x0)
      pos[i * 3 + 1] = rnd() * BOX.h
      pos[i * 3 + 2] = BOX.z0 + rnd() * (BOX.z1 - BOX.z0)
      speed[i] = 1.15 + rnd() * 1.95
      phase[i] = rnd() * Math.PI * 2
      // a few big close flakes, many small ones
      size[i] = rnd() < 0.1 ? 0.2 + rnd() * 0.09 : 0.075 + rnd() * 0.1
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    // Built as a real material instance so our uniform objects stay referenced
    // (JSX <shaderMaterial uniforms={...}> copies them and breaks live updates).
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 1100 },
        uMap: { value: glowTexture() },
        uColor: { value: new THREE.Color('#f3edff') },
        uOpacity: { value: 0.82 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      fog: false,
    })
    return { geometry: g, material: m }
  }, [])

  useEffect(() => () => {
    geometry.dispose()
    material.dispose()
  }, [geometry, material])

  useFrame((state) => {
    const u = material.uniforms
    u.uTime.value = state.clock.elapsedTime
    // world-space flake size → device pixels for the current canvas height / fov
    const fov = (camera.fov * Math.PI) / 180
    u.uScale.value = gl.domElement.height / (2 * Math.tan(fov / 2))
  })

  if (!enabled) return null

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />
}
