// 城瘾首页：DOM 内容、滚动进度、调频小游戏。三维世界在 world.js，按需加载。
import data from '../web/live-games.json'
import routes from './routes-lite.json'   // 由 gen-routes-lite.mjs 从 src/topicmap/routes.json 抽出来的；城市数、路线数都从它数
import { initSmoothScroll, initClickFeedback, initMagnet } from '../site/chrome.js'
import { createSound } from './sound.js'
import { initAI } from './ai.js'
import { createBoot } from './bootfx.js'

const html = document.documentElement
const $ = (s) => document.querySelector(s)
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const lite = html.classList.contains('is-lite')          // 手机、省流量、减少动效：不放开场，三维画面晚一点再接上（index.html 头部的那段脚本定的）
const saveData = html.classList.contains('save-data')
const canHover = window.matchMedia('(hover: hover)').matches

const all = [...data.topics, ...data.templates]
const byId = new Map(all.map((s) => [s.id, s]))
const pick = (ids) => ids.map((id) => byId.get(id)).filter(Boolean)
const topicUrl = (s) => `/topic.html?id=${s.id}`

// 圆环上的十二个故事、列表里的八个、可被调出来的七条信号
const RING = pick([9914101, 9913101, 9914001, 9913901, 9913701, 9914701, 9914801, 9914601, 9913801, 9913601, 990051, 9913501])
const ROWS = pick([9914601, 9914101, 9913101, 9914801, 9913701, 9914001, 9913901, 9914701])
const CLUES = pick([9914601, 9914501, 9914301, 9913101, 9913701, 9914801, 9914401])

// 圆环上那十二张封面缩到卡片大小的一份（src/home/ring，由 gen-ring-covers.py 生成）；列表缩略图和怎么玩的第一张图也用它
const SMALL = import.meta.glob('./ring/*.webp', { eager: true, query: '?url', import: 'default' })
const cover = (s) => SMALL[`./ring/${s.id}.webp`] || s.imgUrl

initSmoothScroll()
initClickFeedback()
initMagnet()

