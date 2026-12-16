import { useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { OVERVIEW } from '../data/district'
import { STREET_LIGHTS } from './layout'
import District from './District'
import Sky from './Sky'
import Snowfall from './Snowfall'
import CameraRig from './CameraRig'
import PostFX from './PostFX'

/** Neutral studio reflections so the PBR storefronts & gold trims keep their sparkle. */
function StudioEnvironment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = env.texture
    scene.environmentIntensity = 0.24
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

/** Buildings, terrain and trees hold still (street traffic skips shadows), so the shadow map is baked once. */
function ShadowControl({ frozen }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = !frozen
    gl.shadowMap.needsUpdate = true
  }, [gl, frozen])
  return null
}

/**
 * Lighting rig:
 *  - cool moonlight key from the north-west (casts the baked shadows)
 *  - indigo sky / plum ground hemisphere fill
 *  - soft violet bounce from the south-east (camera side) so facades read against the night
 *  - warm/cool practical pools along the street, kiosks, terrace, star and pond
 */
function Lighting() {
  return (
    <>
      <hemisphereLight args={['#917dff', '#2c1849', 0.46]} />
      <directionalLight
        position={[-42, 58, -30]}
        intensity={1.65}
        color="#bccbff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-54}
        shadow-camera-right={54}
        shadow-camera-top={54}
        shadow-camera-bottom={-54}
        shadow-camera-near={8}
        shadow-camera-far={195}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
      />
      {/* cool bounce from the overview-camera side - no shadows, just form-defining fill */}
      <directionalLight position={[38, 26, 42]} intensity={0.3} color="#7b74ff" />
      {/* faint warm uplight from the snowy ground on the moon-shadowed side */}
      <directionalLight position={[24, 14, -46]} intensity={0.16} color="#ffb877" />
      {/* practical pools along the high street: tree, gateway, lane, forecourt, terrace, star, pond, kiosks */}
      {STREET_LIGHTS.map((l, i) => (
        <pointLight key={i} position={l.position} intensity={l.intensity} distance={l.distance} decay={2} color={l.color} />
      ))}
    </>
  )
}

export default function Scene({
  selected, tour, snow, shared, loaded,
  onSelect, onProgress, onLoaded, onTravelStart, onArrive,
}) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.5]}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }}
      camera={{ position: OVERVIEW.pos, fov: 38, near: 0.5, far: 520 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.02
      }}
    >
      <color attach="background" args={['#170b31']} />
      <fog attach="fog" args={['#2b1257', 82, 260]} />
      <StudioEnvironment />
      <Lighting />
      <Sky />
      <District onSelect={onSelect} onProgress={onProgress} onLoaded={onLoaded} />
      <Snowfall enabled={snow} />
      <CameraRig
        destination={selected}
        tour={tour}
        shared={shared}
        onTravelStart={onTravelStart}
        onArrive={onArrive}
      />
      <ShadowControl frozen={loaded} />
      <PostFX />
    </Canvas>
  )
}
