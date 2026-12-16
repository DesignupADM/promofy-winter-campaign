import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { dieFaceTexture } from './textures'

const GOLD = '#f5c542'

/** A wrapped gift: box + cross ribbons + bow loops. Local origin at the base. */
export function GiftBox({ size = 1, box = '#7c3aed', ribbon = GOLD, lidLift = 0, ...props }) {
  const s = size
  return (
    <group {...props}>
      <mesh position={[0, s * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[s, s, s]} />
        <meshStandardMaterial color={box} roughness={0.45} metalness={0.05} />
      </mesh>
      <mesh position={[0, s * 0.5, 0]}>
        <boxGeometry args={[s * 1.06, s * 1.01, s * 0.22]} />
        <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.35} emissive={ribbon} emissiveIntensity={0.08} />
      </mesh>
      <mesh position={[0, s * 0.5, 0]}>
        <boxGeometry args={[s * 0.22, s * 1.01, s * 1.06]} />
        <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.35} emissive={ribbon} emissiveIntensity={0.08} />
      </mesh>
      <group position={[0, s + lidLift, 0]}>
        <mesh position={[0, s * 0.09, 0]} castShadow>
          <boxGeometry args={[s * 1.12, s * 0.18, s * 1.12]} />
          <meshStandardMaterial color={box} roughness={0.4} metalness={0.05} />
        </mesh>
        <mesh position={[0, s * 0.1, 0]}>
          <boxGeometry args={[s * 1.14, s * 0.2, s * 0.24]} />
          <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.35} />
        </mesh>
        <mesh position={[0, s * 0.1, 0]}>
          <boxGeometry args={[s * 0.24, s * 0.2, s * 1.14]} />
          <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.35} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * s * 0.2, s * 0.34, 0]} rotation={[0, 0, side * 0.5]}>
            <torusGeometry args={[s * 0.2, s * 0.055, 8, 20]} />
            <meshStandardMaterial color={ribbon} roughness={0.3} metalness={0.4} emissive={ribbon} emissiveIntensity={0.15} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Gamepad() {
  const ref = useRef(null)
  const bodyGeo = useMemo(() => new RoundedBoxGeometry(4.6, 1.5, 2.2, 4, 0.5), [])
  const shell = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#8b5cf6', roughness: 0.32, metalness: 0.15, emissive: '#5b21b6', emissiveIntensity: 0.35 }),
    []
  )
  useFrame((state, delta) => {
    const g = ref.current
    if (!g) return
    g.rotation.y += delta * 0.45
    g.position.y = 18.4 + Math.sin(state.clock.elapsedTime * 0.9) * 0.35
  })
  const btnColors = ['#f43f5e', '#f5c542', '#22d3ee', '#4ade80']
  return (
    <group ref={ref} position={[-20, 18.4, -12]} rotation={[0.28, 0, 0]}>
      <mesh geometry={bodyGeo} material={shell} castShadow />
      {/* grips */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 2, -0.55, 0]} rotation={[0, 0, s * 0.5]} scale={[1, 1.6, 1]} material={shell}>
          <sphereGeometry args={[0.62, 16, 12]} />
        </mesh>
      ))}
      {/* d-pad */}
      <group position={[-1.35, 0.12, 1.02]}>
        <mesh><boxGeometry args={[0.95, 0.3, 0.14]} /><meshStandardMaterial color="#efe9ff" roughness={0.4} /></mesh>
        <mesh><boxGeometry args={[0.3, 0.95, 0.14]} /><meshStandardMaterial color="#efe9ff" roughness={0.4} /></mesh>
      </group>
      {/* action buttons */}
      {btnColors.map((c, i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        return (
          <mesh key={c} position={[1.35 + Math.cos(a) * 0.42, 0.15 + Math.sin(a) * 0.42, 1.05]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.16, 16]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.7} roughness={0.3} />
          </mesh>
        )
      })}
      {/* sticks + centre glow */}
      {[-0.45, 0.45].map((x) => (
        <group key={x} position={[x, -0.1, 1.05]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.16, 0.2, 0.3, 12]} /><meshStandardMaterial color="#241543" roughness={0.5} /></mesh>
          <mesh position={[0, 0, 0.22]}><sphereGeometry args={[0.3, 14, 10]} /><meshStandardMaterial color="#c4b5fd" emissive="#8b5cf6" emissiveIntensity={0.4} roughness={0.35} /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.45, 1.08]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.12, 20]} />
        <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.9} roughness={0.3} />
      </mesh>
    </group>
  )
}