// ── 语言：中文 / English（顶栏切换，记在浏览器里）──────────────────────────────────────────
let LANG = 'zh'
try { LANG = localStorage.getItem('chein_lang') || 'zh' } catch (e) { /* 读不到就用中文 */ }
const EN = LANG === 'en'
const L = (zh, en) => (EN ? en : zh)
const CITY_EN = Object.fromEntries(routes.map((r) => [r.city, r.cityEn]))
const CITY = (c) => (EN ? CITY_EN[c] || c : c)
{
  const btn = $('#langBtn')
  btn.textContent = EN ? '中文' : 'EN'
  if (EN) { btn.setAttribute('aria-label', '中文'); btn.lang = 'zh-CN'; $('#soundBtn').setAttribute('aria-label', 'Sound') }
  btn.addEventListener('click', () => { try { localStorage.setItem('chein_lang', EN ? 'zh' : 'en') } catch (e) { /* 忽略 */ } location.reload() })
}
if (EN) {
  html.lang = 'en'
  html.classList.add('en')
  document.title = 'Chein · Turn the city into a real-world mystery game'
  const T = {
    '.skip': 'Skip to the story list',
    '.ft__credit': 'The 3D city on this page is built on the open-source project <a href="https://github.com/huangserva/manhattan-free-roam" target="_blank" rel="noopener noreferrer">manhattan-free-roam</a> (MIT). Models generated with Tripo, CC BY 4.0. Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors, ODbL.',
    '.boot__line': 'Loading',
    '.hd__nav a[href="/"]': 'Home', '.hd__nav a[href="/topics.html"]': 'Themes', '.hd__nav a[href="/ip.html"]': 'Modes', '.hd__nav a[href="/build.html"]': 'Build', '.hd__nav a[href="/about.html"]': 'Partners',
    '#soundLabel': 'Sound on', '#authLink': 'Sign in',
    '.title': '<span class="title__col">Turn the city into a real-world mystery game</span>',
    '.hero__lead': 'Pick a story and walk it on real streets.<br />Door numbers, reflections and things in shop windows are the clues.',
    '.hero__cta a:nth-child(1)': 'See all themes', '.hero__cta a:nth-child(2)': 'How to play',
    '.street__line': 'Every street<br />hides a story<br />nobody finished.',
    '.street__sub': 'We write them onto real places and wait for you to walk there.',
    '#how h2': 'How to play',
    '#howSteps li:nth-child(1) h3': 'Pick a route',
    '#howSteps li:nth-child(2) h3': 'Get to the corner and find the clues',
    '#howSteps li:nth-child(3) h3': 'Solve the ending, earn the badge', '#howSteps li:nth-child(3) p': 'The clues you find decide the ending.',
    '#signal h2': 'A signal is looking for you',
    '#tuneHelp': 'Drag the dial until the noise becomes a sentence. A stronger signal means you are closer. The stories themselves are written in Chinese.',
    '.tuner__unit': 'MHz', '.tuner__from': 'Signal from <span id="tuneCity"></span>', '#tuneGo': 'Open this story', '#tuneAgain': 'Find another',
    '#stories h2': 'Stories happening in the city now',
    '.rows__all:nth-of-type(1)': 'See all themes', '.rows__all:nth-of-type(2)': 'Read a script: Prefab Life', '.rows__all:nth-of-type(3)': 'Five modes',
    '#ai h2': 'Same street,<br />one more layer',
    '#aiList li:nth-child(1) b': 'AI navigation', '#aiList li:nth-child(2) b': 'AI characters', '#aiList li:nth-child(3) b': 'Live weather', '#aiList li:nth-child(4) b': 'Branching script',
    '#aiList li:nth-child(1) .ai__d': 'Arrows on the pavement lead you to the next stop.',
    '#aiList li:nth-child(2) .ai__d': 'The person at the shop door knows you, and answers back.',
    '#aiList li:nth-child(3) .ai__d': 'Rain, fog and snow change the clues.',
    '#aiList li:nth-child(4) .ai__d': 'Your choices make the route fork.',
    '.ailay__nav b': 'Next stop', '.ailay__who': 'AI shopkeeper', '.ailay__node b': 'Story branch',
    '.go__title': 'Go in.',
    '.go__lead': 'Scan with WeChat to open the mini-program.<br />Themes and passes bought here sync to your phone.',
    '.go__cta a:nth-child(1)': 'Pick a story', '.go__cta a:nth-child(2)': '30-day pass ¥39',
    '.go__partner': 'Want to publish a theme, make your shop a stop, or lead a club?<a href="/build.html">How we operate</a><a href="/about.html">Partner with us</a>',
    '.ft__tag': 'Turn the city into a real-world mystery game.',
    '.ft__nav div:nth-child(1) h3': 'Play', '.ft__nav div:nth-child(2) h3': 'Partners', '.ft__nav div:nth-child(3) h3': 'Help', '.ft__nav div:nth-child(4) h3': 'Terms',
    '.ft__nav div:nth-child(1) a:nth-of-type(1)': 'Themes', '.ft__nav div:nth-child(1) a:nth-of-type(2)': '30-day pass', '.ft__nav div:nth-child(1) a:nth-of-type(3)': 'Five modes',
    '.ft__nav div:nth-child(1) a:nth-of-type(4)': 'Script: Prefab Life',
    '.ft__nav div:nth-child(2) a:nth-of-type(1)': 'How we operate', '.ft__nav div:nth-child(2) a:nth-of-type(2)': 'Partner with us', '.ft__nav div:nth-child(2) a:nth-of-type(3)': 'Creator and merchant console',
    '.ft__nav div:nth-child(3) a:nth-of-type(1)': 'Contact and company', '.ft__nav div:nth-child(3) a:nth-of-type(2)': 'Support and complaints', '.ft__nav div:nth-child(3) a:nth-of-type(3)': 'Help and refunds',
    '.ft__nav div:nth-child(4) a:nth-of-type(1)': 'Terms of service', '.ft__nav div:nth-child(4) a:nth-of-type(2)': 'Privacy policy',
    '.dots a:nth-child(1) span': 'Home', '.dots a:nth-child(2) span': 'Street', '.dots a:nth-child(3) span': 'How', '.dots a:nth-child(4) span': 'Dial',
    '.dots a:nth-child(5) span': 'AI', '.dots a:nth-child(6) span': 'Stories', '.dots a:nth-child(7) span': 'Cities', '.dots a:nth-child(8) span': 'Go',
  }
  for (const [sel, text] of Object.entries(T)) document.querySelectorAll(sel).forEach((el) => { el.innerHTML = text })
}

