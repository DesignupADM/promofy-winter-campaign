import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'

/**
 * GPU post-processing chain: scene → soft bloom (neon storefronts, lanterns,
 * string lights, star monument, snow) → ACES tone mapping / sRGB output.
 */
export default function PostFX() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)

  const { composer, bloom, fxaa } = useMemo(() => {
    const c = new EffectComposer(gl)
    c.addPass(new RenderPass(scene, camera))
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.28, 0.48, 0.94)
    c.addPass(bloom)
    c.addPass(new OutputPass())
    const fxaa = new ShaderPass(FXAAShader)
    c.addPass(fxaa)
    return { composer: c, bloom, fxaa }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera])

  useEffect(() => {
    composer.setPixelRatio(dpr)
    composer.setSize(size.width, size.height)
    bloom.setSize(size.width * dpr * 0.5, size.height * dpr * 0.5)
    fxaa.uniforms.resolution.value.set(1 / (size.width * dpr), 1 / (size.height * dpr))
  }, [composer, bloom, fxaa, size.width, size.height, dpr])

  useEffect(() => () => {
    composer.passes.forEach((pass) => pass.dispose())
    composer.dispose()
  }, [composer])

  // priority 1 takes over the render loop from react-three-fiber
  useFrame(() => {
    composer.render()
  }, 1)

  return null
}
