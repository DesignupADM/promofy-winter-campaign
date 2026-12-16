import * as THREE from 'three'

/** Deterministic RNG so procedural details are stable between reloads. */
export function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeTexture(w, h, draw, { repeat = false } = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

let _glow = null

/** Soft radial dot shared by snowflakes, glow sprites and light pools. */
export function glowTexture() {
  if (!_glow) {
    _glow = makeTexture(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
      g.addColorStop(0, 'rgba(255,255,255,1)')
      g.addColorStop(0.3, 'rgba(255,255,255,0.62)')
      g.addColorStop(0.65, 'rgba(255,255,255,0.16)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    })
  }
  return _glow
}

/** Floating destination label sprite (pill + pointer). */
export function labelTexture(text, accent) {
  return makeTexture(512, 168, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.beginPath()
    ctx.roundRect(10, 8, w - 20, 116, 36)
    ctx.fillStyle = 'rgba(12,7,32,0.9)'
    ctx.fill()
    ctx.lineWidth = 6
    ctx.strokeStyle = accent
    ctx.stroke()
    // pointer
    ctx.beginPath()
    ctx.moveTo(w / 2 - 22, 122)
    ctx.lineTo(w / 2 + 22, 122)
    ctx.lineTo(w / 2, 158)
    ctx.closePath()
    ctx.fillStyle = accent
    ctx.fill()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffffff'
    ctx.font = '800 54px Outfit, "Segoe UI", Arial, sans-serif'
    try { ctx.letterSpacing = '3px' } catch { /* older canvas */ }
    ctx.fillText(text.toUpperCase(), w / 2, 68)
  })
}

/** Tileable lavender snow field. */
export function snowTexture() {
  return makeTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#9584d8'
      ctx.fillRect(0, 0, w, h)
      const rnd = mulberry32(77)
      for (let i = 0; i < 22; i++) {
        const x = rnd() * w
        const y = rnd() * h
        const r = 34 + rnd() * 92
        const light = rnd() > 0.45
        for (const dx of [-w, 0, w]) {
          for (const dy of [-h, 0, h]) {
            const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
            g.addColorStop(0, light ? 'rgba(255,255,255,0.12)' : 'rgba(84,58,176,0.2)')
            g.addColorStop(1, 'rgba(255,255,255,0)')
            ctx.fillStyle = g
            ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2)
          }
        }
      }
      for (let i = 0; i < 520; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.38})`
        const s = 1.2 + rnd() * 1.6
        ctx.fillRect(rnd() * w, rnd() * h, s, s)
      }
    },
    { repeat: true }
  )
}

/** Circular plaza artwork: frosted top, gold rim lights and snowflake compass. */
export function plazaTexture() {
  return makeTexture(1024, 1024, (ctx, w) => {
    const c = w / 2
    const R = w / 2
    // pedestal rim
    ctx.fillStyle = '#3a2180'
    ctx.beginPath()
    ctx.arc(c, c, R, 0, 7)
    ctx.fill()

    // frosted snow surface
    const g = ctx.createRadialGradient(c, c, R * 0.04, c, c, R * 0.92)
    g.addColorStop(0, '#e2d6ff')
    g.addColorStop(0.42, '#c2aef6')
    g.addColorStop(0.8, '#9a7fe2')
    g.addColorStop(1, '#7356c4')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(c, c, R * 0.92, 0, 7)
    ctx.fill()

    // soft violet drifts
    const rnd = mulberry32(913)
    for (let i = 0; i < 18; i++) {
      const a = rnd() * 7
      const rr = R * (0.22 + rnd() * 0.62)
      const x = c + Math.cos(a) * rr
      const y = c + Math.sin(a) * rr
      const r = R * (0.08 + rnd() * 0.1)
      const pg = ctx.createRadialGradient(x, y, 0, x, y, r)
      pg.addColorStop(0, 'rgba(126, 94, 226, 0.17)')
      pg.addColorStop(1, 'rgba(126, 94, 226, 0)')
      ctx.fillStyle = pg
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 7)
      ctx.fill()
    }

    // rim rings
    ctx.lineWidth = 8
    ctx.strokeStyle = 'rgba(255, 208, 102, 0.95)'
    ctx.beginPath()
    ctx.arc(c, c, R * 0.855, 0, 7)
    ctx.stroke()
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(168, 130, 255, 0.8)'
    ctx.beginPath()
    ctx.arc(c, c, R * 0.79, 0, 7)
    ctx.stroke()

    // rim bulbs
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2
      const x = c + Math.cos(a) * R * 0.855
      const y = c + Math.sin(a) * R * 0.855
      const dg = ctx.createRadialGradient(x, y, 0, x, y, 16)
      dg.addColorStop(0, 'rgba(255, 240, 190, 1)')
      dg.addColorStop(0.35, 'rgba(255, 202, 110, 0.85)')
      dg.addColorStop(1, 'rgba(255, 190, 90, 0)')
      ctx.fillStyle = dg
      ctx.beginPath()
      ctx.arc(x, y, 16, 0, 7)
      ctx.fill()
    }

    // snowflake compass rays
    ctx.save()
    ctx.translate(c, c)
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6)
      const ray = ctx.createLinearGradient(0, R * 0.3, 0, R * 0.77)
      ray.addColorStop(0, 'rgba(255,255,255,0)')
      ray.addColorStop(0.5, 'rgba(255,255,255,0.6)')
      ray.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.strokeStyle = ray
      ctx.lineWidth = i % 2 ? 3 : 6
      ctx.beginPath()
      ctx.moveTo(0, R * 0.31)
      ctx.lineTo(0, R * 0.78)
      ctx.stroke()
      if (i % 2 === 0) {
        ctx.lineWidth = 3.5
        ctx.strokeStyle = 'rgba(255,255,255,0.42)'
        for (const t of [0.5, 0.62]) {
          const y = R * t
          ctx.beginPath()
          ctx.moveTo(0, y)
          ctx.lineTo(-R * 0.036, y + R * 0.048)
          ctx.moveTo(0, y)
          ctx.lineTo(R * 0.036, y + R * 0.048)
          ctx.stroke()
        }
      }
    }
    ctx.restore()

    // warm rosette under the tree
    const cg = ctx.createRadialGradient(c, c, 0, c, c, R * 0.36)
    cg.addColorStop(0, 'rgba(255, 212, 112, 0.95)')
    cg.addColorStop(0.55, 'rgba(255, 190, 90, 0.32)')
    cg.addColorStop(1, 'rgba(255, 190, 90, 0)')
    ctx.fillStyle = cg
    ctx.beginPath()
    ctx.arc(c, c, R * 0.36, 0, 7)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 218, 128, 0.9)'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(c, c, R * 0.29, 0, 7)
    ctx.stroke()
  })
}

/** Tileable flagstone lane: frosted cobbles, warm lantern dashes and snowy edges. */
export function laneTexture() {
  const tex = makeTexture(
    512,
    512,
    (ctx, w, h) => {
      const rnd = mulberry32(414)
      // deep indigo flagstone bed
      const bed = ctx.createLinearGradient(0, 0, 0, h)
      bed.addColorStop(0, '#2c1d60')
      bed.addColorStop(0.5, '#33236e')
      bed.addColorStop(1, '#2a1b5a')
      ctx.fillStyle = bed
      ctx.fillRect(0, 0, w, h)

      // rounded flagstones (wrap horizontally so the texture tiles along the lane)
      const top = 62
      const rows = 8
      const rh = (h - top * 2) / rows
      for (let r = 0; r < rows; r++) {
        const y = top + r * rh
        const shift = (r % 2) * 32
        for (let x = -64; x < w + 64; x += 64) {
          const px = x + shift + 3
          const py = y + 3
          ctx.fillStyle = `rgba(${120 + ((rnd() * 44) | 0)}, ${96 + ((rnd() * 40) | 0)}, ${214 + ((rnd() * 34) | 0)}, ${0.08 + rnd() * 0.12})`
          ctx.beginPath()
          ctx.roundRect(px, py, 58, rh - 6, 9)
          ctx.fill()
          // frosted top edge of each stone
          ctx.fillStyle = 'rgba(228, 218, 255, 0.10)'
          ctx.beginPath()
          ctx.roundRect(px + 6, py + 4, 46, 4, 2)
          ctx.fill()
        }
      }

      // frost speckles
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = `rgba(232, 222, 255, ${0.05 + rnd() * 0.16})`
        const s = 1 + rnd() * 2.2
        ctx.fillRect(rnd() * w, top + rnd() * (h - top * 2), s, s)
      }

      // warm lantern dashes drifting down the middle of the lane
      for (const cx of [128, 384]) {
        const glow = ctx.createRadialGradient(cx, h / 2, 0, cx, h / 2, 88)
        glow.addColorStop(0, 'rgba(255, 214, 140, 0.34)')
        glow.addColorStop(0.45, 'rgba(255, 190, 110, 0.12)')
        glow.addColorStop(1, 'rgba(255, 190, 110, 0)')
        ctx.fillStyle = glow
        ctx.fillRect(cx - 90, h / 2 - 90, 180, 180)
        ctx.fillStyle = '#ffe4b0'
        ctx.beginPath()
        ctx.roundRect(cx - 34, h / 2 - 5, 68, 10, 5)
        ctx.fill()
        ctx.fillStyle = 'rgba(255, 250, 235, 0.85)'
        ctx.beginPath()
        ctx.roundRect(cx - 20, h / 2 - 2, 40, 4, 2)
        ctx.fill()
      }

      // little warm glints along both kerbs
      for (let i = 0; i < 4; i++) {
        for (const y of [top + 4, h - top - 4]) {
          const x = 64 + i * 128
          const g = ctx.createRadialGradient(x, y, 0, x, y, 18)
          g.addColorStop(0, 'rgba(255, 222, 160, 0.55)')
          g.addColorStop(1, 'rgba(255, 222, 160, 0)')
          ctx.fillStyle = g
          ctx.fillRect(x - 18, y - 18, 36, 36)
        }
      }

      // snowy banks hugged against both edges
      const bank = (isTop, phase) => {
        ctx.beginPath()
        ctx.moveTo(0, isTop ? 0 : h)
        ctx.lineTo(w, isTop ? 0 : h)
        for (let x = w; x >= 0; x -= 8) {
          const edge = isTop ? top : h - top
          const u = (x / w) * Math.PI * 2
          const wob = Math.sin(u * 3 + phase) * 7 + Math.sin(u * 7 + phase * 1.7) * 3 + Math.sin(u * 13 + phase) * 1.5
          ctx.lineTo(x, edge + (isTop ? wob : -wob))
        }
        ctx.closePath()
        const g = ctx.createLinearGradient(0, isTop ? 0 : h, 0, isTop ? top + 8 : h - top - 8)
        g.addColorStop(0, '#e3d8ff')
        g.addColorStop(0.55, '#cdbdf8')
        g.addColorStop(1, '#a995e8')
        ctx.fillStyle = g
        ctx.fill()
      }
      bank(true, 0.5)
      bank(false, 2.3)
    },
    { repeat: true }
  )
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

/** Frozen pond surface: deep blue ice, skate swirls, crack lines and snow dust. */
export function iceTexture() {
  return makeTexture(512, 512, (ctx, w, h) => {
    const c = w / 2
    const g = ctx.createRadialGradient(c * 1.05, c * 0.9, 10, c, c, w * 0.5)
    g.addColorStop(0, '#a8c4ff')
    g.addColorStop(0.35, '#6d8cf0')
    g.addColorStop(0.75, '#4259c9')
    g.addColorStop(1, '#2c3a96')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    const rnd = mulberry32(882)
    // broad frosty sheen streaks
    for (let i = 0; i < 9; i++) {
      const y = 40 + rnd() * (h - 80)
      ctx.strokeStyle = `rgba(220, 235, 255, ${0.05 + rnd() * 0.08})`
      ctx.lineWidth = 14 + rnd() * 26
      ctx.beginPath()
      ctx.moveTo(-20, y)
      ctx.bezierCurveTo(w * 0.3, y - 30 + rnd() * 60, w * 0.7, y - 30 + rnd() * 60, w + 20, y + (rnd() - 0.5) * 40)
      ctx.stroke()
    }
    // skate swirls
    for (let i = 0; i < 16; i++) {
      const cx = 120 + rnd() * 272
      const cy = 120 + rnd() * 272
      const r = 26 + rnd() * 120
      const a0 = rnd() * Math.PI * 2
      const a1 = a0 + 0.7 + rnd() * 2.2
      ctx.strokeStyle = `rgba(235, 244, 255, ${0.12 + rnd() * 0.2})`
      ctx.lineWidth = 1.4 + rnd() * 2.2
      ctx.beginPath()
      ctx.arc(cx, cy, r, a0, a1)
      ctx.stroke()
    }
    // cracks
    for (let i = 0; i < 12; i++) {
      let x = c + (rnd() - 0.5) * 240
      let y = c + (rnd() - 0.5) * 240
      let a = rnd() * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let k = 0; k < 5; k++) {
        a += (rnd() - 0.5) * 1.2
        const len = 16 + rnd() * 34
        x += Math.cos(a) * len
        y += Math.sin(a) * len
        ctx.lineTo(x, y)
      }
      ctx.strokeStyle = 'rgba(18, 28, 92, 0.4)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.strokeStyle = 'rgba(240, 248, 255, 0.28)'
      ctx.lineWidth = 0.8
      ctx.stroke()
    }
    // wind-blown snow dust near the shore
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2
      const rr = w * (0.3 + rnd() * 0.17)
      const x = c + Math.cos(a) * rr
      const y = c + Math.sin(a) * rr
      const r = 8 + rnd() * 26
      const pg = ctx.createRadialGradient(x, y, 0, x, y, r)
      pg.addColorStop(0, `rgba(236, 228, 255, ${0.16 + rnd() * 0.22})`)
      pg.addColorStop(1, 'rgba(236, 228, 255, 0)')
      ctx.fillStyle = pg
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
    // star glints
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.25 + rnd() * 0.5})`
      const s = 0.8 + rnd() * 1.6
      ctx.fillRect(rnd() * w, rnd() * h, s, s)
    }
  })
}

