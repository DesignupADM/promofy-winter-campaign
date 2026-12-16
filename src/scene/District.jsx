import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { DESTINATIONS, DEST_BY_ID, PLAZA_R } from '../data/district'
import {
  TERRACE_Y, POND, UPPER_SQUARE, SITES, GATEWAY as GATE_SITE, STREET, STREET_HALF_WIDTH,
  groundY, streetAt, nearestStreet, smoothstep, clamp,
} from '../data/village'
import {
  glowTexture, labelTexture, laneTexture, iceTexture, plazaTexture, snowTexture, mulberry32,
} from './textures'
import {
  ASSET_URLS, TREE, GATEWAY, STOREFRONTS, LAMPS, DECOR, BUILDINGS, TOWERS, RIDGES, PLINTHS, DRIFTS,
  STRING_LIGHTS, TRAFFIC, VEHICLES, pointOnLoop, KIOSKS, STAR, ARCH,
} from './layout'
import { loadModel, modelUrl } from './models'
import InstancedForest from './InstancedForest'
import { PondShimmer, SnowMist } from './Atmosphere'

const POOL_GEO = new THREE.PlaneGeometry(1, 1)
const PLINTH_GEO = new THREE.BoxGeometry(1, 1, 1)
const PLINTH_MAT = new THREE.MeshStandardMaterial({ color: '#3b2b7c', roughness: 0.84, metalness: 0.04 })
const STORE_DESTS = DESTINATIONS.filter((d) => d.model)

/* ------------------------------------------------------------------ */
/* Asset library: loads every GLB once, reports progress.              */
/* ------------------------------------------------------------------ */

function useModelLibrary(urls, onProgress) {
  const [state, setState] = useState(() => ({ lib: {}, settled: 0 }))
  const progressRef = useRef(onProgress)
  progressRef.current = onProgress

  useEffect(() => {
    let alive = true
    const lib = {}
    let settled = 0
    progressRef.current?.(0)
    for (const url of urls) {
      loadModel(url).then(
        (entry) => {
          if (!alive) return
          lib[url] = entry
          settled++
          setState({ lib: { ...lib }, settled })
          progressRef.current?.(settled / urls.length)
        },
        (err) => {
          console.warn(`[district] ${url} skipped (${err?.message || err})`)
          if (!alive) return
          settled++
          setState((s) => ({ lib: s.lib, settled }))
          progressRef.current?.(settled / urls.length)
        }
      )
    }
    return () => { alive = false }
  }, [urls])

  return { ...state, total: urls.length }
}

/* ------------------------------------------------------------------ */
/* GLB placement (clones share geometry + materials with the library)  */
/* ------------------------------------------------------------------ */

function Model({ lib, name, position, rotY = 0, height, scale, anchor = 'base', castShadow = true, receiveShadow = true }) {
  const entry = lib[modelUrl(name)]
  const wrapper = useMemo(() => {
    if (!entry) return null
    const inner = entry.scene.clone(true)
    inner.position.set(-entry.center.x, anchor === 'center' ? -entry.center.y : -entry.minY, -entry.center.z)
    inner.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = castShadow
        o.receiveShadow = receiveShadow
      }
    })
    const g = new THREE.Group()
    g.add(inner)
    g.scale.setScalar(height ? height / entry.size.y : scale ?? 1)
    return g
  }, [entry, height, scale, anchor, castShadow, receiveShadow])

  if (!wrapper) return null
  return <primitive object={wrapper} position={position} rotation={[0, rotY, 0]} />
}

/* ------------------------------------------------------------------ */
/* Terrain: snowy hills, frozen pond, flagged lane, plaza + terrace    */
/* ------------------------------------------------------------------ */

function buildTerrainMesh() {
  const SIZE = 330
  const SEG = 170
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const y = groundY(x, z)
    pos.setY(i, y)
    uv.setXY(i, x / 9.5, z / 9.5)
    // tint the drifts: deep violet on the high ridges, cold blue in the pond basin
    const hill = smoothstep(1.5, 15, y)
    const r = Math.hypot(x, z)
    const pd = Math.hypot(x - POND.x, (z - POND.z) * 1.12)
    const basin = smoothstep(POND.r + 4.6, POND.r - 0.8, pd)
    const rim = smoothstep(95, 160, r) * 0.3
    colors[i * 3] = 1 - hill * 0.2 - basin * 0.32 - rim
    colors[i * 3 + 1] = 1 - hill * 0.22 - basin * 0.16 - rim * 1.05
    colors[i * 3 + 2] = 1 - hill * 0.02 - basin * 0.02 - rim * 0.45
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const tex = snowTexture()
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.95, metalness: 0 })
  )
  mesh.receiveShadow = true
  return mesh
}

