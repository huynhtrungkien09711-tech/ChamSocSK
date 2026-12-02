import { useEffect, useRef } from 'react'
import moonModel from '../model/moon/vecteezy_white-full-moon_16762887.jpg'
import sunModel from '../model/sun/Screenshot 2026-12-02 220845.png'

export default function FlowerField({ theme, fieldRef }) {
  const canvasRef = useRef(null)
  const themeRef = useRef(theme)
  themeRef.current = theme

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
    let dark = themeRef.current === 'dark'
    let celestialProgress = dark ? 1 : 0
    let transitionFrom = celestialProgress
    let transitionTarget = celestialProgress
    let transitionStartedAt = 0
    let sunVisual = null
    let moonVisual = null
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

    const removeImageBackground = (image, tolerance = 48, removeEnclosed = false) => {
      const maxDimension = 512
      const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
      const sourceCanvas = document.createElement('canvas')
      sourceCanvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      sourceCanvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true })
      if (!sourceContext) return null
      sourceContext.drawImage(image, 0, 0, sourceCanvas.width, sourceCanvas.height)

      const frame = sourceContext.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height)
      const pixels = frame.data
      const width = sourceCanvas.width
      const height = sourceCanvas.height
      const pixelCount = width * height
      const background = [pixels[0], pixels[1], pixels[2]]
      const visited = new Uint8Array(pixelCount)
      const toleranceSquared = tolerance * tolerance

      const isBackgroundPixel = (index) => {
        const offset = index * 4
        const red = pixels[offset] - background[0]
        const green = pixels[offset + 1] - background[1]
        const blue = pixels[offset + 2] - background[2]
        return red * red + green * green + blue * blue <= toleranceSquared
      }

      if (removeEnclosed) {
        for (let index = 0; index < pixelCount; index++) {
          if (isBackgroundPixel(index)) visited[index] = 1
        }
      } else {
        const queue = new Int32Array(pixelCount)
        let head = 0
        let tail = 0

        const addBackgroundPixel = (index) => {
          if (visited[index] || !isBackgroundPixel(index)) return
          visited[index] = 1
          queue[tail++] = index
        }

        for (let x = 0; x < width; x++) {
          addBackgroundPixel(x)
          addBackgroundPixel((height - 1) * width + x)
        }
        for (let y = 0; y < height; y++) {
          addBackgroundPixel(y * width)
          addBackgroundPixel(y * width + width - 1)
        }
        while (head < tail) {
          const index = queue[head++]
          const x = index % width
          const y = Math.floor(index / width)
          if (x > 0) addBackgroundPixel(index - 1)
          if (x + 1 < width) addBackgroundPixel(index + 1)
          if (y > 0) addBackgroundPixel(index - width)
          if (y + 1 < height) addBackgroundPixel(index + width)
        }
      }

      let minX = width
      let minY = height
      let maxX = -1
      let maxY = -1
      const fadeStart = Math.min(14, tolerance * 0.45)
      for (let index = 0; index < pixelCount; index++) {
        const offset = index * 4
        if (visited[index]) {
          const red = pixels[offset] - background[0]
          const green = pixels[offset + 1] - background[1]
          const blue = pixels[offset + 2] - background[2]
          const distance = Math.sqrt(red * red + green * green + blue * blue)
          pixels[offset + 3] = Math.round(clamp((distance - fadeStart) / (tolerance - fadeStart), 0, 1) * 255)
        }
        if (pixels[offset + 3] <= 4) continue
        const x = index % width
        const y = Math.floor(index / width)
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
      }
      if (maxX < minX || maxY < minY) return sourceCanvas

      sourceContext.putImageData(frame, 0, 0)
      const padding = 4
      minX = Math.max(0, minX - padding)
      minY = Math.max(0, minY - padding)
      maxX = Math.min(width - 1, maxX + padding)
      maxY = Math.min(height - 1, maxY + padding)
      const cutout = document.createElement('canvas')
      cutout.width = maxX - minX + 1
      cutout.height = maxY - minY + 1
      const cutoutContext = cutout.getContext('2d')
      if (!cutoutContext) return sourceCanvas
      cutoutContext.drawImage(sourceCanvas, minX, minY, cutout.width, cutout.height, 0, 0, cutout.width, cutout.height)
      return cutout
    }

    const sunLoader = new Image()
    sunLoader.onload = () => { if (alive) sunVisual = removeImageBackground(sunLoader, 48, true) }
    sunLoader.src = sunModel
    const moonLoader = new Image()
    moonLoader.onload = () => { if (alive) moonVisual = removeImageBackground(moonLoader, 22) }
    moonLoader.src = moonModel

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

    const farPeaks = [[0,.51],[.08,.46],[.15,.49],[.25,.34],[.32,.43],[.4,.3],[.48,.46],[.57,.39],[.65,.49],[.75,.31],[.84,.44],[.92,.35],[1,.46]]
    const nearPeaks = [[0,.57],[.1,.52],[.2,.55],[.3,.45],[.39,.54],[.49,.43],[.58,.52],[.68,.47],[.78,.57],[.88,.46],[1,.54]]
    const ridgeAt = (points, x) => {
      for (let i = 1; i < points.length; i++) {
        const [rightX, rightY] = points[i]
        const [leftX, leftY] = points[i - 1]
        if (x <= rightX) {
          const progress = (x - leftX) / (rightX - leftX)
          return leftY + (rightY - leftY) * progress
        }
      }
      return points[points.length - 1][1]
    }

    const drawCelestialBodies = () => {
      if (!sunVisual && !moonVisual) return
      const centerX = width * .65
      const centerRatio = centerX / width
      const ridgeY = height * ridgeAt(nearPeaks, centerRatio)
      const bodyHeight = Math.min(width * (isPhone ? .16 : .18), height * .18, 142) * 1.3
      const tuckDistance = bodyHeight * .08

      const drawBody = (visual, y, alpha, glowColor) => {
        if (!visual || alpha <= .005) return
        const bodyWidth = bodyHeight * visual.width / visual.height
        const glowRadius = bodyHeight * .92
        const glow = ctx.createRadialGradient(centerX, y, bodyHeight * .12, centerX, y, glowRadius)
        glow.addColorStop(0, glowColor)
        glow.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.save()
        ctx.globalAlpha = alpha * .8
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(centerX, y, glowRadius, 0, Math.PI * 2)
        ctx.fill()
        ctx.filter = 'saturate(.82) contrast(.9) brightness(.97)'
        ctx.drawImage(visual, centerX - bodyWidth / 2, y - bodyHeight / 2, bodyWidth, bodyHeight)
        ctx.restore()
      }

      const sunY = ridgeY + tuckDistance * celestialProgress
      const moonY = ridgeY + tuckDistance * (1 - celestialProgress)
      drawBody(sunVisual, sunY, 1 - celestialProgress, 'rgba(255,191,81,.18)')
      drawBody(moonVisual, moonY, celestialProgress, 'rgba(217,231,255,.16)')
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
      drawCelestialBodies()
      drawMountainLayer(farPeaks, dark ? '#343741' : '#91a39a')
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
      const requestedDark = themeRef.current === 'dark'
      if (requestedDark !== dark) {
        dark = requestedDark
        makeGrassArt()
        transitionFrom = celestialProgress
        transitionTarget = dark ? 1 : 0
        transitionStartedAt = now
      }
      if (celestialProgress !== transitionTarget) {
        const progress = clamp((now - transitionStartedAt) / 1400, 0, 1)
        const eased = progress * progress * progress * (progress * (progress * 6 - 15) + 10)
        celestialProgress = transitionFrom + (transitionTarget - transitionFrom) * eased
      }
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
      sunLoader.onload = null
      moonLoader.onload = null
    }
  }, [fieldRef])

  return <canvas className="flower-field-canvas" ref={canvasRef} aria-hidden="true" />
}