/** Repeatable strip for the circular lane that loops around the plaza. */
export function pathTexture() {
  const tex = makeTexture(
    256,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#2a1a58'
      ctx.fillRect(0, 0, w, h)
      const rnd = mulberry32(31)
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = `rgba(${150 + ((rnd() * 80) | 0)}, ${128 + ((rnd() * 70) | 0)}, 255, ${0.05 + rnd() * 0.09})`
        ctx.fillRect(rnd() * w, 8 + rnd() * (h - 16), 1 + rnd() * 2, 1)
      }
      // glowing centre dashes
      ctx.fillStyle = '#c3adff'
      ctx.fillRect(0, h / 2 - 1.5, w * 0.46, 3)
      ctx.fillStyle = 'rgba(255,255,255,0.3)'
      ctx.fillRect(0, h / 2 - 4.5, w * 0.46, 1.5)
      // snowy edges
      ctx.fillStyle = '#ded2ff'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(w, 0)
      for (let x = w; x >= 0; x -= 16) ctx.lineTo(x, 7 + Math.sin((x / w) * Math.PI * 2) * 2.4)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(0, h)
      ctx.lineTo(w, h)
      for (let x = w; x >= 0; x -= 16) ctx.lineTo(x, h - 7 - Math.sin((x / w) * Math.PI * 2 + 1) * 2.4)
      ctx.closePath()
      ctx.fill()
    },
    { repeat: true }
  )
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}