function buildLaneMesh() {
  const { samples } = STREET
  const TILE = 8.5
  const pos = []
  const uv = []
  const idx = []
  samples.forEach((p, i) => {
    for (const c of [-1, 0, 1]) {
      const off = c * STREET_HALF_WIDTH
      const x = p.x + p.rx * off
      const z = p.z + p.rz * off
      pos.push(x, groundY(x, z) + 0.085, z)
      uv.push(p.s / TILE, (c + 1) / 2)
    }
    if (i < samples.length - 1) {
      const k = i * 3
      // (left, centre, right) → (left, centre, right) of the next sample, facing up
      idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4)
    }
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const tex = laneTexture()
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.78, metalness: 0,
      emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.24,
    })
  )
  mesh.receiveShadow = true
  return mesh
}

function buildEnvironment() {
  const group = new THREE.Group()

  // rolling snowy terrain
  group.add(buildTerrainMesh())

  // frozen pond tucked into its basin
  const iceTex = iceTexture()
  const ice = new THREE.Mesh(
    new THREE.CircleGeometry(POND.iceRx, 56),
    new THREE.MeshStandardMaterial({
      map: iceTex, roughness: 0.16, metalness: 0.25,
      emissive: '#a9c8ff', emissiveMap: iceTex, emissiveIntensity: 0.2,
    })
  )
  ice.rotation.x = -Math.PI / 2
  ice.scale.set(1, POND.iceRz / POND.iceRx, 1)
  ice.position.set(POND.x, -0.62, POND.z)
  ice.receiveShadow = true
  group.add(ice)

  // frosted plaza disc + gold rim under the tree
  const plazaTex = plazaTexture()
  const sideMat = new THREE.MeshStandardMaterial({ color: '#3a2180', roughness: 0.55, metalness: 0.25 })
  const topMat = new THREE.MeshStandardMaterial({
    map: plazaTex,
    roughness: 0.62,
    metalness: 0.05,
    emissive: '#ffffff',
    emissiveMap: plazaTex,
    emissiveIntensity: 0.1,
  })
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(PLAZA_R, PLAZA_R + 0.28, 0.14, 96), [sideMat, topMat, sideMat])
  plaza.position.y = 0.05
  plaza.receiveShadow = true
  group.add(plaza)

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffcc5c', roughness: 0.3, metalness: 0.75, emissive: '#a16207', emissiveIntensity: 0.55,
  })
  const rim = new THREE.Mesh(new THREE.TorusGeometry(PLAZA_R + 0.04, 0.1, 10, 120), goldMat)
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.1
  group.add(rim)

  // cobbled upper square on the terrace in front of the AI Lab (slightly deeper tone so it doesn't blow out)
  const squareTop = new THREE.MeshStandardMaterial({
    map: plazaTex,
    color: '#bfb0ea',
    roughness: 0.66,
    metalness: 0.05,
    emissive: '#ffffff',
    emissiveMap: plazaTex,
    emissiveIntensity: 0.05,
  })
  const square = new THREE.Mesh(new THREE.CylinderGeometry(UPPER_SQUARE.r, UPPER_SQUARE.r + 0.22, 0.18, 64), [sideMat, squareTop, sideMat])
  square.position.set(UPPER_SQUARE.x, TERRACE_Y + 0.01, UPPER_SQUARE.z)
  square.receiveShadow = true
  group.add(square)
  const squareRim = new THREE.Mesh(new THREE.TorusGeometry(UPPER_SQUARE.r + 0.02, 0.085, 10, 96), goldMat)
  squareRim.rotation.x = Math.PI / 2
  squareRim.position.set(UPPER_SQUARE.x, TERRACE_Y + 0.11, UPPER_SQUARE.z)
  group.add(squareRim)

  // the winding high street
  group.add(buildLaneMesh())

  return group
}

function Environment() {
  const env = useMemo(buildEnvironment, [])
  return <primitive object={env} />
}

