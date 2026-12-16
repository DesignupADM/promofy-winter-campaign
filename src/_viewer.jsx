import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'

const params = new URLSearchParams(location.search)
const files = (params.get('files') || '').split(',').filter(Boolean)
const cols = Number(params.get('cols') || 4)
const rotY = Number(params.get('rot') || 0)

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.1
renderer.shadowMap.enabled = true
document.body.appendChild(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color('#1b0e33')
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 500)

scene.add(new THREE.HemisphereLight('#d8c8ff', '#2a1745', 1.15))
const key = new THREE.DirectionalLight('#fff1d6', 2.2)
key.position.set(6, 12, 10)
key.castShadow = true
scene.add(key)
const rim = new THREE.DirectionalLight('#9d7bff', 1.2)
rim.position.set(-8, 5, -8)
scene.add(rim)
const fill = new THREE.DirectionalLight('#7dd3fc', 0.5)
fill.position.set(8, 3, -6)
scene.add(fill)

const draco = new DRACOLoader().setDecoderPath('/draco/')
const loader = new GLTFLoader().setDRACOLoader(draco)
const rows = Math.ceil(files.length / cols)
const cellW = 4.2, cellH = 4.2
const labels = document.getElementById('labels')

async function main() {
  const loaded = []
  for (const f of files) {
    try {
      const gltf = await loader.loadAsync(`/models/city/${f}`)
      const obj = gltf.scene
      const box = new THREE.Box3().setFromObject(obj)
      const size = box.getSize(new THREE.Vector3())
      const centre = box.getCenter(new THREE.Vector3())
      const s = 3.3 / Math.max(size.x, size.y, size.z)
      const wrap = new THREE.Group()
      obj.position.set(-centre.x, -centre.y, -centre.z)
      wrap.add(obj)
      wrap.scale.setScalar(s)
      wrap.rotation.y = rotY
      obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
      loaded.push({ f, wrap })
    } catch (e) {
      console.error('fail', f, e.message)
      loaded.push({ f, wrap: null })
    }
  }
  loaded.forEach(({ f, wrap }, i) => {
    const c = i % cols, r = Math.floor(i / cols)
    const x = (c - (cols - 1) / 2) * cellW
    const y = -(r - (rows - 1) / 2) * cellH
    if (wrap) {
      wrap.position.set(x, y, 0)
      scene.add(wrap)
    }
    const el = document.createElement('span')
    el.textContent = f.replace('.glb', '')
    el.style.left = `${innerWidth / 2 + x * 46}px`
    el.style.top = `${innerHeight / 2 - y * 46 + 118}px`
    labels.appendChild(el)
  })
  const aspect = innerWidth / innerHeight
  const gridW = cols * cellW
  const gridH = rows * cellH
  const dist = Math.max((gridW / 2) / (Math.tan((32 * Math.PI) / 360) * aspect), (gridH / 2) / Math.tan((32 * Math.PI) / 360)) * 1.18
  camera.position.set(0, 0, dist)
  camera.lookAt(0, 0, 0)
  window.__ready = true
}

function tick() {
  renderer.render(scene, camera)
  requestAnimationFrame(tick)
}
tick()
main().catch((e) => { console.error(e); window.__ready = 'error' })
