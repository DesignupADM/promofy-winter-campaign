import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FOREST } from './layout'
import { modelUrl } from './models'

/**
 * GPU-instanced forest: every pine model becomes one InstancedMesh batch and a
 * tiny vertex-shader patch bends the crowns in the wind, so ~240 trees (plus
 * three-tree clumps) cost a handful of draw calls and animate entirely on GPU.
 */

const WIND_TIME = { value: 0 }
const UP = new THREE.Vector3(0, 1, 0)

// sway amplitude (in the model's native units, before instance scale)
const SWAY_AMP = {
  'snowy-pine-cluster': 0.055,
  'pine-snow': 0.085,
  'snow-fir': 0.075,
  'snow-pine': 0.07,
  'cedar-sugi-01': 0.09,
  'lineside-pine': 0.11,
  'snowy-pine': 0.07,
}

function swayMaterial(source, entry, amp) {
  const m = source.clone()
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = WIND_TIME
    shader.uniforms.uMinY = { value: entry.minY }
    shader.uniforms.uSizeY = { value: entry.size.y }
    shader.uniforms.uAmp = { value: amp }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uMinY;
uniform float uSizeY;
uniform float uAmp;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  float treeH = clamp((position.y - uMinY) / max(uSizeY, 0.001), 0.0, 1.0);
  float treePhase = instanceMatrix[3].x * 0.23 + instanceMatrix[3].z * 0.19;
  float gust = sin(uWindTime * 0.55 + treePhase * 0.31) * 0.5 + 0.5;
  float sway = sin(uWindTime * 1.2 + treePhase) * 0.65 + sin(uWindTime * 2.6 + treePhase * 1.9 + position.y * 0.4) * 0.35;
  float bend = uAmp * (0.55 + 0.45 * gust) * treeH * treeH;
  transformed.x += sway * bend;
  transformed.z += cos(uWindTime * 0.95 + treePhase * 1.4) * bend * 0.6;
}`
      )
  }
  m.customProgramCacheKey = () => 'tree-sway'
  return m
}

function InstancedBatch({ entry, placements, amp }) {
  const meshes = useMemo(() => {
    if (!entry) return []
    entry.scene.updateMatrixWorld(true)
    const off = new THREE.Matrix4().makeTranslation(-entry.center.x, -entry.minY, -entry.center.z)
    const list = []
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    const p = new THREE.Vector3()
    entry.scene.traverse((o) => {
      if (!o.isMesh) return
      // mesh-local → normalised wrapper space (centred on XZ, grounded, unscaled)
      const local = new THREE.Matrix4().multiplyMatrices(off, o.matrixWorld)
      const mat = swayMaterial(o.material, entry, amp)
      const im = new THREE.InstancedMesh(o.geometry, mat, placements.length)
      im.castShadow = true
      im.receiveShadow = true
      im.frustumCulled = false
      im.matrixAutoUpdate = false
      placements.forEach((t, i) => {
        const k = t.height ? t.height / entry.size.y : t.scale ?? 1
        p.set(t.position[0], t.position[1], t.position[2])
        q.setFromAxisAngle(UP, t.rotY || 0)
        s.set(k, k, k)
        m.compose(p, q, s).multiply(local)
        im.setMatrixAt(i, m)
      })
      im.instanceMatrix.needsUpdate = true
      list.push({ key: o.uuid, im })
    })
    return list
  }, [entry, placements, amp])

  useEffect(() => () => {
    for (const { im } of meshes) {
      im.dispose()
      im.material.dispose()
    }
  }, [meshes])

  return <>{meshes.map(({ key, im }) => <primitive key={key} object={im} />)}</>
}

export default function InstancedForest({ lib }) {
  const groups = useMemo(() => {
    const map = new Map()
    for (const t of FOREST) {
      if (!map.has(t.model)) map.set(t.model, [])
      map.get(t.model).push(t)
    }
    return [...map.entries()]
  }, [])

  useFrame((state) => { WIND_TIME.value = state.clock.elapsedTime })

  return (
    <group>
      {groups.map(([model, list]) => (
        <InstancedBatch key={model} entry={lib[modelUrl(model)]} placements={list} amp={SWAY_AMP[model] ?? 0.08} />
      ))}
    </group>
  )
}
