import { useCallback, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { flight } from './flight'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { OVERVIEW, TOUR_ORDER, viewFor, buildTravel } from '../data/district'

const ease = (t) => t * t * (3 - 2 * t)
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2])

// Off-axis projection keeps the lens aimed at the subject while reserving
// room for the welcome panel, side card or bottom sheet.
function framing(id, width, height, minimized = false) {
  const mobile = width <= 760
  if (id === 'overview') {
    return mobile
      ? [0, -0.17, Math.min(76, Math.max(42, 33 * height / width))]
      : [Math.min(0.23, 205 / width), 0.015, 40]
  }
  const view = viewFor(id)
  const distance = v3(view.pos).distanceTo(v3(view.poi))
  const plaza = id === 'plaza'
  const span = plaza ? 22 : id === 'sport' ? 19 : 17
  // Match the chat panel breakpoints, keeping a minimum window for the lab.
  const chat = id === 'ai' && !mobile && !minimized
  const game = ['studio', 'spark', 'jackpot', 'sport', 'arcade'].includes(id) && width >= 1024 && height > 560
  const left = game ? 360 : chat ? (width <= 900 ? 320 : width <= 1120 ? 360 : 408) : 0
  const usableWidth = mobile ? width : Math.max(width - 416 - left, width * 0.27)
  const usableHeight = mobile ? Math.max(100, height * 0.48 - 144) : height - 160
  const verticalSpan = plaza ? 15 : ['spark', 'ai', 'arcade', 'jackpot'].includes(id) ? 13.5 : 12
  const fit = Math.max(span * height / usableWidth, verticalSpan * height / usableHeight)
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(fit / (2 * distance)))
  return [mobile ? 0 : (left - 416) / (2 * width), mobile ? 0.27 : 0.02, THREE.MathUtils.clamp(fov, 32, 118)]
}