function Dice() {
  const ref = useRef(null)
  const mats = useMemo(
    () => [1, 2, 3, 4, 5, 6].map((n) => new THREE.MeshStandardMaterial({ map: dieFaceTexture(n), roughness: 0.35 })),
    []
  )
  useFrame((state, delta) => {
    const m = ref.current
    if (!m) return
    m.rotation.x += delta * 0.7
    m.rotation.y += delta * 1.1
    m.position.y = 5.2 + Math.sin(state.clock.elapsedTime * 1.3) * 0.3
  })
  return (
    <mesh ref={ref} material={mats} position={[-14.5, 5.2, -6.6]} castShadow>
      <boxGeometry args={[1.7, 1.7, 1.7]} />
    </mesh>
  )
}

function Joystick() {
  const ref = useRef(null)
  useFrame((state) => {
    if (ref.current) ref.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.8) * 0.08
  })
  return (
    <group ref={ref} position={[-25.2, 15.2, -9.2]} rotation={[0, 0.4, 0]}>
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[1.1, 1.35, 0.5, 20]} /><meshStandardMaterial color="#2a1b52" roughness={0.5} /></mesh>
      <mesh position={[0, 1.5, 0]} rotation={[0, 0, 0.16]}><cylinderGeometry args={[0.14, 0.14, 2.2, 10]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} /></mesh>
      <mesh position={[0.18, 2.7, 0]}><sphereGeometry args={[0.55, 20, 14]} /><meshStandardMaterial color="#e11d48" emissive="#e11d48" emissiveIntensity={0.45} roughness={0.25} /></mesh>
    </group>
  )
}

function FilmReel() {
  const ref = useRef(null)
  useFrame((_, delta) => { if (ref.current) ref.current.rotation.z -= delta * 0.8 })
  return (
    <group position={[19.8, 14.6, -12.5]}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.1, -1.9, 0]}><boxGeometry args={[0.22, 2.4, 0.22]} /><meshStandardMaterial color="#3a2c14" metalness={0.6} roughness={0.4} /></mesh>
      ))}
      <group ref={ref}>
        <mesh><torusGeometry args={[1.7, 0.2, 12, 40]} /><meshStandardMaterial color={GOLD} metalness={0.85} roughness={0.3} emissive="#7a4d00" emissiveIntensity={0.25} /></mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI) / 3]}><boxGeometry args={[3.1, 0.28, 0.18]} /><meshStandardMaterial color={GOLD} metalness={0.85} roughness={0.3} /></mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.45, 0.45, 0.4, 16]} /><meshStandardMaterial color="#2a1b52" roughness={0.4} /></mesh>
      </group>
    </group>
  )
}

function Vinyl() {
  const ref = useRef(null)
  useFrame((_, delta) => { if (ref.current) ref.current.rotation.y += delta * 1.6 })
  return (
    <group position={[22, 10.1, 16]} rotation={[0, 0, 0.42]}>
      <group ref={ref}>
        <mesh><cylinderGeometry args={[2.3, 2.3, 0.14, 40]} /><meshStandardMaterial color="#14101f" roughness={0.35} metalness={0.2} /></mesh>
        <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.8, 0.8, 0.06, 24]} /><meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={0.7} roughness={0.4} /></mesh>
        <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.16, 0.16, 0.1, 12]} /><meshStandardMaterial color="#f5c542" metalness={0.7} roughness={0.3} /></mesh>
      </group>
      {/* tonearm */}
      <group position={[2.6, 0.5, -0.6]} rotation={[0, -0.5, 0]}>
        <mesh><cylinderGeometry args={[0.4, 0.45, 0.5, 14]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.3} /></mesh>
        <mesh position={[-1.1, 0.25, 0.55]} rotation={[0, 0, Math.PI / 2 - 0.24]}><cylinderGeometry args={[0.07, 0.07, 2.6, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} /></mesh>
      </group>
    </group>
  )
}