const state = { T: 0, px: 0, py: 0, pointerIn: false, lightOn: false, dragging: false, tune: 0, locked: false, reduced, saveData }
const sound = createSound()
let world = null

// ── 登录态 ──────────────────────────────────────────
try {
  if (localStorage.getItem('chein_token')) {
    const a = $('#authLink')
    a.textContent = L('我的', 'Me')
    a.href = '/account.html'
  }
} catch (e) { /* 隐私模式下读不到，保持“登录” */ }

// ── 故事列表 ──────────────────────────────────────────
const rows = $('#storyRows')
rows.innerHTML = ROWS.map((s) => `
  <li><a href="${topicUrl(s)}" data-img="${cover(s)}">
    <img class="rows__thumb" src="${cover(s)}" alt="" loading="lazy" width="64" height="64" />
    <span class="rows__name">${s.title}</span>
    <span class="rows__meta rows__city">${CITY(s.city)}</span>
    <span class="rows__meta rows__time">${s.duration}${L(' 分钟', ' min')}</span>
    <span class="rows__meta rows__price">${s.priceText}</span>
  </a></li>`).join('')

// 封面跟着鼠标漂
if (canHover) {
  const peek = $('#peek'), img = peek.querySelector('img')
  let x = 0, y = 0, tx = 0, ty = 0, lastX = 0, live = false
  const loop = () => {
    if (!live) return
    x += (tx - x) * 0.14; y += (ty - y) * 0.14
    const tilt = Math.max(-9, Math.min(9, (x - lastX) * 0.6))
    lastX = x
    peek.style.transform = `translate3d(${x + 28}px, ${y - peek.offsetHeight / 2}px, 0) rotate(${reduced ? 0 : tilt}deg)`
    requestAnimationFrame(loop)
  }
  rows.addEventListener('pointerover', (e) => {
    const a = e.target.closest('a')
    if (!a) return
    img.src = a.dataset.img
    if (!live) { x = tx = e.clientX; y = ty = e.clientY; lastX = x; live = true; requestAnimationFrame(loop) }
    peek.classList.add('is-on')
  })
  rows.addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY })
  rows.addEventListener('pointerleave', () => { peek.classList.remove('is-on'); live = false })
}

// ── 怎么玩：三步，用一条真的路线来讲 ──────────────────────────────────────────
// 路线、片区、里程和站名来自 routes-lite.json；图是这条路线的封面、路线上的一站（CC0）、小程序里的收集册
const howCards = []
{
  const r = routes.find((x) => x.id === '9913801') || routes[0]
  const game = byId.get(Number(r.id))
  // 第二张图：起点之后的一站（封面拍的就是起点那栋楼，不重复）；先挑不需要署名的 CC0 照片
  const later = r.stops.slice(1)
  const stop = later.find((x) => x.photo && /CC0/.test(x.credit || '')) || later.find((x) => x.photo) || r.stops[0]
  const p = document.querySelectorAll('#howSteps li p')
  p[0].textContent = EN
    ? `“${r.titleEn}”, ${r.areaEn.split(' · ')[0]}, ${r.cityEn}. ${r.km} km, ${r.total || r.stops.length} stops.`
    : `《${game ? game.title : ''}》，${r.city}${r.area.split(' · ')[0]}，${r.km} 公里，${r.total || r.stops.length} 站。`
  p[1].textContent = EN ? `The next part unlocks when you reach ${stop.en}.` : `走到${stop.zh}，下一段才解锁。`
  const shots = [game && cover(game), stop.photo, '/assets/app/collection.webp']
  $('#howMedia').innerHTML = shots.map((src, i) => (src
    ? `<figure class="how__card${i === 2 ? ' how__card--app' : ''}${i === 0 ? ' is-on' : ''}"><img src="${src}" alt="" loading="lazy" decoding="async" /></figure>`
    : '<figure class="how__card"></figure>')).join('')
  howCards.push(...document.querySelectorAll('.how__card'))
}

