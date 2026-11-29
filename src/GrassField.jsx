import { useEffect, useRef } from 'react'

export default function GrassField({ theme, fieldRef }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const field = fieldRef.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !field || !ctx) return

    let width = 0
    let height = 0
    let blades = []
    let frame = 0
    let wind = 0
    let targetWind = 0
    let tick = 0
    let lastX = 0
    let lastTime = 0
    let lastFrame = 0
    let alive = true
    let visible = true
    const dark = theme === 'dark'
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
    const horizonAt = (x) => .625 - .052 * Math.sin(x * Math.PI * 2) ** 2 - .012 * Math.sin(x * Math.PI * 4)

    const resize = () => {
      const rect = field.getBoundingClientRect()
      width = rect.width
      height = rect.height
      if (!width || !height) return
      const dpr = Math.min(window.devicePixelRatio || 1, 1.15)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      let seed = 9361
      const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
      const colors = dark
        ? ['#3b5b39', '#46643c', '#587642', '#6b8247', '#788a4b', '#345438', '#82934f']
        : ['#397341', '#4c8142', '#5b8a43', '#6b9849', '#7f9e4c', '#32713d', '#8ca550']
      const rows = 17
      const columns = Math.ceil(width / 9)
      blades = []
      for (let row = 0; row < rows; row++) {
        const depth = row / (rows - 1)
        for (let column = 0; column < columns; column++) {
          const x = clamp(((column + (row % 2) * .5 + (random() - .5) * .7) / columns) * width, 0, width)
          const ridge = horizonAt(x / Math.max(1, width))
          const y = Math.min(height - 2, height * (ridge + .012 + depth * .36 + (random() - .5) * .035))
          const strandCount = random() > .42 ? 3 : 2
          for (let strand = 0; strand < strandCount; strand++) {
            blades.push({
              x: x + (random() - .5) * (3 + depth * 8),
              y: y + (random() - .5) * (2 + depth * 5),
              h: (12 + depth * 63) * (.58 + random() * .82),
              w: (1.8 + depth * 3.8) * (.68 + random() * .82),
              color: colors[Math.floor(random() * colors.length)],
              highlight: dark ? '#b0bd6b' : '#b7c86c',
              depth, phase: random() * Math.PI * 2,
              flexibility: .72 + random() * .58,
              stiffness: 13 + random() * 11,
              damping: 5.2 + random() * 2.6,
              gravity: .018 + random() * .055,
            lean: (random() - .5) * .2,
              bend: 0, velocity: 0,
            })
          }
        }
      }
    }

    const drawSky = () => {
      const sky = ctx.createLinearGradient(0, 0, 0, height * .78)
      if (dark) {
        sky.addColorStop(0, '#0c121c')
        sky.addColorStop(.48, '#222834')
        sky.addColorStop(1, '#876747')
      } else {
        sky.addColorStop(0, '#8fc5d4')
        sky.addColorStop(.48, '#dfc8a5')
        sky.addColorStop(1, '#f3c276')
      }
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, width, height)
      const glowX = width * .72
      const glowY = height * .42
      const glow = ctx.createRadialGradient(glowX, glowY, 2, glowX, glowY, width * .43)
      glow.addColorStop(0, dark ? 'rgba(239,179,111,.3)' : 'rgba(255,249,218,.56)')
      glow.addColorStop(1, 'rgba(255,220,160,0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height * .78)
      if (dark) {
        for (let i = 0; i < 55; i++) {
          const x = (i * 173.3) % width
          const y = (i * 79.7) % (height * .4)
          ctx.globalAlpha = .24 + (Math.sin(tick * .6 + i * 1.7) + 1) * .12
          ctx.fillStyle = '#fff0d0'
          ctx.beginPath()
          ctx.arc(x, y, i % 5 === 0 ? 1.2 : .7, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }
    }

    const drawMountainLayer = (points, color) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, height * points[0][1])
      for (let i = 1; i < points.length; i++) ctx.lineTo(width * points[i][0], height * points[i][1])
      ctx.lineTo(width, height * .72)
      ctx.lineTo(0, height * .72)
      ctx.closePath()
      ctx.fill()
    }

    const drawLandscape = () => {
      const farPeaks = [[0,.51],[.08,.46],[.15,.49],[.25,.34],[.32,.43],[.4,.3],[.48,.46],[.57,.39],[.65,.49],[.75,.31],[.84,.44],[.92,.35],[1,.46]]
      drawMountainLayer(farPeaks, dark ? '#343741' : '#91a39a')
      const nearPeaks = [[0,.57],[.1,.52],[.2,.55],[.3,.45],[.39,.54],[.49,.43],[.58,.52],[.68,.47],[.78,.57],[.88,.46],[1,.54]]
      drawMountainLayer(nearPeaks, dark ? '#292f32' : '#71866a')
      const ground = ctx.createLinearGradient(0, height * .57, 0, height)
      if (dark) {
        ground.addColorStop(0, '#3d4938')
        ground.addColorStop(.38, '#2b3c2e')
        ground.addColorStop(1, '#111d18')
      } else {
        ground.addColorStop(0, '#748653')
        ground.addColorStop(.42, '#527044')
        ground.addColorStop(1, '#243c2a')
      }
      ctx.fillStyle = ground
      ctx.beginPath()
      ctx.moveTo(0, height * horizonAt(0))
      for (let i = 1; i <= 100; i++) {
        const x = i / 100
        ctx.lineTo(width * x, height * horizonAt(x))
      }
      ctx.lineTo(width, height)
      ctx.lineTo(0, height)
      ctx.closePath()
      ctx.fill()
    }

    const drawGrass = (dt) => {
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(0, height * horizonAt(0))
      for (let i = 1; i <= 100; i++) {
        const x = i / 100
        ctx.lineTo(width * x, height * horizonAt(x))
      }
      ctx.lineTo(width, height)
      ctx.lineTo(0, height)
      ctx.closePath()
      ctx.clip()

      for (const blade of blades) {
        const gust = Math.sin(tick * (1.1 + blade.flexibility * .35) + blade.phase + blade.x * .009) * .06
        const naturalLean = blade.lean * (1 - clamp(Math.abs(wind) * 3, 0, 1))
        const desiredBend = clamp(naturalLean + wind * blade.flexibility * .63 + gust, -.76, .76)
        blade.velocity += ((desiredBend - blade.bend) * blade.stiffness - blade.velocity * blade.damping) * dt
        blade.bend = clamp(blade.bend + blade.velocity * dt, -.78, .78)
        const length = blade.h
        const baseX = blade.x
        const baseY = blade.y
        const bendX = Math.sin(blade.bend) * length
        const tipX = baseX + bendX
        const tipY = baseY - Math.cos(blade.bend) * length * (1 - blade.gravity)
        const midX = baseX + bendX * .31
        const midY = baseY - length * .56
        const baseW = blade.w * (.72 + blade.depth * .95)
        const tipW = Math.max(.18, baseW * .075)
        ctx.fillStyle = blade.color
        ctx.globalAlpha = .86 + blade.depth * .14
        ctx.beginPath()
        ctx.moveTo(baseX - baseW * .5, baseY)
        ctx.quadraticCurveTo(midX - baseW * .35, midY, tipX - tipW * .5, tipY)
        ctx.lineTo(tipX + tipW * .5, tipY)
        ctx.quadraticCurveTo(midX + baseW * .35, midY + length * blade.gravity * .2, baseX + baseW * .5, baseY)
        ctx.closePath()
        ctx.fill()
        if (blade.depth > .42) {
          ctx.globalAlpha = .24 + blade.depth * .18
          ctx.strokeStyle = blade.highlight
          ctx.lineWidth = Math.max(.35, baseW * .16)
          ctx.beginPath()
          ctx.moveTo(baseX, baseY - 1)
          ctx.quadraticCurveTo(midX, midY, tipX, tipY + 2)
          ctx.stroke()
        }
      }
      ctx.globalAlpha = 1
      ctx.restore()
    }

    const draw = (now = performance.now()) => {
      frame = 0
      if (!alive || !visible) return
      if (now - lastFrame < 1000 / 36) {
        frame = window.requestAnimationFrame(draw)
        return
      }
      const dt = Math.min(.04, Math.max(.008, (now - (lastFrame || now)) / 1000))
      lastFrame = now
      tick += dt
      wind += (targetWind - wind) * (1 - Math.exp(-dt * 7.5))
      targetWind *= Math.exp(-dt * 1.8)
      drawSky()
      drawLandscape()
      drawGrass(dt)
      frame = window.requestAnimationFrame(draw)
    }

    const pointerMove = (event) => {
      const rect = field.getBoundingClientRect()
      const x = event.clientX - rect.left
      if (lastTime) {
        const seconds = Math.max(.008, Math.min(.08, (event.timeStamp - lastTime) / 1000))
        const velocityX = (x - lastX) / seconds
        // Positive dx means wind and grass movement to the right; negative dx means left.
        if (Math.abs(velocityX) > 28) {
          const strength = Math.min(1, Math.max(.38, Math.abs(velocityX) / 620))
          targetWind = Math.sign(velocityX) * strength
        }
      }
      lastX = x
      lastTime = event.timeStamp
    }
    const pointerLeave = () => { targetWind = 0; lastX = 0; lastTime = 0 }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(field)
    resize()
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !frame) frame = window.requestAnimationFrame(draw)
      else if (!visible && frame) { window.cancelAnimationFrame(frame); frame = 0 }
    })
    visibilityObserver.observe(field)
    field.addEventListener('pointermove', pointerMove)
    field.addEventListener('pointerleave', pointerLeave)
    window.addEventListener('resize', resize)
    frame = window.requestAnimationFrame(draw)

    return () => {
      alive = false
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      field.removeEventListener('pointermove', pointerMove)
      field.removeEventListener('pointerleave', pointerLeave)
      window.removeEventListener('resize', resize)
      window.cancelAnimationFrame(frame)
    }
  }, [theme, fieldRef])

  return <canvas className="grass-field-canvas" ref={canvasRef} aria-hidden="true" />
}
