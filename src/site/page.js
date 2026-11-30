// 构建、合作等内页：顶栏 + 随滚动变化的真实地图背景（平面 / 实景可切换）+ 滚动播放的视频。
// <body data-field="5" data-city="nyc"> 选地图的读法和城市（见 field.js）。
// 段落上的 data-side="left|right|center" 表示文字在哪一侧：地图往另一侧让。
import { initChrome, EN } from './chrome.js'
import { createField, mountStyleSwitch } from './field.js'
import { initScrub, initVideoBackdrop } from './scrub.js'
import { createSkyFloat } from './skyfloat.js'

initChrome()
initScrub()
initVideoBackdrop()
const canvas = document.getElementById('field')
const mode = Number(document.body.dataset.field || 5)
const cityName = document.body.dataset.city || 'nyc'
const field = canvas ? createField(canvas, { cityA: cityName, cityB: cityName, mode, tilt: 1 }) : null
if (canvas && !field) document.documentElement.classList.add('no-webgl')
mountStyleSwitch(field, { en: EN })
// <body data-sky="1">：背景是悬在云海上的城（src/site/skyfloat.js）——一张真实的香港夜景照片做成的图像效果，
// 跟着页面滚动往前推，鼠标带一点视差。以前那版 Blender 渲染的穿行镜头（scripts/blender/skycity.py）不再用。
let sky = null
if (document.body.dataset.sky && document.getElementById('sky')) {
  sky = createSkyFloat(document.getElementById('sky'), { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, onReady: () => document.documentElement.classList.add('sky-ready') })
  if (!sky) document.documentElement.classList.add('no-webgl')
  const credit = document.createElement('p'); credit.className = 'mapcredit'
  credit.innerHTML = (EN ? 'Photo: ' : '照片：') + '<a href="https://commons.wikimedia.org/wiki/File:2024-12-27_View_of_Central_and_Sheung_Wan_from_Kowloon_Public_Pier_at_night_2.jpg" target="_blank" rel="noopener">Alexkom000</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>' + (EN ? ' · cut out and composited' : ' · 经裁切与合成')
  document.body.appendChild(credit)
}

const plates = [...document.querySelectorAll('.pg-plate, .phone')]
const sections = [...document.querySelectorAll('[data-side]')]
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
function onScroll() {
  const vh = window.innerHeight, vw = window.innerWidth, y = window.scrollY
  const max = Math.max(1, document.documentElement.scrollHeight - vh)
  const p = Math.min(1, y / max)
  if (field) {
    let side = 'left', bd = 1e9, dimK = 0.45
    for (const el of sections) { const r = el.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - vh / 2); if (d < bd) { bd = d; side = el.dataset.side; dimK = el.dataset.dim ? +el.dataset.dim : 0.45 } }
    const wide = vw > 860
    const cam = field.along(cityName, 0.1 + p * 0.8)          // 镜头沿这座城市里一条真实的路线慢慢走
    // 每一段换一个俯角：有的几乎垂直往下看，有的斜着看过去
    const tilt = y < vh * 0.8 ? 1 - smooth(y / (vh * 0.8)) : (side === 'center' ? 0.55 : side === 'right' ? 0.3 : 0)
    field.set({ ax: cam[0], ay: cam[1], bx: cam[0], by: cam[1], prog: p, tilt, dim: dimK * smooth(y / vh), shift: wide ? (side === 'left' ? 0.3 : side === 'right' ? -0.3 : 0) : 0, span: wide ? 0.26 : 0.34 })
  }
  if (sky) {
    let side = 'left', bd = 1e9, dimK = 0.45
    for (const el of sections) { const r = el.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - vh / 2); if (d < bd) { bd = d; side = el.dataset.side; dimK = el.dataset.dim ? +el.dataset.dim : 0.45 } }
    document.body.dataset.skyside = side
    sky.set({ p, shift: vw > 860 ? (side === 'left' ? 1 : side === 'right' ? -1 : 0) : 0, dim: dimK * smooth(y / vh) })
  }
  if (!reduced) {
    plates.forEach((el, i) => {
      const r = el.getBoundingClientRect()
      const k = (r.top + r.height / 2 - vh / 2) / vh
      el.style.setProperty('--py', `${(k * -(el.classList.contains('phone') ? 28 + (i % 3) * 22 : 46)).toFixed(1)}px`)
      el.style.setProperty('--pr', `${(k * (i % 2 ? 1.6 : -1.6)).toFixed(2)}deg`)
    })
  }
}
window.addEventListener('scroll', onScroll, { passive: true })
window.addEventListener('resize', onScroll)
onScroll()
setInterval(onScroll, 500)   // 路线数据是异步到的，到了以后镜头要归位

// 段落旁边的实拍：滚到眼前才开始放，离开就停（省电，也不抢流量）
{
  const vids = [...document.querySelectorAll('video[data-play]')]
  if (vids.length && 'IntersectionObserver' in window) {
    const vo = new IntersectionObserver((es) => es.forEach((e) => { const v = e.target; if (e.isIntersecting && !reduced) { v.preload = 'auto'; v.play().catch(() => {}) } else v.pause() }), { threshold: 0.25 })
    vids.forEach((v) => vo.observe(v))
  }
}
// 构建页的 AI 角色转台：滚到眼前才加载；箭头换人，色块换颜色，两个图标开关向导和天气
{
  const box = document.querySelector('[data-aicast]')
  if (box && 'IntersectionObserver' in window) {
    const stage = box.querySelector('.aicast__stage'), dots = box.querySelector('.aicast__dots')
    const WX = ['clear', 'rain', 'snow', 'fog']
    let api = null, loading = false, auto = 0, touched = false
    const mark = (i) => dots.querySelectorAll('i').forEach((d, n) => d.classList.toggle('is-on', n === i))
    const step = async (d) => { if (api) mark(await api.next(d)) }
    const start = async () => {
      if (!api && !loading) {
        loading = true
        try { const m = await import('./aichar.js'); api = await m.mountAIStage(stage, { mode: 'config', reduced }) } catch (e) { console.warn('[ai] 转台没有启动', e) }
        if (!api) { box.classList.add('is-off'); return }
        box.classList.add('is-ready'); dots.innerHTML = Array.from({ length: api.count }, () => '<i></i>').join(''); mark(0)
      }
      if (api) { api.run(true); clearInterval(auto); if (!touched && !reduced) auto = setInterval(() => step(1), 4600) }   // 没人碰的时候自己轮着换
    }
    new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) start(); else { clearInterval(auto); if (api) api.run(false) } }), { threshold: 0.25 }).observe(box)
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || !api) return
      touched = true; clearInterval(auto)
      if (b.dataset.step) step(Number(b.dataset.step))
      else if (b.dataset.color) { api.color(b.dataset.color); box.querySelectorAll('[data-color]').forEach((x) => x.classList.toggle('is-on', x === b)) }
      else if (b.dataset.toggle === 'guide') { const on = !b.classList.contains('is-on'); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); api.guide(on) }
      else if (b.dataset.toggle === 'weather') { const w = WX[(WX.indexOf(api.weather) + 1) % WX.length]; api.setWeather(w); b.classList.toggle('is-on', w !== 'clear') }
    })
  }
}
const rv = document.querySelectorAll('.rv')
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' })
  rv.forEach((el) => io.observe(el))
} else rv.forEach((el) => el.classList.add('is-in'))
