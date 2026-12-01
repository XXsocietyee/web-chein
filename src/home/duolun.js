// 首页“怎么玩”一段的影片：一条预先渲染好的多伦路（Blender，白线和光点，纯黑底），钉在屏幕上，跟着滚动一帧一帧播。
// 帧在 public/assets/film/duolun/0001.webp …，张数、尺寸和版本都从旁边的 manifest.json 读（以后换成更多帧的版本，这里不用改）。
// 先取第一帧和每隔 8 帧的一张（很快就能拖动），再把中间的补齐；没到的帧先用离它最近的一张。
// still：省流量、减少动效时只取最后一帧（钟楼那一张），不跟着滚动播。
const DIR = '/assets/film/duolun/'

export function createDuolunFilm({ canvas, still = false }) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const api = { ready: false, count: 0, start, fill, set, resize }
  if (!ctx) return api
  let frames = [], n = 0, iw = 1280, ih = 720, ver = ''
  let started = false, filling = false
  let want = 0, drawn = -1, cw = 0, ch = 0

  const url = (i) => `${DIR}${String(i + 1).padStart(4, '0')}.webp${ver}`
  function load(i) {
    return new Promise((resolve) => {
      if (frames[i]) return resolve()
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => { frames[i] = img; api.ready = true; paint(true); resolve() }
      img.onerror = () => resolve()
      img.src = url(i)
    })
  }
  const batch = async (list, size) => { for (let k = 0; k < list.length; k += size) await Promise.all(list.slice(k, k + size).map(load)) }

  // 离想要的那一帧最近的、已经到了的一帧
  function nearest(i) {
    for (let d = 0; d < n; d++) {
      if (i - d >= 0 && frames[i - d]) return i - d
      if (i + d < n && frames[i + d]) return i + d
    }
    return -1
  }

  // 铺满画布、不变形，以画面正中（街心）为准裁切；画布按屏幕像素密度来，最多两倍
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr)
    if (!w || !h || (w === cw && h === ch)) return
    cw = canvas.width = w; ch = canvas.height = h
    paint(true)
  }
  function paint(force) {
    if (!n || !cw) return
    const i = nearest(still ? n - 1 : want)
    if (i < 0 || (i === drawn && !force)) return
    drawn = i
    const s = Math.max(cw / iw, ch / ih), w = iw * s, h = ih * s
    ctx.drawImage(frames[i], (cw - w) / 2, (ch - h) / 2, w, h)
  }

  // p：0…1，影片播到哪里
  function set(p) {
    if (!n || still) return
    want = Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))))
    paint(false)
  }

  // 第一步：读 manifest，取第一帧和每隔 8 帧的一张
  async function start() {
    if (started) return
    started = true
    try {
      const r = await fetch(DIR + 'manifest.json')
      if (!r.ok) return
      const m = await r.json()
      n = api.count = Math.max(0, m.frames | 0); iw = m.w || iw; ih = m.h || ih
      ver = m.version ? '?v=' + encodeURIComponent(m.version) : ''   // 换了新版本的帧（文件名不变），地址跟着变，不会读到旧缓存
    } catch (e) { return }
    if (!n) return
    frames = new Array(n).fill(null)
    resize()
    if (still) { await load(n - 1); return }
    await load(Math.min(n - 1, want))
    const coarse = []
    for (let i = 0; i < n; i += 8) coarse.push(i)
    coarse.push(n - 1)
    await batch(coarse, 4)
    if (filling) fillRest()
  }
  // 第二步：把中间的帧补齐（快滚到这一段时才开始）
  function fill() {
    if (filling || still) return
    filling = true
    if (n) fillRest()
  }
  function fillRest() {
    const rest = []
    for (let i = 0; i < n; i++) if (!frames[i]) rest.push(i)
    rest.sort((a, b) => Math.abs(a - want) - Math.abs(b - want))   // 从眼前这一帧往两边补
    batch(rest, 4)
  }

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas)
  else window.addEventListener('resize', resize)
  return api
}