export default function CameraRig({ destination, tour, shared, onTravelStart, onArrive }) {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)

  const size = useThree((s) => s.size)
  const lens = useRef([0, 0, 38])
  const chatMinimized = useRef(false)
  const reframing = useRef(null)
  const setLens = useCallback(([x, y, fov]) => {
    const { width, height } = size
    lens.current = [x, y, fov]
    camera.fov = fov
    camera.setViewOffset(width, height, -x * width, y * height, width, height)
  }, [camera, size])

  const controlsRef = useRef(null)
  const travelRef = useRef(null)
  const targetRef = useRef('overview')
  const tourRef = useRef(tour)
  const tourTimerRef = useRef(null)
  const interactedRef = useRef(false)
  const lookRef = useRef(v3(OVERVIEW.poi))
  const cbRef = useRef({ onTravelStart, onArrive })
  cbRef.current = { onTravelStart, onArrive }
  const startTravelRef = useRef(null)

  const applyLimits = useCallback((id) => {
    const controls = controlsRef.current
    if (!controls) return
    const view = viewFor(id)
    controls.minDistance = view.minDistance
    controls.maxDistance = view.maxDistance
    controls.target.copy(v3(view.poi))
    lookRef.current.copy(controls.target)
    const overview = id === 'overview'
    const heading = Math.atan2(view.pos[0] - view.poi[0], view.pos[2] - view.poi[2])
    controls.minAzimuthAngle = overview ? -Infinity : heading - 0.32
    controls.maxAzimuthAngle = overview ? Infinity : heading + 0.32
    controls.maxPolarAngle = overview ? 1.16 : 1.51
    controls.minPolarAngle = overview ? 0.32 : 0.86
    controls.autoRotate = id === 'overview' && !interactedRef.current
    controls.autoRotateSpeed = 0.42
    controls.update()
  }, [])

  const finishTravel = useCallback(() => {
    const tr = travelRef.current
    if (!tr) return
    travelRef.current = null
    camera.position.copy(tr.motion.path.getPoint(1))
    camera.lookAt(tr.poiVec)
    lookRef.current.copy(tr.poiVec)
    targetRef.current = tr.destId
    const controls = controlsRef.current
    if (controls) {
      controls.enabled = true
      applyLimits(tr.destId)
    }
    if (shared?.progressEl) shared.progressEl.style.transform = 'scaleX(1)'
    cbRef.current.onArrive(tr.destId)
    if (tourRef.current) {
      const idx = TOUR_ORDER.indexOf(tr.destId)
      const next = TOUR_ORDER[(idx + 1) % TOUR_ORDER.length]
      tourTimerRef.current = setTimeout(() => startTravelRef.current?.(next), 4200)
    }
  }, [camera, shared, applyLimits])

  const startTravel = useCallback((destId) => {
    if (tourTimerRef.current) {
      clearTimeout(tourTimerRef.current)
      tourTimerRef.current = null
    }
    const controls = controlsRef.current
    const view = viewFor(destId)
    const fromPos = camera.position.toArray()
    const fromTarget = lookRef.current.toArray()
    const { pos, tgt } = buildTravel({ fromPos, fromTarget, destId })

    reframing.current = null
    chatMinimized.current = false
    const motion = flight({ pos, tgt })
    const speed = tourRef.current ? 11 : 9.6
    const dur = THREE.MathUtils.clamp(motion.path.getLength() / speed, 2.4, 7.0)

    travelRef.current = { fromLens: lens.current, motion, dur, elapsed: 0, destId, poiVec: v3(view.poi) }
    targetRef.current = destId
    if (controls) {
      controls.enabled = false
      controls.autoRotate = false
    }
    if (shared) {
      shared.skip = () => {
        if (travelRef.current) travelRef.current.elapsed = travelRef.current.dur
      }
    }
    cbRef.current.onTravelStart(destId)
  }, [camera, shared])

  startTravelRef.current = startTravel

  /* orbit controls lifecycle */
  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.enablePan = false
    controls.rotateSpeed = 0.55
    controls.zoomSpeed = 0.85
    controls.target.copy(v3(OVERVIEW.poi))
    controls.autoRotate = true
    controls.autoRotateSpeed = 0.42
    const onStart = () => {
      interactedRef.current = true
      controls.autoRotate = false
    }
    controls.addEventListener('start', onStart)
    controlsRef.current = controls
    applyLimits('overview')
    return () => {
      controls.removeEventListener('start', onStart)
      controls.dispose()
      controlsRef.current = null
    }
  }, [camera, gl, applyLimits])

  useEffect(() => {
    reframing.current = null
    if (!travelRef.current) setLens(framing(targetRef.current, size.width, size.height, chatMinimized.current))
  }, [size, setLens])

  /* external destination changes (dock, keyboard, 3D clicks) */
  useEffect(() => {
    if (destination !== targetRef.current) startTravel(destination)
  }, [destination, startTravel])

  /* tour on/off */
  useEffect(() => {
    tourRef.current = tour
    if (tourTimerRef.current) {
      clearTimeout(tourTimerRef.current)
      tourTimerRef.current = null
    }
    if (tour && !travelRef.current) {
      const current = targetRef.current
      const idx = TOUR_ORDER.indexOf(current)
      const next = TOUR_ORDER[(idx + 1) % TOUR_ORDER.length]
      // eslint-disable-next-line react-hooks/exhaustive-deps
      startTravel(next === current ? TOUR_ORDER[0] : next)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour])

  useEffect(() => () => {
    if (tourTimerRef.current) clearTimeout(tourTimerRef.current)
    if (shared) shared.skip = null
  }, [shared])

  useFrame((_, delta) => {
    const tr = travelRef.current
    if (tr) {
      tr.elapsed += Math.min(delta, 0.1)
      const raw = THREE.MathUtils.clamp(tr.elapsed / tr.dur, 0, 1)
      const t = ease(raw)
      const end = framing(tr.destId, size.width, size.height)
      const cruise = [0, 0, size.width <= 760 ? 74 : 48]
      const a = ease(Math.min(1, raw * 3))
      const b = ease(Math.max(0, raw * 3 - 2))
      setLens(end.map((value, i) => THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(tr.fromLens[i], cruise[i], a), value, b,
      )))
      const u = tr.motion.parameter(t)
      tr.motion.path.getPoint(u, camera.position)
      const look = tr.motion.aim.getPoint(u)
      camera.lookAt(look)
      lookRef.current.copy(look)
      if (shared?.progressEl) shared.progressEl.style.transform = `scaleX(${raw})`
      if (raw >= 1) finishTravel()
      return
    }
    if (targetRef.current === 'ai' && chatMinimized.current !== shared.chatMinimized) {
      chatMinimized.current = shared.chatMinimized
      reframing.current = framing('ai', size.width, size.height, shared.chatMinimized)
    }
    const goal = reframing.current
    if (goal) {
      const settled = goal.every((value, i) => Math.abs(value - lens.current[i]) < 0.0001)
      setLens(settled ? goal : goal.map((value, i) => THREE.MathUtils.damp(lens.current[i], value, 9, delta)))
      if (settled) reframing.current = null
    }
    controlsRef.current?.update(Math.min(delta, 0.1))
  })

  return null
}