// ── 城市：有几座城、几条路线，都从路线数据里数 ──────────────────────────────────────────
{
  const count = new Map()
  routes.forEach((r) => count.set(r.city, (count.get(r.city) || 0) + 1))
  const cities = [...count.keys()].sort((a, b) => count.get(b) - count.get(a))
  const zhNum = (n) => (n <= 10 ? '零一两三四五六七八九十'[n] : String(n))
  $('#citiesTitle').textContent = EN
    ? `${cities.length} cities, ${routes.length} routes`
    : `${zhNum(cities.length)}座城市，${routes.length} 条路线`
  $('#cityList').innerHTML = cities.map((c) => `
    <li data-city="${c}">
      <span class="cities__name">${CITY(c)}</span>
      <span class="cities__count">${count.get(c)}${L(' 条路线', count.get(c) === 1 ? ' route' : ' routes')}</span>
    </li>`).join('')
}

// ── 滚动 → 场景时间 T（第几屏 + 屏内进度）──────────────────────────────────────────
const scenes = [...document.querySelectorAll('[data-scene]')]
let tops = [], heights = []
function measure() {
  scenes.forEach((s, i) => {
    const r = s.getBoundingClientRect()
    tops[i] = r.top + window.scrollY
    heights[i] = r.height
  })
}
const steps = [...document.querySelectorAll('#howSteps li')]
const hd = $('#hd')
let stepOn = 0
function onScroll() {
  const y = window.scrollY
  let i = 0
  for (let k = 0; k < scenes.length; k++) if (y >= tops[k] - 1) i = k
  // R：第几屏（0 圆环 1 街道 2 怎么玩 3 调频 4 AI 5 故事 6 城市 7 进城）+ 屏内进度。
  // T：原来那套编号（没有 AI 那一屏），画地球和星空的 world.js 还按它走：AI 那一屏里它停在 3，之后是 R − 1。
  state.R = i + Math.min(1, Math.max(0, (y - tops[i]) / heights[i]))
  state.T = state.R <= 3 ? state.R : state.R <= 4 ? 3 : state.R - 1
  hd.classList.toggle('is-scrolled', y > 40)
  const sceneNow = Math.min(scenes.length - 1, Math.floor(state.R + 0.15))
  if (sceneNow !== onScroll.scene) {
    onScroll.scene = sceneNow
    document.querySelectorAll('.dots a').forEach((a, n) => a.classList.toggle('is-on', n === sceneNow))
  }

  // 三步各占这一段的哪一截：第三步要在这一屏还钉着的时候就出现（原来到 2/3 才换，那时这一屏已经快滚走了）
  const hp = state.R - 2
  const k = hp < 0.24 ? 0 : hp < 0.52 ? 1 : 2
  if (k !== stepOn) {
    stepOn = k
    steps.forEach((li, n) => li.classList.toggle('is-on', n === k))
    howCards.forEach((el, n) => el.classList.toggle('is-on', n === k))
    sound.tick()
  }
}
measure(); onScroll()
window.addEventListener('scroll', onScroll, { passive: true })
window.addEventListener('resize', () => { measure(); onScroll() })
window.addEventListener('load', () => { measure(); onScroll() })
if (document.fonts) document.fonts.ready.then(() => { measure(); onScroll() })

// ── 指针：视差、拖动圆环、点开故事 ──────────────────────────────────────────
const hero = $('#hero')
let drag = null
window.addEventListener('pointermove', (e) => {
  state.px = (e.clientX / window.innerWidth) * 2 - 1
  state.py = -(e.clientY / window.innerHeight) * 2 + 1
  state.pointerIn = e.pointerType !== 'touch'
  state.lightOn = true
  if (drag) {
    const dx = e.clientX - drag.x
    drag.moved += Math.abs(dx)
    drag.x = e.clientX
    const rad = (dx / window.innerWidth) * 3.4
    const now = performance.now()
    drag.v = rad / Math.max(0.008, (now - drag.t) / 1000)
    drag.t = now
    world && world.spin(rad)
  } else if (world) {
    hero.style.cursor = state.T < 0.45 ? (world.hovered ? 'pointer' : 'grab') : ''
  }
})
document.addEventListener('pointerleave', () => { state.pointerIn = false })
let touchOff = 0
window.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return
  if (e.target.closest('a, button, input, .hd, #boot, .dots')) return
  // 在城里点一下：从探照灯照着的地方荡开一圈信号
  if (state.T > 1.5 && state.T < 5.3 && world) { state.lightOn = true; setTimeout(() => world.ping(), 60); sound.tick() }
  else if (world) { world.pulse(); sound.tick() }   // 城市之外：整屏轻轻亮一下
  if (state.T > 0.5) return
  if (!e.target.closest('#hero')) return
  drag = { x: e.clientX, moved: 0, v: 0, t: performance.now(), story: world && world.hovered }
  state.dragging = true
  hero.style.cursor = 'grabbing'
})
const endDrag = () => {
  if (!drag) return
  const d = drag
  drag = null
  state.dragging = false
  hero.style.cursor = ''
  if (d.moved < 6) {
    if (d.story) window.location.href = topicUrl(d.story)
    return
  }
  if (world && !reduced && performance.now() - d.t < 120) world.fling(d.v * 0.6)
}
window.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'touch') touchOff = setTimeout(() => { state.lightOn = false }, 1600)
  endDrag()
})
window.addEventListener('pointercancel', endDrag)