function Headphones() {
  const ref = useRef(null)
  useFrame((state) => {
    const g = ref.current
    if (!g) return
    const t = state.clock.elapsedTime
    g.position.y = 8.3 + Math.sin(t * 1.4) * 0.3
    g.rotation.y = Math.PI / 2 + Math.sin(t * 0.6) * 0.35
  })
  return (
    <group ref={ref} position={[17.8, 8.3, 12.4]} scale={0.85}>
      <mesh><torusGeometry args={[1.55, 0.17, 12, 36, Math.PI]} /><meshStandardMaterial color="#312e81" roughness={0.35} metalness={0.3} emissive="#4338ca" emissiveIntensity={0.35} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 1.55, -0.15, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.52, 0.52, 0.5, 20]} /><meshStandardMaterial color="#1e1b4b" roughness={0.4} /></mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.34, 0.07, 8, 20]} /><meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1.1} /></mesh>
        </group>
      ))}
    </group>
  )
}

function Trophy() {
  const ref = useRef(null)
  const cupGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.01, 0), new THREE.Vector2(0.42, 0), new THREE.Vector2(0.3, 0.18),
      new THREE.Vector2(0.34, 0.55), new THREE.Vector2(0.58, 1.05), new THREE.Vector2(0.64, 1.45),
      new THREE.Vector2(0.56, 1.5), new THREE.Vector2(0.5, 1.1), new THREE.Vector2(0.3, 0.7),
    ]
    return new THREE.LatheGeometry(pts, 28)
  }, [])
  useFrame((_, delta) => { if (ref.current) ref.current.rotation.y += delta * 0.6 })
  return (
    <group position={[15.2, 1, 13.6]}>
      <mesh position={[0, 0.55, 0]} castShadow><boxGeometry args={[1.5, 1.1, 1.5]} /><meshStandardMaterial color="#3b2a63" roughness={0.6} /></mesh>
      <group ref={ref} position={[0, 1.1, 0]}>
        <mesh geometry={cupGeo} position={[0, 0.55, 0]} castShadow><meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.22} emissive="#7a4d00" emissiveIntensity={0.2} /></mesh>
        <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.16, 0.22, 0.6, 12]} /><meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.25} /></mesh>
        <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.45, 0.52, 0.14, 16]} /><meshStandardMaterial color="#2a1b52" roughness={0.5} /></mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.62, 1.65, 0]} rotation={[0, 0, s * 0.4]}><torusGeometry args={[0.42, 0.08, 8, 20, Math.PI]} /><meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.25} /></mesh>
        ))}
      </group>
    </group>
  )
}

function Coin({ position, phase = 0, r = 0.85 }) {
  const ref = useRef(null)
  useFrame((state, delta) => {
    const g = ref.current
    if (!g) return
    g.rotation.y += delta * 1.8
    g.position.y = position[1] + Math.sin(state.clock.elapsedTime * 1.6 + phase) * 0.22
  })
  return (
    <group ref={ref} position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[r, r, 0.14, 28]} />
        <meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.22} emissive="#8a5a00" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <torusGeometry args={[r * 0.62, 0.06, 8, 28]} />
        <meshStandardMaterial color="#fff3c4" metalness={0.9} roughness={0.2} emissive="#8a5a00" emissiveIntensity={0.3} />
      </mesh>
    </group>
  )
}

