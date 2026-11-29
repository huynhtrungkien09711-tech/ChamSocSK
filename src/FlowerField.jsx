import { useEffect, useRef } from 'react'

const flowerSources = [
  '/models/flowers/vecteezy_colored-pink-flower-with-leaf-icon-isolated-cartoon-branch_75890168.png',
  '/models/flowers/vecteezy_floral-watercolor-wedding-invitation-template_53337587.png',
  '/models/flowers/vecteezy_lilac-beauty-flower_4622412.png',
  '/models/flowers/vecteezy_natural-flower-icon_10826145.png',
]

export default function FlowerField({ theme, fieldRef }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const field = fieldRef.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !field || !ctx) return

    let width = 0
    let height = 0
    let flowers = []
    let frame = 0
    let wind = 0
    let targetWind = 0
    let tick = 0
    let lastX = 0
    let lastTime = 0
    let lastFrame = 0
    let alive = true
    let visible = true
    let scrolling = false
    let scrollEndTimer = 0
    const isPhone = window.matchMedia('(max-width: 640px)').matches
    const dark = theme === 'dark'
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
    const horizonAt = (x) => .625 - .052 * Math.sin(x * Math.PI * 2) ** 2 - .012 * Math.sin(x * Math.PI * 4)
    const images = flowerSources.map((source) => {
      const image = new Image()
      image.src = source
      return image
    })
    const filteredImages = images.map(() => null)
    const flowerFilters = dark
      ? [
          'saturate(.72) contrast(.90) brightness(.90) sepia(.08)',
          'saturate(.70) contrast(.89) brightness(.89) sepia(.12)',
          'saturate(.74) contrast(.91) brightness(.91) sepia(.04)',
          'saturate(.70) contrast(.89) brightness(.90) sepia(.12)',
        ]
      : [
          'saturate(.73) contrast(.90) brightness(.96) sepia(.07)',
          'saturate(.70) contrast(.89) brightness(.96) sepia(.12)',
          'saturate(.75) contrast(.90) brightness(1) sepia(.04)',
          'saturate(.70) contrast(.89) brightness(.96) sepia(.12)',
        ]

    const prepareFilteredImage = (image, index) => {
      if (!alive || !image.complete || !image.naturalWidth) return
      const tinted = document.createElement('canvas')
      tinted.width = image.naturalWidth
      tinted.height = image.naturalHeight
      const tintContext = tinted.getContext('2d')
      if (!tintContext) return
      tintContext.filter = flowerFilters[index]
      tintContext.drawImage(image, 0, 0)
      tintContext.filter = 'none'
      filteredImages[index] = tinted
    }

    images.forEach((image, index) => {
      image.onload = () => prepareFilteredImage(image, index)
      if (image.complete && image.naturalWidth) prepareFilteredImage(image, index)
    })

    const resize = () => {
      const rect = field.getBoundingClientRect()
      width = rect.width
      height = rect.height
      if (!width || !height) return
      const dpr = Math.min(window.devicePixelRatio || 1, 1.15)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      let seed = 48271
      const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
      const rows = width <= 640 ? 18 : 15
      flowers = []
      for (let row = 0; row < rows; row++) {
        const depth = row / (rows - 1)
        const spacing = width <= 640 ? 18 + depth * 12 : 23 + depth * 15
        const columns = Math.ceil(width / spacing)
        for (let column = 0; column < columns; column++) {
          const x = clamp(((column + (row % 2) * .5 + (random() - .5) * .56) / columns) * width, 0, width)
          const ridge = horizonAt(x / Math.max(1, width))
          const size = (0.052 + depth * .14) * (.76 + random() * .48)
          flowers.push({
            x: x + (random() - .5) * spacing * .25,
            y: height * (ridge + .090 + depth * .30 + (random() - .5) * .018),
            height: height * size,
            image: Math.floor(random() * images.length),
            depth,
            phase: random() * Math.PI * 2,
            speed: .72 + random() * .8,
            flexibility: .68 + random() * .68,
            stiffness: 5.4 + random() * 5.5,
            damping: 2.5 + random() * 1.8,
            mass: .78 + random() * .72,
            lean: (random() - .5) * .12,
            angle: 0,
            velocity: 0,
          })
        }
      }
      flowers.sort((a, b) => a.y - b.y)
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

    const drawFlowers = (dt) => {
      for (const flower of flowers) {
        const sourceImage = images[flower.image]
        if (!sourceImage.complete || !sourceImage.naturalWidth) continue
        const image = filteredImages[flower.image] || sourceImage

        const breeze = Math.sin(tick * flower.speed + flower.phase + flower.x * .003) * .022
        const calmLean = flower.lean * (1 - clamp(Math.abs(wind) * 2.2, 0, 1))
        const desiredAngle = clamp(calmLean + wind * flower.flexibility * (.78 + flower.depth * .22) + breeze, -.62, .62)
        const acceleration = ((desiredAngle - flower.angle) * flower.stiffness - flower.velocity * flower.damping) / flower.mass
        flower.velocity += acceleration * dt
        flower.angle = clamp(flower.angle + flower.velocity * dt, -.64, .64)

        const drawHeight = flower.height
        const drawWidth = drawHeight * sourceImage.naturalWidth / sourceImage.naturalHeight
        ctx.save()
        ctx.translate(flower.x, flower.y)
        // Canvas rotation is positive clockwise, so rightward pointer movement bends flowers right.
        ctx.rotate(flower.angle)
        ctx.globalAlpha = (dark ? .72 : .64) + flower.depth * (dark ? .26 : .30)
        ctx.drawImage(image, -drawWidth / 2, -drawHeight, drawWidth, drawHeight)
        ctx.restore()
      }
      ctx.globalAlpha = 1
    }

    const draw = (now = performance.now()) => {
      frame = 0
      if (!alive || !visible || scrolling) return
      const frameInterval = width <= 640 ? 1000 / 24 : 1000 / 36
      if (now - lastFrame < frameInterval) {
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
      drawFlowers(dt)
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
      images.forEach((image) => { image.onload = null })
    }
  }, [theme, fieldRef])

  return <canvas className="flower-field-canvas" ref={canvasRef} aria-hidden="true" />
}
