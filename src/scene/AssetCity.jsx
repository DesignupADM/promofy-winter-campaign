import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { CITY_ASSETS } from './cityAssets.js'

/**
 * Places the threejsassets.com GLB buildings/props listed in cityAssets.js.
 *
 * Each model is normalised (XZ-centred, grounded, scaled to the placement's
 * target height) and cloned per placement - clones share geometry/materials,
 * so repeated pines/lamps/benches stay cheap. Missing or unauthorised files
 * are skipped silently (one console.info per file): the procedural city in
 * District.jsx fills the same lots, so the scene works with zero downloads.
 */
function normalize(scene, targetHeight) {
  const box = new THREE.Box3().setFromObject(scene)
  const size = box.getSize(new THREE.Vector3())
  const centre = box.getCenter(new THREE.Vector3())
  if (!size.y || size.y <= 0) return scene
  const inner = new THREE.Group()
  scene.position.set(-centre.x, -box.min.y, -centre.z)
  inner.add(scene)
  inner.scale.setScalar(targetHeight / size.y)
  inner.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true
      obj.receiveShadow = true
    }
  })
  return inner
}

export default function AssetCity() {
  const groupRef = useRef(null)
  const warnedRef = useRef(new Set())

  useEffect(() => {
    const host = groupRef.current
    if (!host) return
    let alive = true
    const decoder = new DRACOLoader().setDecoderPath('/draco/')
    const loader = new GLTFLoader().setDRACOLoader(decoder)

    for (const asset of CITY_ASSETS) {
      loader.loadAsync(asset.file).then(
        (gltf) => {
          if (!alive || !gltf.scene) return
          for (const placement of asset.placements) {
            const clone = normalize(gltf.scene.clone(true), placement.height)
            clone.position.set(...placement.position)
            clone.rotation.y = placement.rotY || 0
            host.add(clone)
          }
        },
        () => {
          if (warnedRef.current.has(asset.file)) return
          warnedRef.current.add(asset.file)
          console.info(
            `[city-assets] ${asset.file} not loaded (missing or not signed in) - procedural fallback shown. ` +
              `Get it free at ${asset.source} or run scripts/get-city-assets.sh`
          )
        }
      )
    }

    return () => {
      alive = false
      host.clear()
      decoder.dispose()
    }
  }, [])

  return <group ref={groupRef} />
}