function SpeakerPulse({ position }) {
  const ref = useRef(null)
  useFrame((state) => {
    const m = ref.current
    if (!m) return
    const s = 1 + Math.sin(state.clock.elapsedTime * 5) * 0.16
    m.scale.set(s, s, s)
    m.material.opacity = 0.55 + Math.sin(state.clock.elapsedTime * 5) * 0.25
  })
  return (
    <mesh ref={ref} position={position} rotation={[0, Math.PI / 2, 0]}>
      <torusGeometry args={[0.85, 0.07, 8, 28]} />
      <meshBasicMaterial color="#22d3ee" transparent opacity={0.6} depthWrite={false} />
    </mesh>
  )
}

function GiantGift({ position, size, box, ribbon, rotY = 0, phase = 0 }) {
  const ref = useRef(null)
  useFrame((state) => {
    const g = ref.current
    if (!g) return
    const t = state.clock.elapsedTime * 0.7 + phase
    g.position.y = Math.max(0, Math.sin(t)) * size * 0.16
    g.rotation.z = Math.sin(t) * 0.06
  })
  const s = size
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, s * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[s, s, s]} /><meshStandardMaterial color={box} roughness={0.45} />
      </mesh>
      <mesh position={[0, s * 0.5, 0]}><boxGeometry args={[s * 1.05, s * 1.01, s * 0.2]} /><meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.35} /></mesh>
      <mesh position={[0, s * 0.5, 0]}><boxGeometry args={[s * 0.2, s * 1.01, s * 1.05]} /><meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.35} /></mesh>
      <group ref={ref} position={[0, s, 0]}>
        <mesh position={[0, s * 0.09, 0]} castShadow><boxGeometry args={[s * 1.12, s * 0.18, s * 1.12]} /><meshStandardMaterial color={box} roughness={0.4} /></mesh>
        <mesh position={[0, s * 0.1, 0]}><boxGeometry args={[s * 1.14, s * 0.2, s * 0.22]} /><meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.35} /></mesh>
        <mesh position={[0, s * 0.1, 0]}><boxGeometry args={[s * 0.22, s * 0.2, s * 1.14]} /><meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.35} /></mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * s * 0.2, s * 0.34, 0]} rotation={[0, 0, side * 0.5]}>
            <torusGeometry args={[s * 0.2, s * 0.055, 8, 20]} /><meshStandardMaterial color={ribbon} roughness={0.3} metalness={0.4} emissive={ribbon} emissiveIntensity={0.2} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** All animated gaming / market props, anchored to the hero buildings. */
export default function Props() {
  return (
    <group>
      <Gamepad />
      <Dice />
      <Joystick />
      <FilmReel />
      <Vinyl />
      <Headphones />
      <Trophy />
      <SpeakerPulse position={[16.9, 2.6, 12.3]} />
      <SpeakerPulse position={[16.9, 2.6, 19.7]} />
      {/* golden coin trail over the gift market frontage */}
      <Coin position={[-17.5, 4.6, 8.2]} phase={0} />
      <Coin position={[-14, 5.4, 8.6]} phase={1.4} r={1} />
      <Coin position={[-10.5, 4.6, 8.2]} phase={2.8} />
      {/* stray coins guiding the plaza loop */}
      <Coin position={[7.5, 3.4, -6]} phase={0.8} r={0.7} />
      <Coin position={[-7, 3.2, 6.5]} phase={2.1} r={0.7} />
      {/* hero gifts with gently breathing lids */}
      <GiantGift position={[-5.8, 0, -7.6]} size={1.9} box="#7c3aed" ribbon={GOLD} rotY={0.4} phase={0} />
      <GiantGift position={[5.4, 0, -8.2]} size={1.5} box="#e11d48" ribbon="#ffe9b8" rotY={-0.3} phase={2} />
      <GiantGift position={[-7.2, 0, 9.4]} size={2.1} box="#0f766e" ribbon={GOLD} rotY={0.25} phase={4} />
      <GiantGift position={[-20.5, 0, 8.6]} size={1.6} box="#4338ca" ribbon="#f9a8d4" rotY={-0.5} phase={1} />
    </group>
  )
}