// 碰到能点的东西，轻轻响一下（开了声音才有）
{
  let lastEl = null
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest && e.target.closest('a, button')
    if (el && el !== lastEl) sound.hover()
    lastEl = el
  })
}

// ── 声音 ──────────────────────────────────────────
const soundBtn = $('#soundBtn'), soundLabel = $('#soundLabel')
soundBtn.addEventListener('click', () => {
  const on = sound.toggle()
  soundBtn.setAttribute('aria-pressed', String(on))
  soundLabel.textContent = on ? L('关闭声音', 'Sound off') : L('打开声音', 'Sound on')
})

// ── 调频：把杂音调成一句话 ──────────────────────────────────────────
{
  const tuner = $('#tuner'), range = $('#tuneRange'), text = $('#tuneText'), freq = $('#tuneFreq')
  const bars = [...tuner.querySelectorAll('.tuner__meter i')]
  const found = $('#tuneFound'), go = $('#tuneGo')
  const NOISE = '▚▞░▒╱╲┼◌∿≋⌇▖▗▘▝'
  let order = CLUES.slice().sort(() => Math.random() - 0.5), n = 0
  let story, clue, target, seeds, holdSince = 0, lastTuneSound = 0

  const firstLine = (s) => {
    const d = s.description.replace(/\s+/g, '')
    let cut = d.indexOf('。', 14)
    if (cut < 0) cut = Math.min(d.length - 1, 40)
    if (d[cut + 1] === '”') cut++
    const line = d.slice(0, cut + 1)
    return line.length > 52 ? line.slice(0, 50) + '…' : line
  }
  const esc = (c) => (c === '<' ? '&lt;' : c === '&' ? '&amp;' : c)

  function next() {
    story = order[n++ % order.length]
    clue = [...firstLine(story)]
    seeds = clue.map(() => 0.1 + Math.random() * 0.9)
    const v = parseFloat(range.value)
    do { target = Math.round((89.5 + Math.random() * 17) * 10) / 10 } while (Math.abs(target - v) < 3)
    state.locked = false
    tuner.dataset.state = 'search'
    found.hidden = true
    holdSince = 0
    paint()
  }

  function paint() {
    const v = parseFloat(range.value)
    freq.textContent = v.toFixed(1)
    if (state.locked) return
    const dist = Math.abs(v - target)
    const err = Math.min(1, dist / 5)
    const lit = Math.round(Math.pow(1 - err, 1.5) * bars.length)
    bars.forEach((b, i) => b.classList.toggle('on', i < lit))
    text.innerHTML = clue.map((c, i) => (seeds[i] > err * 1.06
      ? esc(c)
      : `<span class="x">${NOISE[(Math.random() * NOISE.length) | 0]}</span>`)).join('')
    tuner.dataset.err = err.toFixed(3)

    if (dist <= 0.25) {
      if (!holdSince) holdSince = performance.now()
    } else holdSince = 0
  }

  function lock() {
    state.locked = true
    state.tune = 0
    tuner.dataset.state = 'locked'
    range.value = target
    freq.textContent = target.toFixed(1)
    text.textContent = clue.join('')
    bars.forEach((b) => b.classList.add('on'))
    $('#tuneCity').textContent = CITY(story.city)
    $('#tuneName').textContent = `《${story.title}》`
    go.href = topicUrl(story)
    found.hidden = false
    world && world.pulse()
    sound.chime()
    if (navigator.vibrate) navigator.vibrate([12, 30, 18])
  }

  range.addEventListener('input', () => {
    paint()
    const now = performance.now()
    if (now - lastTuneSound > 70 && !state.locked) {
      lastTuneSound = now
      sound.tune(1 - parseFloat(tuner.dataset.err || '1'))
    }
  })
  range.addEventListener('change', () => { if (!state.locked && holdSince) lock() })
  $('#tuneAgain').addEventListener('click', () => { next(); range.focus() })

  // 没调准的时候，杂音一直在跳；对准并稳住半秒就锁定
  setInterval(() => {
    const near = state.R > 2.7 && state.R < 3.6
    if (state.locked) { state.tune = 0; return }
    const err = parseFloat(tuner.dataset.err || '1')
    state.tune = near ? err * 0.55 * Math.min(1, (state.R - 2.7) * 5, (3.6 - state.R) * 5) : 0
    if (near) paint()
    if (holdSince && performance.now() - holdSince > 450) lock()
  }, 90)

  next()
}

