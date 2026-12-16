import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'

/**
 * Shared, deduplicated model loader.
 * All GLBs in /models/opt were pre-processed with glTF-Transform:
 * joined draw calls, Draco geometry compression, palette-compressed materials
 * and (for decor) light mesh simplification.
 */
let loader = null

function getLoader() {
  if (!loader) {
    const draco = new DRACOLoader().setDecoderPath('/draco/')
    loader = new GLTFLoader().setDRACOLoader(draco)
  }
  return loader
}

const cache = new Map()

/** Resolves to { scene, size, center, minY } for a GLB, loaded once. */
export function loadModel(url) {
  let promise = cache.get(url)
  if (!promise) {
    promise = getLoader()
      .loadAsync(url)
      .then((gltf) => {
        const scene = gltf.scene
        scene.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(scene)
        const size = box.getSize(new THREE.Vector3())
        const center = box.getCenter(new THREE.Vector3())
        return { scene, size, center, minY: box.min.y }
      })
      .catch((err) => {
        cache.delete(url)
        throw err
      })
    cache.set(url, promise)
  }
  return promise
}

export const modelUrl = (name) => `/models/opt/${name}.glb`
