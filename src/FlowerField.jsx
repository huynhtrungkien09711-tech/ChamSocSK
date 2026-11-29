import { useEffect, useRef } from 'react'

export default function FlowerField({ theme, fieldRef }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const field = fieldRef.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !field || !ctx) return

    let width = 0
    let height = 0
    let grass = []
    let frame = 0
    let wind = 0
    let targetWind = 0
    let tick = 0
    let grassTextures = []
    let lastX = 0
    let lastTime = 0
    let lastFrame = 0
    let alive = true
    let visible = true
    let scrolling = false
    let scrollEndTimer = 0
    const isPhone = window.matchMedia('(max-width: 640px)').matches
    const dark = theme === 'dark'
    const grassTextureCount = 12
    const grassTextureWidth = 300
    const grassTextureHeight = 810
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
    const randomSource = new Image()
    const tintedGrass = document.createElement('canvas')
    let grassReady = false

    const makeGrassArt = () => {
      if (!alive || !randomSource.complete || !randomSource.naturalWidth) return
      tintedGrass.width = randomSource.naturalWidth
      tintedGrass.height = randomSource.naturalHeight
      const tintContext = tintedGrass.getContext('2d')
      if (!tintContext) return
      tintContext.filter = dark
        ? 'saturate(.72) contrast(.94) brightness(.68)'
        : 'saturate(.68) contrast(.91) brightness(.78)'
      tintContext.drawImage(randomSource, 0, 0)
      tintContext.filter = 'none'
      const maxSourceX = Math.max(0, tintedGrass.width - grassTextureWidth)
      grassTextures = []
      for (let i = 0; i < grassTextureCount; i++) {
        const texture = document.createElement('canvas')
        texture.width = grassTextureWidth
        texture.height = grassTextureHeight
        const textureContext = texture.getContext('2d')
        if (!textureContext) continue
        const sourceX = (i / (grassTextureCount - 1)) * maxSourceX
        textureContext.drawImage(tintedGrass, sourceX, 0, grassTextureWidth, tintedGrass.height, 0, 0, texture.width, texture.height)
        textureContext.globalCompositeOperation = 'destination-in'
        const edgeMask = textureContext.createLinearGradient(0, 0, texture.width, 0)
        edgeMask.addColorStop(0, 'rgba(255,255,255,0)')
        edgeMask.addColorStop(.16, 'rgba(255,255,255,1)')
        edgeMask.addColorStop(.84, 'rgba(255,255,255,1)')
        edgeMask.addColorStop(1, 'rgba(255,255,255,0)')
        textureContext.fillStyle = edgeMask
        textureContext.fillRect(0, 0, texture.width, texture.height)
        const rootFade = textureContext.createLinearGradient(0, texture.height * .84, 0, texture.height)
        rootFade.addColorStop(0, 'rgba(255,255,255,1)')
        rootFade.addColorStop(1, 'rgba(255,255,255,0)')
        textureContext.fillStyle = rootFade
        textureContext.fillRect(0, 0, texture.width, texture.height)
        textureContext.globalCompositeOperation = 'source-over'
        grassTextures.push(texture)
      }
      grassReady = true
    }

    randomSource.onload = makeGrassArt
    randomSource.src = '/grass-meadow.png'
    if (randomSource.complete && randomSource.naturalWidth) makeGrassArt()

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

    const horizonAt = (x) => .625 - .052 * Math.sin(x * Math.PI * 2) ** 2 - .012 * Math.sin(x * Math.PI * 4)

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

    const resize = () => {
      const rect = field.getBoundingClientRect()
      const nextWidth = rect.width
      const nextHeight = rect.height
      if (!nextWidth || !nextHeight) return
      const dpr = Math.min(window.devicePixelRatio || 1, 1.15)
      const nextCanvasWidth = Math.round(nextWidth * dpr)
      const nextCanvasHeight = Math.round(nextHeight * dpr)
      const layoutChanged = nextWidth !== width || nextHeight !== height
      const backingSizeChanged = canvas.width !== nextCanvasWidth || canvas.height !== nextCanvasHeight
      // Assigning canvas.width/height clears the whole frame. Mobile browsers
      // can emit repeated resize events while the address bar moves during a
      // touch scroll, even when the hero itself has not changed size.
      if (!layoutChanged && !backingSizeChanged) return
      width = nextWidth
      height = nextHeight
      if (backingSizeChanged) {
        canvas.width = nextCanvasWidth
        canvas.height = nextCanvasHeight
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (!layoutChanged) return

      let seed = 48271
      const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
      const rows = isPhone ? 5 : 6
      const columns = Math.max(isPhone ? 14 : 26, Math.ceil(width / (isPhone ? 28 : 50)))
      const spacing = width / columns
      grass = []
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const depth = .08 + random() * .92
          const x = clamp((column + (row % 2) * .5 + (random() - .5) * .56) * spacing, 0, width)
          grass.push({
            x,
            rootY: height * (.9 + random() * .1),
            height: height * (.2 + depth * .29) * (.8 + random() * .4),
            textureIndex: Math.floor(random() * grassTextureCount),
            depth,
            phase: random() * Math.PI * 2,
            speed: .46 + random() * .66,
            flexibility: .66 + random() * .68,
            stiffness: 4.3 + random() * 3.5,
            damping: 3.7 + random() * 1.8,
            mass: .82 + random() * .72,
            restAngle: (random() - .5) * .05,
            flip: random() < .42,
            angle: 0,
            velocity: 0,
          })
        }
      }
      grass.sort((a, b) => a.rootY - b.rootY)
    }

    const drawGrass = (dt) => {
      if (!grassReady) return
      for (const bladeCluster of grass) {
        const texture = grassTextures[bladeCluster.textureIndex]
        if (!texture) continue
        const breeze = Math.sin(tick * bladeCluster.speed + bladeCluster.phase + bladeCluster.x * .003) * .018
        const gust = wind * bladeCluster.flexibility * (.16 + bladeCluster.depth * .25)
        const desiredAngle = clamp(bladeCluster.restAngle + gust + breeze, -.43, .43)
        const acceleration = ((desiredAngle - bladeCluster.angle) * bladeCluster.stiffness - bladeCluster.velocity * bladeCluster.damping) / bladeCluster.mass
        bladeCluster.velocity += acceleration * dt
        bladeCluster.angle = clamp(bladeCluster.angle + bladeCluster.velocity * dt, -.46, .46)

        const drawWidth = texture.width * bladeCluster.height / texture.height
        ctx.save()
        ctx.translate(bladeCluster.x, bladeCluster.rootY)
        ctx.rotate(bladeCluster.angle)
        if (bladeCluster.flip) ctx.scale(-1, 1)
        ctx.globalAlpha = (.46 + bladeCluster.depth * .38) * (dark ? .94 : .88)
        ctx.drawImage(texture, -drawWidth / 2, -bladeCluster.height, drawWidth, bladeCluster.height)
        ctx.restore()
      }
      ctx.globalAlpha = 1
    }

    const draw = (now = performance.now()) => {
      frame = 0
      if (!alive || !visible || scrolling) return
      const frameInterval = width <= 640 ? 1000 / 24 : 1000 / 30
      if (now - lastFrame < frameInterval) {
        frame = window.requestAnimationFrame(draw)
        return
      }
      const dt = Math.min(.045, Math.max(.008, (now - (lastFrame || now)) / 1000))
      lastFrame = now
      tick += dt
      wind += (targetWind - wind) * (1 - Math.exp(-dt * 5.5))
      targetWind *= Math.exp(-dt * 1.55)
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
        if (Math.abs(velocityX) > 28) {
          const strength = Math.min(1, Math.max(.38, Math.abs(velocityX) / 620))
          targetWind = Math.sign(velocityX) * strength
        }
      }
      lastX = x
      lastTime = event.timeStamp
    }
    const pointerLeave = () => { targetWind = 0; lastX = 0; lastTime = 0 }
    const pauseWhileScrolling = () => {
      if (!isPhone) return
      scrolling = true
      if (frame) { window.cancelAnimationFrame(frame); frame = 0 }
      window.clearTimeout(scrollEndTimer)
      scrollEndTimer = window.setTimeout(() => {
        scrolling = false
        lastFrame = 0
        if (visible && !frame) frame = window.requestAnimationFrame(draw)
      }, 180)
    }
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
    window.addEventListener('scroll', pauseWhileScrolling, { passive: true })
    window.addEventListener('resize', resize)
    frame = window.requestAnimationFrame(draw)

    return () => {
      alive = false
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      field.removeEventListener('pointermove', pointerMove)
      field.removeEventListener('pointerleave', pointerLeave)
      window.removeEventListener('scroll', pauseWhileScrolling)
      window.removeEventListener('resize', resize)
      window.clearTimeout(scrollEndTimer)
      window.cancelAnimationFrame(frame)
      randomSource.onload = null
    }
  }, [theme, fieldRef])

  return <canvas className="flower-field-canvas" ref={canvasRef} aria-hidden="true" />
}