// ── 开场与三维世界 ──────────────────────────────────────────
// 开场不显示百分比：标志由一条条切片装出来，加载到多少就对齐到多少；好了以后镜头从标志里穿过去（bootfx.js）
let seq = null
try { seq = reduced || lite ? null : createBoot($('#bootfx'), '/assets/logo-mask-1k.png') } catch (e) { /* 没有就直接淡出 */ }
const bootAt = performance.now()
let shown = 0, goal = 0.12, done = false
function reveal() {
  if (done) return
  done = true
  html.classList.add('is-ready')
  if (seq) {
    const t0 = performance.now()
    const out = (now) => { const u = Math.min(1, (now - t0) / 1300); seq.set({ out: u }); if (u < 1) requestAnimationFrame(out); else { seq.stop(); html.classList.add('is-booted') } }
    requestAnimationFrame(out)
  } else html.classList.add('is-booted')
  world && world.start()
  // ?t=2.5 这样的地址直接跳到某一幕，方便检查
  const t = parseFloat(new URLSearchParams(location.search).get('t'))
  if (!Number.isNaN(t)) {
    measure()
    const i = Math.max(0, Math.min(scenes.length - 1, Math.floor(t)))
    html.style.scrollBehavior = 'auto'
    window.scrollTo(0, tops[i] + (t - i) * heights[i])
    html.style.scrollBehavior = ''
  }
}
if (lite) reveal()        // 没有开场：文字第一帧就在，圆环好了自己淡进来
else (function tick() {
  shown += (goal - shown) * 0.14
  if (seq) seq.set({ form: shown })
  if (goal >= 1 && shown > 0.992 && performance.now() - bootAt > 2300) { reveal(); return }   // 至少让标志亮完整一次
  requestAnimationFrame(tick)
})()
setTimeout(() => { goal = 1 }, 7000) // 无论如何 7 秒后放行

function fallback() {
  html.classList.add('no-webgl')
  $('.hero__fallback').innerHTML = RING.slice(0, 3).map((s) => `<img src="${cover(s)}" alt="" />`).join('')
  goal = 1
}

let gl2 = false
try { gl2 = !!document.createElement('canvas').getContext('webgl2') } catch (e) { gl2 = false }
function startWorld() {
  import('./world.js')
    .then((m) => m.createWorld({
      canvas: $('#world'), stories: RING.map((s) => ({ ...s, imgUrl: cover(s) })), state,
      onProgress: (p) => { goal = Math.max(goal, 0.12 + p * 0.8) },
    }))
    .then((w) => {
      world = w; goal = 1; html.classList.add('has-world'); if (done) w.start()
      // 圆环自己转一小段再慢下来：不用写“拖动”两个字，也看得出它能转
      if (!reduced) setTimeout(() => { if (!drag && state.T < 0.3) w.fling(1.5) }, done ? 1500 : 4200)
      // （预渲染的城市影片 film.js 已不用：城市现在是 public/city 里实时画的那一座）
    })
    .catch((err) => { console.warn('[home] 3D 世界没有启动，改用静态首页', err); fallback() })
}
if (!gl2 || saveData) fallback()                 // 省流量：不取 three.js 和那十二张封面，用静态的三张
else if (lite) {
  // 手机上先让文字和按钮出来、能点，等页面空下来再去取三维的那部分
  const idle = window.requestIdleCallback ? (f) => window.requestIdleCallback(f, { timeout: 2500 }) : (f) => setTimeout(f, 300)
  if (document.readyState === 'complete') idle(startWorld)
  else window.addEventListener('load', () => idle(startWorld), { once: true })
} else startWorld()