/** Low stone plinths under every building so nothing floats on the hillside. */
function Plinths() {
  return (
    <group>
      {PLINTHS.map((p, i) => (
        <mesh
          key={i}
          geometry={PLINTH_GEO}
          material={PLINTH_MAT}
          position={[p.position[0], p.base + 0.04 - p.depth / 2, p.position[2]]}
          rotation={[0, p.rotY, 0]}
          scale={[p.w, p.depth, p.d]}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  )
}

const DRIFT_GEO = new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2)

/** Rounded snow drifts at the village edge (real relief the flat plane can't give). */
function Drifts() {
  const mat = useMemo(() => {
    const tex = snowTexture()
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(1.6, 1.2)
    return new THREE.MeshStandardMaterial({ map: tex, color: '#f1ebff', roughness: 0.94, metalness: 0 })
  }, [])
  return (
    <group>
      {DRIFTS.map((d, i) => (
        <mesh
          key={i}
          geometry={DRIFT_GEO}
          material={mat}
          position={[d.x, d.y, d.z]}
          rotation={[0, d.rot, 0]}
          scale={[d.rx, d.h, d.rz]}
          receiveShadow
        />
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Soft additive light pools                                           */
/* ------------------------------------------------------------------ */

function Pool({ x, z, y, angle = 0, w, d, color, opacity }) {
  return (
    <group position={[x, y, z]} rotation={[0, angle, 0]}>
      <mesh geometry={POOL_GEO} rotation={[-Math.PI / 2, 0, 0]} scale={[w, d, 1]}>
        <meshBasicMaterial
          map={glowTexture()}
          color={color}
          transparent
          opacity={opacity}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

function GlowPools({ hoveredId }) {
  return (
    <group>
      {/* warm halo under the plaza tree */}
      <Pool x={0} z={0} y={0.165} w={27} d={27} color="#ffc45e" opacity={0.15} />

      {/* each storefront washes its accent onto the lane in front of it */}
      {STORE_DESTS.map((d) => {
        const s = SITES[d.id]
        const hot = hoveredId === d.id
        const cx = s.facade[0] + s.fx * 2.8
        const cz = s.facade[1] + s.fz * 2.8
        return (
          <Pool
            key={d.id}
            x={cx}
            z={cz}
            y={s.y + 0.165}
            angle={s.rotY + Math.PI}
            w={13.5}
            d={hot ? 8.3 : 7.4}
            color={d.accent}
            opacity={hot ? 0.46 : 0.27}
          />
        )
      })}

      {/* gateway + lamps */}
      <Pool x={GATE_SITE.x} z={GATE_SITE.z} y={0.115} angle={GATE_SITE.rotY} w={13} d={6} color="#ff6fb5" opacity={0.3} />
      <Pool x={GATE_SITE.x} z={GATE_SITE.z} y={0.118} angle={GATE_SITE.rotY} w={7} d={4} color="#ffc45e" opacity={0.22} />
      {LAMPS.map((l, i) => (
        <Pool key={i} x={l.position[0]} z={l.position[2]} y={l.position[1] + 0.135} w={5.2} d={5.2} color="#ffbf70" opacity={0.33} />
      ))}

      {/* market kiosks: warm pools spilling from their counters */}
      {KIOSKS.map((k, i) => (
        <Pool
          key={`kiosk-pool-${i}`}
          x={k.x + Math.sin(k.rotY) * 1.7}
          z={k.z + Math.cos(k.rotY) * 1.7}
          y={k.y + 0.035}
          angle={k.rotY + Math.PI}
          w={7}
          d={5.4}
          color={k.tint}
          opacity={0.34}
        />
      ))}

      {/* upper square, aurora star, promenade arch, frozen pond */}
      <Pool x={UPPER_SQUARE.x} z={UPPER_SQUARE.z - 0.4} y={TERRACE_Y + 0.115} w={17} d={13} color="#ffc45e" opacity={0.09} />
      <Pool x={ARCH.x} z={ARCH.z} y={ARCH.y + 0.075} angle={ARCH.rotY + Math.PI} w={10} d={5.6} color="#ff8fd0" opacity={0.18} />
      {/* frozen pond + aurora star on the ice */}
      <Pool x={POND.x} z={POND.z} y={-0.6} w={12} d={13} color="#6fd8ff" opacity={0.16} />
      <Pool x={STAR.x} z={STAR.z} y={STAR.y + 0.025} w={8.5} d={9.2} color="#ffe0a0" opacity={0.3} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Floating label markers                                              */
/* ------------------------------------------------------------------ */

function Marker({ dest, position, hovered }) {
  const ref = useRef(null)
  const label = useMemo(() => labelTexture(dest.short, dest.accent), [dest])
  const phase = useMemo(() => dest.id.length * 1.37, [dest.id])

  useFrame((state) => {
    const g = ref.current
    if (!g) return
    const t = state.clock.elapsedTime
    g.position.y = Math.sin(t * 1.7 + phase) * 0.22
    g.rotation.y = Math.sin(t * 0.8 + phase) * 0.12
  })

  return (
    <group position={position}>
      <group ref={ref}>
        <sprite position={[0, 0.62, 0]} scale={[4.3, 1.41, 1]}>
          <spriteMaterial map={label} transparent depthWrite={false} />
        </sprite>
        <mesh>
          <octahedronGeometry args={[0.32, 0]} />
          <meshStandardMaterial
            color={dest.accent}
            emissive={dest.accent}
            emissiveIntensity={hovered ? 2.4 : 1.2}
            roughness={0.3}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.32, 0]}>
          <torusGeometry args={[0.7, 0.045, 8, 32]} />
          <meshBasicMaterial color={dest.accent} transparent opacity={hovered ? 0.95 : 0.6} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Interactive heroes: the plaza tree + six storefronts                */
/* ------------------------------------------------------------------ */

function TreeHero({ lib, hovered, onSelect, onHover }) {
  const plaza = DEST_BY_ID.plaza
  const entry = lib[modelUrl(TREE.model)]
  const wrapper = useMemo(() => {
    if (!entry) return null
    const inner = entry.scene.clone(true)
    inner.position.set(-entry.center.x, -entry.minY, -entry.center.z)
    inner.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    const g = new THREE.Group()
    g.add(inner)
    g.scale.setScalar(TREE.height / entry.size.y)
    return g
  }, [entry])

  useEffect(() => {
    if (!hovered) return
    document.body.style.cursor = 'pointer'
    return () => { document.body.style.cursor = '' }
  }, [hovered])

  return (
    <group
      position={TREE.position}
      rotation={[0, TREE.rotY, 0]}
      onClick={(e) => { e.stopPropagation(); onSelect('plaza') }}
      onPointerOver={(e) => { e.stopPropagation(); onHover('plaza') }}
      onPointerOut={(e) => { e.stopPropagation(); onHover((h) => (h === 'plaza' ? null : h)) }}
    >
      {wrapper && <primitive object={wrapper} />}
      <Marker dest={plaza} position={[0, TREE.height + 0.95, 0]} hovered={hovered} />
    </group>
  )
}

function Storefront({ lib, placement, dest, hovered, onSelect, onHover }) {
  const outerRef = useRef(null)
  const hoverK = useRef(0)
  const entry = lib[modelUrl(placement.model)]

  const wrapper = useMemo(() => {
    if (!entry) return null
    const inner = entry.scene.clone(true)
    inner.position.set(-entry.center.x, -entry.minY, -entry.center.z)
    inner.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    const g = new THREE.Group()
    g.add(inner)
    g.scale.setScalar(placement.height / entry.size.y)
    return g
  }, [entry, placement.height])

  useFrame((_, delta) => {
    const g = outerRef.current
    if (!g) return
    hoverK.current = THREE.MathUtils.damp(hoverK.current, hovered ? 1 : 0, 9, Math.min(delta, 0.05))
    const s = 1 + hoverK.current * 0.028
    g.scale.set(s, 1 + hoverK.current * 0.045, s)
  })

  useEffect(() => {
    if (!hovered) return
    document.body.style.cursor = 'pointer'
    return () => { document.body.style.cursor = '' }
  }, [hovered])

  return (
    <group
      ref={outerRef}
      position={placement.position}
      rotation={[0, placement.rotY, 0]}
      onClick={(e) => { e.stopPropagation(); onSelect(dest.id) }}
      onPointerOver={(e) => { e.stopPropagation(); onHover(dest.id) }}
      onPointerOut={(e) => { e.stopPropagation(); onHover((h) => (h === dest.id ? null : h)) }}
    >
      {wrapper && <primitive object={wrapper} />}
      <Marker dest={dest} position={[0, placement.markerY, 0]} hovered={hovered} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Street life: string lights, traffic, strolling reindeer, glints     */
/* ------------------------------------------------------------------ */

const BULBS_PER_SPAN = 12

function StringLights() {
  const { geometry, base, phases, wireGeo } = useMemo(() => {
    const n = STRING_LIGHTS.length * BULBS_PER_SPAN
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    const phases = new Float32Array(n)
    const tints = [
      [new THREE.Color('#ffd58a'), new THREE.Color('#ffb36b')],
      [new THREE.Color('#ff9ad5'), new THREE.Color('#ffd58a')],
      [new THREE.Color('#9fe8ff'), new THREE.Color('#ffd58a')],
    ]
    const wire = []
    let k = 0
    STRING_LIGHTS.forEach((span, si) => {
      let prev = null
      for (let i = 0; i < BULBS_PER_SPAN; i++, k++) {
        const u = i / (BULBS_PER_SPAN - 1)
        const sag = 4 * u * (1 - u) * span.sag
        const x = span.a[0] + (span.b[0] - span.a[0]) * u
        const y = span.a[1] + (span.b[1] - span.a[1]) * u - sag
        const z = span.a[2] + (span.b[2] - span.a[2]) * u
        pos.set([x, y, z], k * 3)
        const c = tints[span.tint % tints.length][i % 2]
        col.set([c.r, c.g, c.b], k * 3)
        phases[k] = si * 1.37 + i * 0.83
        if (prev) wire.push(prev[0], prev[1], prev[2], x, y, z)
        prev = [x, y, z]
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const colorAttr = new THREE.BufferAttribute(col.slice(), 3)
    g.setAttribute('color', colorAttr)
    const wg = new THREE.BufferGeometry()
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3))
    return { geometry: g, base: col, phases, wireGeo: wg }
  }, [])

  useFrame((state) => {
    const attr = geometry.attributes.color
    if (!attr) return
    const t = state.clock.elapsedTime
    const arr = attr.array
    for (let i = 0; i < phases.length; i++) {
      const tw = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.1 + phases[i]))
      arr[i * 3] = base[i * 3] * tw
      arr[i * 3 + 1] = base[i * 3 + 1] * tw
      arr[i * 3 + 2] = base[i * 3 + 2] * tw
    }
    attr.needsUpdate = true
  })

  return (
    <group>
      <lineSegments geometry={wireGeo}>
        <lineBasicMaterial color="#221343" transparent opacity={0.55} />
      </lineSegments>
      <points geometry={geometry} frustumCulled={false}>
        <pointsMaterial
          size={0.58}
          map={glowTexture()}
          vertexColors
          transparent
          opacity={0.95}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
        />
      </points>
    </group>
  )
}

/**
 * Street traffic: each vehicle rides the same closed loop (up the lane, once
 * around the aurora star, back down) with headlights, tail lights and a soft
 * pool of light travelling with it. `axis` says which local axis the model's
 * nose points along ('z' for cars, 'x' for the shuttle tram).
 */
function Vehicle({ lib, index, spec }) {
  const ref = useRef(null)
  const entry = lib[modelUrl(spec.model)]
  const sRef = useRef(TRAFFIC.length * spec.phase)
  const halfLen = spec.axis === 'x' ? 2.35 : 2.06

  const wrapper = useMemo(() => {
    if (!entry) return null
    const inner = entry.scene.clone(true)
    inner.position.set(-entry.center.x, -entry.minY, -entry.center.z)
    inner.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false
        o.receiveShadow = false
        if (spec.tint && o.material && o.material.color && !Array.isArray(o.material)) {
          o.material = o.material.clone()
          o.material.color.multiply(new THREE.Color(spec.tint))
        }
      }
    })
    const g = new THREE.Group()
    g.add(inner)
    g.scale.setScalar(spec.height / entry.size.y)
    return g
  }, [entry, spec])

  useFrame((state, delta) => {
    const g = ref.current
    if (!g) return
    sRef.current = (sRef.current + spec.speed * Math.min(delta, 0.06)) % TRAFFIC.length
    const p = pointOnLoop(TRAFFIC, sRef.current)
    const bob = spec.axis === 'x' ? 0.008 : 0.014
    g.position.set(p.x, p.y - 0.05 + Math.sin(state.clock.elapsedTime * 6.2 + index * 2.1) * bob, p.z)
    g.rotation.y = spec.axis === 'x' ? p.rotY - Math.PI / 2 : p.rotY
  })

  const along = spec.axis === 'x' ? 'x' : 'z'
  const side = spec.axis === 'x' ? 'z' : 'x'
  const light = (sign, dist, color, scale, opacity) => {
    const pos = along === 'z' ? [sign * spec.lightHalf, spec.lightY, dist] : [dist, spec.lightY, sign * spec.lightHalf]
    return { pos, color, scale, opacity }
  }
  const head = [light(-1, halfLen, '#ffe2a8', spec.axis === 'x' ? 1.15 : 1.35, 0.85), light(1, halfLen, '#ffe2a8', spec.axis === 'x' ? 1.15 : 1.35, 0.85)]
  const tail = [light(-1, -halfLen - 0.05, '#ff4d7d', 0.8, 0.75), light(1, -halfLen - 0.05, '#ff4d7d', 0.8, 0.75)]
  const glow = spec.axis === 'x' ? [0, spec.lightY + 0.1, 0] : [0, 0.95, 0.5]
  const poolA = spec.axis === 'x' ? [0, 0.1, 0.2] : [0, 0.1, 0.3]
  const poolB = spec.axis === 'x' ? [halfLen + 0.9, 0.11, 0] : [0, 0.11, halfLen + 0.85]

  return (
    <group ref={ref}>
      {wrapper && <primitive object={wrapper} />}
      {head.map((l, i) => (
        <sprite key={`h${i}`} position={l.pos} scale={[l.scale, l.scale, 1]}>
          <spriteMaterial map={glowTexture()} color={l.color} transparent opacity={l.opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
      {tail.map((l, i) => (
        <sprite key={`t${i}`} position={l.pos} scale={[l.scale, l.scale, 1]}>
          <spriteMaterial map={glowTexture()} color={l.color} transparent opacity={l.opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
      {spec.axis === 'x' && (
        <sprite position={glow} scale={[4.4, 3.0, 1]}>
          <spriteMaterial map={glowTexture()} color="#bfe6ff" transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      )}
      {/* soft pool of light travelling with the vehicle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={poolA} scale={[spec.pool[0], spec.pool[1], 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glowTexture()} color="#ffcf8a" transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={poolB} scale={[spec.axis === 'x' ? spec.pool[1] * 0.85 : 3.8, spec.axis === 'x' ? spec.pool[0] : 5, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glowTexture()} color={spec.axis === 'x' ? '#cfeaff' : '#ffe6ba'} transparent opacity={0.34} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  )
}

function Traffic({ lib }) {
  return (
    <group>
      {VEHICLES.map((spec, i) => (
        <Vehicle key={`${spec.model}-${i}`} lib={lib} index={i} spec={spec} />
      ))}
    </group>
  )
}

/** A reindeer ambling along a loop or ring: slow walks, pauses, a little trot-bob. */
function Reindeer({ lib, mode, phase = 0, dir = 1, speed = 0.07, radius = 8.4, wobble = 0.45, centre = [0, 0], rx = 1.9, rz = 1.15, groundBase = 0.12 }) {
  const ref = useRef(null)
  const aRef = useRef(phase * 2.1)
  const entry = lib[modelUrl('reindeer')]
  const height = 2.35

  const wrapper = useMemo(() => {
    if (!entry) return null
    const inner = entry.scene.clone(true)
    inner.position.set(-entry.center.x, -entry.minY, -entry.center.z)
    inner.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false
        o.receiveShadow = false
      }
    })
    const g = new THREE.Group()
    g.add(inner)
    g.scale.setScalar(height / entry.size.y)
    return g
  }, [entry])

  useFrame((state, delta) => {
    const g = ref.current
    if (!g) return
    const dt = Math.min(delta, 0.06)
    const t = state.clock.elapsedTime
    // strolling gate: walks, slows to a near stop, picks up again
    const gate = clamp(0.72 + 0.85 * Math.sin(t * 0.42 + phase * 3.3), 0.08, 1.6)
    aRef.current += dir * speed * gate * dt
    const a = aRef.current
    let x, z, dx, dz, y
    if (mode === 'ring') {
      const r = radius + Math.sin(t * 0.23 + phase) * wobble
      x = centre[0] + Math.sin(a) * r
      z = centre[1] + Math.cos(a) * r
      dx = Math.cos(a) * dir
      dz = -Math.sin(a) * dir
      y = groundBase === 'street' ? groundY(x, z) + 0.06 : groundBase
    } else {
      x = centre[0] + Math.sin(a) * rx
      z = centre[1] + Math.cos(a) * rz
      dx = Math.cos(a) * rx * dir
      dz = -Math.sin(a) * rz * dir
      y = groundBase
    }
    const bob = Math.abs(Math.sin(t * 5.6 + phase * 4)) * 0.075 * gate + Math.sin(t * 1.6 + phase) * 0.015
    g.position.set(x, y + bob, z)
    g.rotation.y = Math.atan2(dx, dz)
  })

  return <group ref={ref}>{wrapper && <primitive object={wrapper} />}</group>
}

function ReindeerHerd({ lib }) {
  // one circles the fir on the plaza, one strolls the frozen pond shore, one paces in front of the AI Lab
  return (
    <group>
      <Reindeer lib={lib} mode="ring" radius={8.5} speed={0.075} phase={0.2} dir={1} groundBase={0.12} />
      <Reindeer lib={lib} mode="ring" radius={12.2} wobble={0.3} centre={[POND.x, POND.z]} speed={0.06} phase={2.1} dir={-1} groundBase="street" />
      <Reindeer lib={lib} mode="ellipse" centre={[8.3, -29.3]} rx={0.95} rz={1.05} speed={0.46} phase={4.4} dir={-1} groundBase={TERRACE_Y + 0.1} />
    </group>
  )
}

/** Warm motes skimming up the lane towards the plaza and the upper square. */
function LaneGlints() {
  const ref = useRef(null)
  const { geometry, parts, range } = useMemo(() => {
    const rnd = mulberry32(909)
    const N = 34
    const s0 = nearestStreet(13.0, 43.5).s
    const s1 = STREET.length - 0.8
    const palette = ['#ffd27a', '#ff8fd0', '#8fe9ff', '#fff2c8', '#c39bff'].map((c) => new THREE.Color(c))
    const parts = []
    for (let i = 0; i < N; i++) {
      parts.push({
        s: s0 + rnd() * (s1 - s0),
        speed: 0.7 + rnd() * 0.95,
        lat: (rnd() - 0.5) * 4.6,
        latAmp: 0.35 + rnd() * 0.65,
        latFreq: 0.3 + rnd() * 0.5,
        phase: rnd() * Math.PI * 2,
        color: palette[(rnd() * palette.length) | 0],
      })
    }
    const pos = new Float32Array(N * 3)
    const col = new Float32Array(N * 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return { geometry: g, parts, range: [s0, s1] }
  }, [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.06)
    const t = state.clock.elapsedTime
    const [s0, s1] = range
    const span = s1 - s0
    const pos = geometry.attributes.position.array
    const col = geometry.attributes.color.array
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]
      p.s += p.speed * dt
      if (p.s > s1) p.s -= span
      const q = streetAt(p.s)
      const lat = clamp(p.lat + Math.sin(t * p.latFreq + p.phase) * p.latAmp, -2.55, 2.55)
      pos[i * 3] = q.x + q.rx * lat
      pos[i * 3 + 1] = q.y + 0.52 + Math.sin(t * 1.25 + p.phase * 2) * 0.24
      pos[i * 3 + 2] = q.z + q.rz * lat
      const fade = smoothstep(s0, s0 + 4, p.s) * (1 - smoothstep(s1 - 5, s1, p.s))
      const tw = fade * (0.62 + 0.38 * Math.sin(t * 3.1 + p.phase))
      col[i * 3] = p.color.r * tw
      col[i * 3 + 1] = p.color.g * tw
      col[i * 3 + 2] = p.color.b * tw
    }
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.color.needsUpdate = true
  })

  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        size={0.5}
        map={glowTexture()}
        vertexColors
        transparent
        opacity={0.9}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  )
}

/* ------------------------------------------------------------------ */
/* Lamp halos + drifting sparkle motes around the plaza               */
/* ------------------------------------------------------------------ */

function LampHalos() {
  return (
    <group>
      {LAMPS.map((l, i) => {
        const s = l.height / 2.96
        const off = 0.74 * s
        const [x, y, z] = l.position
        const c = Math.cos(l.rotY)
        const sn = Math.sin(l.rotY)
        return (
          <group key={i} position={[x, y, z]}>
            {[-1, 1].map((side) => (
              <sprite key={side} position={[c * side * off, l.height * 0.75, -sn * side * off]} scale={[2.4, 2.4, 1]}>
                <spriteMaterial
                  map={glowTexture()}
                  color="#ffc16b"
                  transparent
                  opacity={0.65}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </sprite>
            ))}
          </group>
        )
      })}
    </group>
  )
}

function Sparkles() {
  const ref = useRef(null)
  const geometry = useMemo(() => {
    const rnd = mulberry32(808)
    const N = 84
    const pos = new Float32Array(N * 3)
    const col = new Float32Array(N * 3)
    const palette = ['#ffd166', '#ff7ad9', '#6fe7ff', '#ffffff', '#b98bff'].map((c) => new THREE.Color(c))
    for (let i = 0; i < N; i++) {
      const a = rnd() * Math.PI * 2
      const r = 4.6 + Math.sqrt(rnd()) * 11.5
      pos.set([Math.sin(a) * r, 1.2 + rnd() * 10.2, Math.cos(a) * r], i * 3)
      const c = palette[(rnd() * palette.length) | 0]
      col.set([c.r, c.g, c.b], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [])

  useFrame((state, delta) => {
    const p = ref.current
    if (!p) return
    const dt = Math.min(delta, 0.05)
    p.rotation.y += dt * 0.045
    p.position.y = Math.sin(state.clock.elapsedTime * 0.7) * 0.4
  })

  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        size={0.44}
        map={glowTexture()}
        vertexColors
        transparent
        opacity={0.9}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  )
}

/* ------------------------------------------------------------------ */
/* District                                                            */
/* ------------------------------------------------------------------ */

export default function District({ onSelect, onProgress, onLoaded }) {
  const { lib, settled, total } = useModelLibrary(ASSET_URLS, onProgress)
  const [hoveredId, setHoveredId] = useState(null)
  const ready = settled >= total

  useEffect(() => {
    if (ready) onLoaded?.()
  }, [ready, onLoaded])

  return (
    <group>
      <Environment />
      <PondShimmer />
      <SnowMist />
      <GlowPools hoveredId={hoveredId} />
      <Plinths />
      <Drifts />

      <TreeHero lib={lib} hovered={hoveredId === 'plaza'} onSelect={onSelect} onHover={setHoveredId} />

      <Model lib={lib} name={GATEWAY.model} position={GATEWAY.position} rotY={GATEWAY.rotY} height={GATEWAY.height} />

      {STOREFRONTS.map((s) => (
        <Storefront
          key={s.id}
          lib={lib}
          placement={s}
          dest={DEST_BY_ID[s.id]}
          hovered={hoveredId === s.id}
          onSelect={onSelect}
          onHover={setHoveredId}
        />
      ))}

      {LAMPS.map((l, i) => (
        <Model key={`lamp-${i}`} lib={lib} name={l.model} position={l.position} rotY={l.rotY} height={l.height} castShadow={false} />
      ))}
      {DECOR.map((p, i) => (
        <Model key={`decor-${i}`} lib={lib} name={p.model} position={p.position} rotY={p.rotY} height={p.height} />
      ))}
      <InstancedForest lib={lib} />
      {BUILDINGS.map((b, i) => (
        <Model key={`bld-${i}`} lib={lib} name={b.model} position={b.position} rotY={b.rotY} scale={b.scale} />
      ))}
      {TOWERS.map((b, i) => (
        <Model key={`twr-${i}`} lib={lib} name={b.model} position={b.position} rotY={b.rotY} scale={b.scale} castShadow={false} receiveShadow={false} />
      ))}
      {RIDGES.map((r, i) => (
        <Model key={`ridge-${i}`} lib={lib} name={r.model} position={r.position} rotY={r.rotY} height={r.height} castShadow={false} receiveShadow={false} />
      ))}

      <LampHalos />
      <StringLights />
      <Sparkles />
      <LaneGlints />
      <Traffic lib={lib} />
      <ReindeerHerd lib={lib} />
    </group>
  )
}
