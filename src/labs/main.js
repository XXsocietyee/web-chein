// 小游戏页：选一款 → 看封面 → 点“开始玩”才加载游戏（游戏在 iframe 里，互不影响）。
import QRCode from 'qrcode'
import { initChrome, EN, lenis } from '../site/chrome.js'
import { createSequins } from '../site/sequins.js'
import { GAMES_CATALOG as GAMES } from './games-catalog.js'

initChrome()
const $ = (s) => document.querySelector(s)
// 背景不是地图了：一面六边形亮片（和开场、标志是同一种东西），压得很暗，跟着鼠标起伏
const field = null
try { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) createSequins($('#field'), { cells: 46, dim: 0.42 }) } catch (e) { /* 没有就是纯黑底 */ }

const t = (g, k) => (EN && g[k + 'En']) || g[k]
const name = (g) => (EN ? g.en : g.title)
const stage = $('#stage'), shelf = $('#shelf')
let cur = GAMES.find((g) => g.id === new URLSearchParams(location.search).get('game')) || GAMES[0]
let frame = null

// 左边按“这类游戏能帮门店做什么”分组
const groups = [...new Set(GAMES.map((g) => g.use))]
shelf.innerHTML = groups.map((u) => { const gs = GAMES.filter((g) => g.use === u); return `<li class="ar-group"><p>${EN ? gs[0].useEn : u}</p>${gs.map((g) => `<button type="button" data-id="${g.id}"><i>${g.num}</i><b>${name(g)}</b><span>${t(g, 'badge')}${EN ? '' : ' · ' + g.en}</span></button>`).join('')}</li>` }).join('')

// 背景地图：每款游戏停在真实路线上的不同位置
function aim() {
  if (!field) return
  const i = GAMES.indexOf(cur), c = field.along('nyc', (i + 0.5) / GAMES.length)
  field.set({ prog: (i + 1) / GAMES.length, ax: c[0], ay: c[1], bx: c[0], by: c[1] })
}
function stop() {
  if (frame) { frame.remove(); frame = null }
  stage.classList.remove('is-playing')
  document.documentElement.classList.remove('is-playing')
  if (lenis) lenis.start()
  $('#stopBtn').hidden = true
}
function show(g, push) {
  stop()
  cur = g
  $('#poster').src = g.cover
  $('#poster').style.filter = g.tint ? `${g.tint} brightness(0.78)` : ''
  $('#pNo').textContent = `${g.num} / 0${GAMES.length}`
  $('#pTitle').textContent = name(g)
  $('#pTag').textContent = EN ? t(g, 'badge') : `${g.badge} · ${g.en}`
  $('#gDesc').textContent = t(g, 'desc')
  $('#gKeys').textContent = t(g, 'keys')
  $('#gCredit').textContent = `${EN ? 'Original' : '原作'}：${t(g, 'credit')}`
  $('#gUse').textContent = t(g, 'useNote') || ''
  const qr = $('#qr')
  qr.hidden = !g.qr
  if (g.qr) QRCode.toCanvas(qr.querySelector('canvas'), location.origin + g.src, { width: 132, margin: 1, color: { dark: '#0a0a0a', light: '#f2efe8' } }).catch(() => {})
  shelf.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.id === g.id ? 'true' : 'false'))
  if (push) { try { history.replaceState(null, '', `${location.pathname}?game=${g.id}`) } catch (e) { /* 忽略 */ } }
  aim()
}
function play() {
  if (frame) return
  frame = document.createElement('iframe')
  frame.title = name(cur)
  frame.allow = 'fullscreen; autoplay; gamepad'
  frame.src = cur.src
  if (cur.tint) frame.style.filter = cur.tint
  stage.appendChild(frame)
  stage.classList.add('is-playing')
  // 开玩以后页面固定住：不能滚、不会被方向键或手指带走
  const top = stage.getBoundingClientRect().top + window.scrollY - Math.max(12, (window.innerHeight - stage.offsetHeight) / 2)
  if (lenis) { lenis.scrollTo(top, { immediate: true, force: true }); lenis.stop() } else window.scrollTo(0, top)
  document.documentElement.classList.add('is-playing')
  $('#stopBtn').hidden = false
  frame.addEventListener('load', () => frame && frame.focus())
}

shelf.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (b) show(GAMES.find((g) => g.id === b.dataset.id), true)
})
$('#playBtn').addEventListener('click', play)
$('#stopBtn').addEventListener('click', stop)
$('#fsBtn').addEventListener('click', () => {
  play()
  const fn = stage.requestFullscreen || stage.webkitRequestFullscreen
  if (fn) fn.call(stage)
  if (frame) frame.focus()
})
show(cur, false)
setTimeout(aim, 1200)   // 路线数据到了以后，镜头归位

const rv = document.querySelectorAll('.rv')
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' })
  rv.forEach((el) => io.observe(el))
} else rv.forEach((el) => el.classList.add('is-in'))
if (new URLSearchParams(location.search).has('play')) play()