// ── 城市上空的任务标记（“选一个故事”那一步）──
{
  const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
  const fc = $('#fcards')
  // “选一个故事”这一步：城市上空悬着一个个任务标记（不是卡片）。每个标记钉在城里的一个位置：
  // 一个菱形的点、一根引线、故事名和城市·时长；轮流有一个被框住，旁边出现“接受”。都是清楚的线和字。
  fc.className = 'quests'
  // 位置错开排：左边一列的字往右写，右边一列的字往左写，行与行不撞
  // 右边三分之一现在放“怎么玩”的照片，标记都排在中间那一条里：左列的字往右写，右列的字往左写
  const spots = [[40, 20, 1.0], [57, 30, 0.8], [41, 40, 0.85], [58, 50, 1.0], [40, 60, 0.9], [57, 70, 0.8], [41, 80, 1.0], [58, 90, 0.85]]
  const quests = RING.slice(0, spots.length).map((st, i) => {
    const a = document.createElement('a'), left = spots[i][0] > 50
    a.href = topicUrl(st); a.tabIndex = -1; a.className = 'q' + (left ? ' q--left' : '')
    a.style.cssText = `left:${spots[i][0]}%;top:${spots[i][1]}%;--s:${spots[i][2]};--d:${(i * 0.09).toFixed(2)}s`
    a.dataset.depth = spots[i][2]
    a.innerHTML = `<i class="q__pin"></i><i class="q__line"></i><span class="q__tag"><b>${st.title}</b><em>${CITY(st.city)} · ${st.duration || 90} ${L('分钟', 'min')}</em><u>${L('接受', 'Accept')} →</u></span>`
    fc.appendChild(a)
    return a
  })
  let hot = 0
  const setHot = (n) => { hot = n; quests.forEach((q, i) => q.classList.toggle('is-hot', i === n)) }
  setHot(0); setInterval(() => { if (!fc.matches(':hover')) setHot((hot + 1) % quests.length) }, 1900)
  quests.forEach((q, i) => q.addEventListener('pointerenter', () => setHot(i)))
  function layer() {
    requestAnimationFrame(layer)
    const T = state.T
    const ck = sm(1.84, 1.98, T) * (1 - sm(2.08, 2.2, T))
    fc.style.opacity = ck.toFixed(3)
    fc.style.visibility = ck < 0.01 ? 'hidden' : 'visible'
    fc.style.pointerEvents = ck > 0.6 ? 'auto' : 'none'
    fc.classList.toggle('is-in', ck > 0.5)
    if (ck > 0.01) quests.forEach((q) => { q.style.transform = `translate3d(${(-state.px * 14 * q.dataset.depth).toFixed(1)}px, ${(state.py * 9 * q.dataset.depth).toFixed(1)}px, 0)` })   // 跟着鼠标错开一点，近的动得多
  }
  if (!reduced) layer()
}

// ── AI 一屏：四样轮着演，贴在城里的字跟着镜头走（src/home/ai.js）──
const ai = initAI({ EN, reduced })

