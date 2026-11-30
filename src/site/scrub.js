// 滚动播放的视频（清晰的实拍素材，一帧一帧跟着滚动走）。帧在 public/assets/scrub/<名字>/0001.webp …
// createClip：按需加载一段素材（先每 8 帧取一张，再逐级补齐），at(p) 返回离进度 p 最近的一帧。
export function createClip(name, n = 72) {
  const frames = new Array(n).fill(null)
  let started = false
  const load = (i) => new Promise((res) => { if (frames[i]) return res(); const im = new Image(); im.decoding = 'async'; im.onload = () => { frames[i] = im; res() }; im.onerror = () => res(); im.src = `/assets/scrub/${name}/${String(i + 1).padStart(4, '0')}.webp` })
  return {
    async start(onFrame) {
      if (started) return
      started = true
      const order = []
      for (let step = 8; step >= 1; step = Math.floor(step / 2)) for (let i = 0; i < n; i += step) if (!order.includes(i)) order.push(i)
      for (let k = 0; k < order.length; k += 4) { await Promise.all(order.slice(k, k + 4).map(load)); if (onFrame) onFrame() }
    },
    at(p) {
      const want = Math.round(Math.min(1, Math.max(0, p)) * (n - 1))
      for (let d = 0; d < n; d++) { if (frames[want - d]) return [want - d, frames[want - d]]; if (frames[want + d]) return [want + d, frames[want + d]] }
      return null
    },
  }
}

// 页面里的小块视频：<canvas class="scrub" data-src="/assets/scrub/traffic" data-count="72"></canvas>
// 这块画面从屏幕下方进来到从上方出去，正好把整段视频播一遍；往回滚就倒着放。
export function initScrub(root = document) {
  const items = [...root.querySelectorAll('canvas.scrub')].filter((c) => !c.dataset.ready).map((cv) => {
    cv.dataset.ready = '1'
    const clip = createClip(cv.dataset.src.split('/').pop(), +cv.dataset.count), ctx = cv.getContext('2d')
    let shown = -1
    function draw() {
      const r = cv.getBoundingClientRect(), vh = window.innerHeight
      if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) return
      clip.start(draw)
      const f = clip.at((vh - r.top) / (vh + r.height))
      if (!f || f[0] === shown) return
      shown = f[0]
      if (cv.width !== f[1].naturalWidth) { cv.width = f[1].naturalWidth; cv.height = f[1].naturalHeight }
      ctx.drawImage(f[1], 0, 0)
    }
    return draw
  })
  if (!items.length) return
  const tick = () => items.forEach((d) => d())
  window.addEventListener('scroll', tick, { passive: true })
  window.addEventListener('resize', tick)
  tick()
}

// 整页的视频背景：<div class="pg-bgv"></div> + 各段落上的 data-clip="street"。
// 屏幕正中是哪一段，就显示哪一段的素材；素材的进度跟着这一段滚过屏幕的进度走。
export function initVideoBackdrop() {
  const host = document.querySelector('.pg-bgv')
  const secs = [...document.querySelectorAll('[data-clip]')]
  if (!host || !secs.length) return
  const players = {}
  for (const s of secs) {
    const name = s.dataset.clip
    if (players[name]) continue
    const cv = document.createElement('canvas')
    host.appendChild(cv)
    players[name] = { cv, ctx: cv.getContext('2d'), clip: createClip(name), shown: -1 }
  }
  function tick() {
    const vh = window.innerHeight
    let best = secs[0], bd = 1e9
    for (const s of secs) { const r = s.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - vh / 2); if (d < bd) { bd = d; best = s } }
    const r = best.getBoundingClientRect()
    for (const name in players) {
      const pl = players[name], on = name === best.dataset.clip
      pl.cv.style.opacity = on ? '1' : '0'
      if (!on) continue
      pl.clip.start(tick)
      const f = pl.clip.at((vh - r.top) / (vh + r.height))
      if (!f || f[0] === pl.shown) continue
      pl.shown = f[0]
      if (pl.cv.width !== f[1].naturalWidth) { pl.cv.width = f[1].naturalWidth; pl.cv.height = f[1].naturalHeight }
      pl.ctx.drawImage(f[1], 0, 0)
    }
  }
  window.addEventListener('scroll', tick, { passive: true })
  window.addEventListener('resize', tick)
  tick()
}