// ── 城市：夜里的曼哈顿（public/city，开源项目 manhattan-free-roam 的嵌入模式）。
//    它在一个 iframe 里自己画；这里按滚动的位置告诉它该播哪个镜头的哪一刻。
//    城市那一段（T 1.2–3.6）把上面这块画布淡掉，露出它；没加载好之前，仍然用原来生成的城市。
{
  const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
  const frame = $('#city3d'), canvas = $('#world'), veil = document.querySelector('.veil'), shade = $('#cityshade')
  // 一镜到底：从坠入城市一直到回到地球，只用一个连续的镜头（public/city/shots.json 第 10 个，我们自己编的），没有剪辑。
  // 页面吸附在 2、2.33、2.67（帝国大厦跟前 → 对准那条街往下落 → 落到街面）、3（箱子跟前）、
  // 4（走上人行道，AI 那一层出现）、5（升回楼顶，故事列表），5.9 时镜头在高空垂直往下看，接回地球。
  const TAKE = [[1.15, 0], [2.0, 0.186], [2.33, 0.282], [2.67, 0.372], [3.0, 0.585], [3.5, 0.72], [3.86, 0.775], [3.96, 0.79], [4.25, 0.806], [4.62, 0.85], [5.0, 0.9], [5.45, 0.94], [5.9, 1]]
  const takeAt = (T) => { let k = 0; while (k < TAKE.length - 2 && T > TAKE[k + 1][0]) k++; const a = TAKE[k], b = TAKE[k + 1]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (T - a[0]) / (b[0] - a[0]))) }
  const dim = $('#citydim'), lay = $('#ailay')
  let ready = false, asked = false
  if (reduced || saveData || window.innerWidth <= 860) document.documentElement.classList.add('no-city')   // 手机和“减少动效”不加载这座城：AI 那一屏只有字
  window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data === 'chein-city-ready') ready = true })
  function city() {
    requestAnimationFrame(city)
    const R = state.R || 0
    if (!asked && (R > 0.25 || performance.now() > 6000) && !reduced && !saveData && window.innerWidth > 860) { asked = true; frame.src = '/city/index.html?embed=1' }
    const em = ready && frame.contentWindow && frame.contentWindow.__embed
    if (!em) { lay.style.opacity = 0; return }
    const k = sm(1.2, 1.45, R) * (1 - sm(5.5, 5.88, R))            // 这块画布让给城市多少
    const aiK = sm(3.66, 3.92, R) * (1 - sm(4.22, 4.5, R))         // AI 那一层露出多少
    em.paused = k < 0.01
    em.shot = 10
    em.u = takeAt(R) + (reduced ? 0 : 0.0035 * Math.sin(performance.now() / 2600) * aiK)   // 停在 AI 那一屏时，镜头前后轻轻晃
    em.open = state.locked || R > 3.3 ? 1 : 0
    em.ai = aiK; em.focus = ai.focus; em.weather = ai.weather
    ai.place(em.out, aiK)
    shade.style.opacity = (k * (0.4 + 0.6 * sm(1.7, 1.9, R)) * (1 - 0.3 * aiK)).toFixed(3)   // 俯冲那一段几乎没有字，暗得少一些；AI 那一屏也让开一点
    dim.style.opacity = (0.5 * sm(4.5, 4.95, R) * k).toFixed(3)           // 故事列表铺满整屏：整幅画面压暗
    frame.style.opacity = k.toFixed(3)
    canvas.style.opacity = (1 - k).toFixed(3)
    state.hideWorld = k > 0.995
    if (veil) veil.style.opacity = (1 - 0.35 * k).toFixed(2)
  }
  city()
}

// ── 城市一屏：指到哪座城市，它的那座浮岛就靠过来 ───────────────────────────────────────
{
  const list = $('#cityList')
  const set = (c) => { state.cityHover = c; list.querySelectorAll('li').forEach((li) => li.classList.toggle('is-hot', li.dataset.city === c)) }
  list.querySelectorAll('li').forEach((li) => {
    li.tabIndex = 0
    li.addEventListener('pointerenter', () => set(li.dataset.city)); li.addEventListener('focus', () => set(li.dataset.city))
    li.addEventListener('click', () => { location.href = '/topics.html?city=' + encodeURIComponent(li.dataset.city) })
  })
  list.addEventListener('pointerleave', () => set(null))
}



// （六边形亮片的鼠标效果先停掉了：做得不对，等说清楚了再做。代码还在 src/site/sequins.js 的 initSequinTrail）

// 开发时核对一下：routes-lite.json 是不是跟着 src/topicmap/routes.json 更新过（这一段不会进正式构建）
if (import.meta.env.DEV) {
  import('../topicmap/routes.json').then((m) => {
    const ids = Object.keys(m.default).sort().join()
    if (ids !== routes.map((r) => r.id).sort().join()) console.warn('[home] routes-lite.json 过期了，跑一下 node src/home/gen-routes-lite.mjs')
  })
}
