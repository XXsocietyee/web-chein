// 主题地图：每个主题一张它自己那座城市的真实地图（/topic-map.html?id=主题编号）。
// 地点全部来自主题简介里公开写明的起点、途经和各站（scripts/maps/build-theme-routes.py 在 OpenStreetMap 里找到位置）；
// 找不到确切位置的站只列出来，不在地图上放点。
// 画法：MapLibre 按镜头远近现取矢量瓦片（OpenFreeMap），楼是真实轮廓挤出来的体块，线和标记在屏幕分辨率上画，拉近不糊。
import * as maplibregl from 'maplibre-gl'
import { tileUrl, transformRequest, watchTiles } from '../site/tiles.js'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'   // 这一版的解析线程是单独一个文件，打包以后要告诉它在哪
import 'maplibre-gl/dist/maplibre-gl.css'
import { initChrome, EN, glideTo } from '../site/chrome.js'
import ROUTES from './routes.json'
import LIVE from '../web/live-games.json'
import PHOTOS from './photos.json'
import TEASERS from './teasers.json'
import { getToken } from '../web/api.js'

initChrome()
maplibregl.setWorkerUrl(workerUrl)

const $ = (s) => document.querySelector(s)
const L = (zh, en) => (EN ? en : zh)
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const narrow = () => window.innerWidth <= 860

// ── 这是哪个主题 ───────────────────────────────────────────────────────────────
const id = new URLSearchParams(location.search).get('id') || '9914101'
const theme = [...LIVE.topics, ...LIVE.templates].find((t) => String(t.id) === String(id)) || LIVE.topics[0]
const CITY = { 上海: [121.4737, 31.2304, 'Shanghai'], 杭州: [120.1551, 30.2741, 'Hangzhou'], 南京: [118.7969, 32.0603, 'Nanjing'], 天津: [117.2008, 39.0842, 'Tianjin'], 西安: [108.9398, 34.3416, "Xi'an"], 厦门: [118.0894, 24.4798, 'Xiamen'] }
const cityOf = CITY[theme.city] || CITY['上海']
// 没有固定路线的主题（地点任选）：只给一张城市的图
const R = ROUTES[String(theme.id)] || { city: theme.city, cityEn: cityOf[2], area: '地点自选', areaEn: 'Places of your choice', genre: '城市主题 · 地点自选', genreEn: 'City theme · pick your own places', titleEn: theme.title, total: null, km: null, mins: theme.duration, stops: [], sights: [], route: null, center: [cityOf[0], cityOf[1]], bounds: [[cityOf[0] - 0.03, cityOf[1] - 0.025], [cityOf[0] + 0.03, cityOf[1] + 0.025]], areaRing: null, walkRings: [], free: true }
const stops = R.stops, N = stops.length
const hasRoute = Boolean(R.route && R.route.length > 1)
const photos = PHOTOS[String(theme.id)] || {}
// 开场、人物、试听、徽章：teasers.json 里有才出现。本机开发时加 ?fixture 看 fixtures/ 里的样例（不进正式构建）
const FIXTURES = import.meta.env.DEV ? import.meta.glob('./fixtures/*.fixture.json', { eager: true, import: 'default' }) : {}
const fixture = new URLSearchParams(location.search).has('fixture') ? Object.values(FIXTURES).map((f) => f[String(theme.id)]).find(Boolean) : null
const teaser = fixture || TEASERS[String(theme.id)] || null

// ── 这条线自己的颜色（routes.json 的 look；没有就是黑白加朱红）─────────────────────────
const LOOK = { accent: '#ff5a36', paper: '#f1ede4', ink: '#050607', mapTint: '#0a0c0d' }
for (const k of Object.keys(LOOK)) if (R.look && /^#[0-9a-f]{6}$/i.test(R.look[k] || '')) LOOK[k] = R.look[k]
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('') }
const rgba = (h, a) => `rgba(${rgb(h).join(', ')}, ${a})`
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
if (R.look) {
  const st = document.body.style
  st.setProperty('--lamp', LOOK.accent); st.setProperty('--paper', LOOK.paper); st.setProperty('--void', LOOK.ink)
  st.setProperty('--accent-rgb', rgb(LOOK.accent).join(', ')); st.setProperty('--paper-rgb', rgb(LOOK.paper).join(', ')); st.setProperty('--ink-rgb', rgb(LOOK.ink).join(', '))
  st.setProperty('--map-tint', LOOK.mapTint)
  st.setProperty('--on-accent', lum(LOOK.accent) > 0.19 ? LOOK.ink : '#fff')   // 压在主色上的字：哪个对比大用哪个
  document.body.classList.add('tm-look')
  const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = LOOK.ink
}

// ── 文字 ───────────────────────────────────────────────────────────────────────
const title = L(theme.title, R.titleEn || theme.title)
document.title = `${title} · ${L('城瘾', 'Chein')}`
// 简介的开头几句（不往下讲）
const lead = (() => {
  const s = String(theme.description || '').replace(/\s+/g, ' ').split(/(?<=[。？！”])/)
  let out = ''
  for (const part of s) { if (out.length >= 34 || out.length + part.length > 84) break; out += part }
  if (!out) out = s[0] || ''
  return out.trim()
})()
const tagText = (s) => (typeof s.tag === 'number' ? L(`第 ${s.tag} 站`, `Stop ${s.tag}`) : s.tag === '起点' ? L('起点', 'Start') : s.tag === '终点' ? L('终点', 'Finish') : L('途经', 'On the way'))
const pinText = (s) => (typeof s.tag === 'number' ? String(s.tag) : s.tag === '起点' ? L('起', 'S') : s.tag === '终点' ? L('终', 'F') : '·')

$('#heroEyebrow').textContent = `${L(R.city, R.cityEn)} · ${L(R.area, R.areaEn)}`
$('#heroTitle').textContent = title
if (title.length > (EN ? 26 : 7)) $('#heroTitle').classList.add('tm-title--long')
$('#heroLead').textContent = EN ? `A ${R.genreEn.toLowerCase()} set in ${R.areaEn}, ${R.cityEn}. You walk real streets and read the clues off real door numbers and corners.` : lead
$('#heroGenre').textContent = L(R.genre, R.genreEn)
// 停留几处：全程的数来自数据；一开始只看得见其中几处时照实写出来（其余的到了街上才出现）
const partial = Boolean(R.total && N && N < R.total)
const facts = [
  [L('时长', 'Play time'), R.mins || theme.duration || '90', L('分钟', 'min')],
  [L('人数', 'Players'), String(theme.players || '1-4人').replace(/人$/, '').replace('-', '–'), L('人', 'people')],
  R.km ? [L('全程约', 'Distance'), R.km, L('公里', 'km')] : null,
  R.total ? [L('停留', 'Stops'), R.total, partial ? L(`处 · 开局可见 ${N} 处`, `places · ${N} shown at the start`) : L('处', 'places')] : null,
].filter(Boolean)
$('#heroFacts').innerHTML = facts.map(([label, big, unit]) => `<div><dt>${label}</dt><dd><b>${esc(big)}</b><span>${unit}</span></dd></div>`).join('')
$('#barFacts').innerHTML = facts.map(([, big, unit]) => `<li><b>${esc(big)}</b> ${unit}</li>`).join('')
// 封面（不用大）、价格、购买；“出发前”那一大段注意事项收在最后
$('#heroCover').src = theme.imgUrl || '/assets/live-covers/tpl-990051.webp'
const price = theme.priceText || '¥29.9'
$('#heroPrice').textContent = price; $('#endPrice').textContent = price; $('#barPrice').textContent = price
let buy = `/login.html?redirect=${encodeURIComponent('/checkout.html?id=' + theme.id)}`
try { if (getToken()) buy = `/checkout.html?id=${encodeURIComponent(theme.id)}` } catch (e) { /* 读不到登录状态就先去登录 */ }
for (const a of document.querySelectorAll('[data-buy]')) a.href = buy
{
  const d = String(theme.description || ''), cut = d.indexOf('出发前：')
  if (cut > 40 && !EN) { $('#notes').hidden = false; $('#notesText').textContent = d.slice(cut + 4).trim() }
}
if (!N) $('#walkBtn').hidden = true
// 底栏有多高，各屏文字就让出多高（手机上底栏一直贴着底边）
{
  const dock = $('#dock'), set = () => document.body.style.setProperty('--dock-h', `${dock.offsetHeight}px`)
  set(); if ('ResizeObserver' in window) new ResizeObserver(set).observe(dock); else window.addEventListener('resize', set)
}

$('#stops').innerHTML = stops.map((s, i) => {
  const ph = photos[i]
  const note = !s.lngLat ? L('这一处还没有在地图上标出。', 'This place is not marked on the map yet.') : s.approx ? L('地图上是大致位置。', 'Shown at an approximate position.') : ''
  const prev = hasRoute && s.along != null && i > 0 ? [...stops.slice(0, i)].reverse().find((p) => p.along != null) : null
  const dist = prev ? Math.round(s.along - prev.along) : null
  return `
  <section class="tm-sec tm-stop" data-scene data-step="${i}">
    <div class="tm-col">
      ${ph ? `<figure class="tm-photo"><img src="${esc(ph.src)}" alt="" loading="lazy" decoding="async" /><figcaption><a href="${esc(ph.page)}" target="_blank" rel="noopener">${esc(ph.credit)}</a></figcaption></figure>` : ''}
      <p class="tm-no"><b>${tagText(s)}</b>${partial ? '' : `<span>${i + 1} / ${N}</span>`}</p>
      <h2 class="tm-h2 tm-h2--stop">${esc(L(s.zh, s.en))}</h2>
      ${dist && dist > 20 ? `<dl class="tm-rows"><div><dt>${L('离上一处', 'From the last place')}</dt><dd>${dist < 1000 ? dist : (dist / 1000).toFixed(1)}<span>${dist < 1000 ? L('米', 'm') : L('公里', 'km')}</span></dd></div></dl>` : ''}
      ${note ? `<p class="tm-hint">${note}</p>` : ''}
    </div>
  </section>`
}).join('')
if (R.free) $('#endTitle').textContent = L('这个主题没有固定路线，地点自选。', 'No fixed route: you pick the places.')

// ── 开场 / 人物 / 试听 / 徽章：有数据才有这一段，没有数据页面照样完整 ────────────────────────
const BARS = 48
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
if (teaser) {
  const t = teaser, blocks = []
  const opening = String(L(t.opening, t.openingEn || t.opening) || '').trim()
  if (opening) blocks.push(`<div class="tm-blk tm-open"><h2 class="tm-label">${L('开场', 'Opening')}</h2><p class="tm-open__text">${esc(opening)}</p></div>`)
  const cast = (Array.isArray(t.characters) ? t.characters : []).filter((c) => c && c.name).slice(0, 3)
  if (cast.length) blocks.push(`<div class="tm-blk tm-cast"><h2 class="tm-label">${L('人物', 'Characters')}</h2><ul>${cast.map((c) => {
    const role = L(c.role, c.roleEn || c.role), line = String(L(c.line, c.lineEn || c.line) || '').trim()
    return `<li><p class="tm-cast__who"><b>${esc(L(c.name, c.nameEn || c.name))}</b>${role ? `<span>${esc(role)}</span>` : ''}</p>${line ? `<p class="tm-cast__line">${esc(/^[“"「『]/.test(line) ? line : `“${line}”`)}</p>` : ''}</li>`
  }).join('')}</ul></div>`)
  const nar = t.narration && t.narration.src ? t.narration : null
  if (nar) {
    const bars = '<i></i>'.repeat(BARS), total = clock(Number(nar.seconds) || 0)
    blocks.push(`<div class="tm-blk tm-listen"><h2 class="tm-label">${L('试听', 'Listen')}</h2>
      <div class="tm-player" id="player">
        <button type="button" class="tm-player__btn" aria-label="${L('播放', 'Play')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8.5 5.6v12.8L19 12z"/><path class="i-pause" d="M7.5 5.5h3.2v13H7.5zM13.3 5.5h3.2v13h-3.2z"/></svg></button>
        <div class="tm-wave" role="slider" tabindex="0" aria-label="${L('播放进度', 'Position')}" aria-valuemin="0" aria-valuemax="${Math.round(Number(nar.seconds) || 0)}" aria-valuenow="0" aria-valuetext="0:00 / ${total}"><div class="tm-wave__bars">${bars}</div><div class="tm-wave__bars tm-wave__bars--on" aria-hidden="true">${bars}</div></div>
        <p class="tm-player__time"><b>0:00</b><span>${total}</span></p>
      </div></div>`)
  }
  if (blocks.length) $('#teaser').innerHTML = `<section class="tm-sec tm-story" data-scene data-step="-1"><div class="tm-col">${blocks.join('')}</div></section>`
  if (nar && $('#player')) initPlayer($('#player'), nar)
  if (t.badge && t.badge.img && t.badge.name) {
    $('#badge').innerHTML = `<div class="tm-badge"><img src="${esc(t.badge.img)}" alt="" width="96" height="96" loading="lazy" decoding="async" /><p><span class="tm-label">${L('勋章', 'Medal')}</span><b>${esc(L(t.badge.name, t.badge.nameEn || t.badge.name))}</b></p></div>`
    $('#badge img').addEventListener('error', () => { $('#badge').innerHTML = '' })   // 图没到位就不留空框
  }
}
// 试听：一个播放键、一条能点能拖的波形、时间。波形是这段声音自己的（走到附近才去读文件算出来）；读不到就是一条平的进度线
function initPlayer(root, nar) {
  const btn = root.querySelector('.tm-player__btn'), wave = root.querySelector('.tm-wave'), nowEl = root.querySelector('.tm-player__time b'), totalEl = root.querySelector('.tm-player__time span')
  const audio = new Audio(); audio.preload = 'none'
  let dur = Number(nar.seconds) || 0, loaded = false, pos = 0
  const at = () => (audio.readyState > 0 ? audio.currentTime : pos)
  const paint = () => {
    const now = at()
    wave.style.setProperty('--p', `${(dur ? clamp(now / dur) : 0) * 100}%`)
    nowEl.textContent = clock(now)
    wave.setAttribute('aria-valuenow', Math.round(now)); wave.setAttribute('aria-valuetext', `${clock(now)} / ${clock(dur)}`)
  }
  const loop = () => { paint(); if (!audio.paused && !reduced) requestAnimationFrame(loop) }   // 减少动态效果时只跟着 timeupdate 走
  const load = () => { if (!loaded) { loaded = true; audio.src = nar.src } }
  const toggle = () => { load(); if (audio.paused) audio.play().catch(() => {}); else audio.pause() }
  const seek = (to) => {
    pos = clamp(to, 0, dur || 0); load()
    if (audio.readyState > 0) audio.currentTime = pos
    else { audio.addEventListener('loadedmetadata', () => { audio.currentTime = pos }, { once: true }); audio.load() }
    paint()
  }
  const label = () => btn.setAttribute('aria-label', audio.paused ? L('播放', 'Play') : L('暂停', 'Pause'))
  audio.addEventListener('play', () => { root.classList.add('is-playing'); label(); loop() })
  audio.addEventListener('pause', () => { root.classList.remove('is-playing'); label(); paint() })
  audio.addEventListener('ended', () => { pos = 0; audio.currentTime = 0; paint() })
  audio.addEventListener('timeupdate', paint)
  audio.addEventListener('loadedmetadata', () => { if (Number.isFinite(audio.duration) && audio.duration > 0) { dur = audio.duration; totalEl.textContent = clock(dur); wave.setAttribute('aria-valuemax', Math.round(dur)); paint() } })
  audio.addEventListener('error', () => { const blk = root.closest('.tm-blk'); if (blk) blk.hidden = true })   // 声音文件没到位：这一段不出现
  btn.addEventListener('click', toggle)
  const fromX = (x) => { const r = wave.getBoundingClientRect(); return clamp((x - r.left) / r.width) * dur }
  let dragging = false
  wave.addEventListener('pointerdown', (e) => { dragging = true; try { wave.setPointerCapture(e.pointerId) } catch (err) { /* 旧浏览器 */ } seek(fromX(e.clientX)) })
  wave.addEventListener('pointermove', (e) => { if (dragging) seek(fromX(e.clientX)) })
  for (const ev of ['pointerup', 'pointercancel']) wave.addEventListener(ev, () => { dragging = false })
  wave.addEventListener('keydown', (e) => {
    const k = e.key
    if (k === 'ArrowRight' || k === 'ArrowUp') seek(at() + 5)
    else if (k === 'ArrowLeft' || k === 'ArrowDown') seek(at() - 5)
    else if (k === 'Home') seek(0)
    else if (k === 'End') seek(dur)
    else if (k === ' ' || k === 'Enter') toggle()
    else return
    e.preventDefault()
  })
  // 波形
  const cols = [...root.querySelectorAll('.tm-wave__bars')].map((el) => [...el.children])
  const setPeaks = (v) => { root.classList.add('has-wave'); for (const set of cols) set.forEach((b, i) => b.style.setProperty('--h', `${Math.round(clamp(v[Math.floor((i / BARS) * v.length)] || 0, 0.06, 1) * 100)}%`)) }
  const decode = async () => {
    const res = await fetch(nar.src)
    if (!res.ok || Number(res.headers.get('content-length') || 0) > 8e6) return
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext
    const data = (await new Ctx(1, 1, 44100).decodeAudioData(await res.arrayBuffer())).getChannelData(0)
    const size = Math.floor(data.length / BARS), stride = Math.max(1, Math.floor(size / 400)), out = []
    for (let i = 0; i < BARS; i++) { let sum = 0, n = 0; for (let j = i * size; j < (i + 1) * size; j += stride) { sum += data[j] * data[j]; n++ } out.push(Math.sqrt(sum / Math.max(1, n))) }
    const top = Math.max(...out)
    if (top > 0) setPeaks(out.map((v) => Math.pow(v / top, 0.9)))
  }
  if (Array.isArray(nar.peaks) && nar.peaks.length) setPeaks(nar.peaks.map(Number))
  else if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((e) => e.isIntersecting)) { io.disconnect(); decode().catch(() => {}) } }, { rootMargin: '300px' })
    io.observe(root)
  }
  paint()
}

// ── 路线条：各站按顺序排开 ───────────────────────────────────────────────────────
const strip = $('#stripSvg'), X = (i) => (N > 1 ? 10 + (i / (N - 1)) * 380 : 200)
strip.innerHTML = `<line class="s-base" x1="10" y1="15" x2="390" y2="15"/><line class="s-walk" id="sWalk" x1="10" y1="15" x2="10" y2="15"/>` +
  stops.map((s, i) => `<g class="s-tick${s.lngLat ? '' : ' is-off'}"><line x1="${X(i)}" y1="9" x2="${X(i)}" y2="21"/><text x="${X(i)}" y="31" text-anchor="middle">${pinText(s)}</text></g>`).join('') +
  `<circle class="s-dot" id="sDot" cx="10" cy="15" r="3.2"/>`
$('#stripName').textContent = L(R.area, R.areaEn)
$('#stripAt').textContent = R.km ? L(`全程约 ${R.km} 公里`, `About ${R.km} km`) : ''
if (N < 2) $('#strip').hidden = true   // 只有一处（或没有）排不成一条线：不放空的路线条，地图上看范围那一圈

// ── 地图样式：夜色的底，离这条线近的楼是亮的，越远越暗 ───────────────────────────────
const lineGeom = hasRoute ? { type: 'LineString', coordinates: R.route } : R.street ? { type: 'MultiLineString', coordinates: R.street } : null
const located = stops.filter((s) => s.lngLat)
const focus = lineGeom || (located.length ? { type: 'MultiPoint', coordinates: located.map((s) => s.lngLat) } : null)
const near = focus ? ['distance', focus] : 400
// 楼的深浅主要看离线多远；再按楼高错开一点，相邻的楼不会是同一个颜色
const tone = ['+', near, ['*', 3, ['%', ['coalesce', ['get', 'render_height'], 6], 6]]]
const paper = (a) => rgba(LOOK.paper, a)
const clear = (h) => rgba(h, 0)
const ground = mix(LOOK.mapTint, LOOK.paper, 0.03)   // 楼最暗的时候退到这个颜色
const WORLD = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]]
const feat = (geometry, properties = {}) => ({ type: 'Feature', properties, geometry })
const empty = { type: 'FeatureCollection', features: [] }
const style = {
  version: 8,
  sources: {
    omt: { type: 'vector', url: tileUrl() },
    route: { type: 'geojson', lineMetrics: true, data: hasRoute ? feat(lineGeom) : empty },
    street: { type: 'geojson', data: !hasRoute && R.street ? feat(lineGeom) : empty },
    area: { type: 'geojson', data: R.areaRing ? feat({ type: 'Polygon', coordinates: [R.areaRing] }) : empty },
    mask: { type: 'geojson', data: R.areaRing ? feat({ type: 'Polygon', coordinates: [WORLD, R.areaRing] }) : empty },
    walk: { type: 'geojson', data: { type: 'FeatureCollection', features: (R.walkRings || []).map((r) => feat({ type: 'LineString', coordinates: r.ring }, { min: r.min })) } },
    active: { type: 'geojson', data: empty },
  },
  light: { anchor: 'map', color: '#ffffff', intensity: 0.72, position: [1.4, 300, 52] },   // 白光：贴着路线的楼是白模，不发黄
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': LOOK.mapTint } },
    { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': mix(LOOK.mapTint, '#2a6b45', 0.12), 'fill-opacity': 0.9 } },
    { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': mix(LOOK.mapTint, '#2a6b45', 0.14), 'fill-opacity': 0.9 } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': mix(LOOK.mapTint, '#000510', 0.5) } },
    { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': mix(LOOK.mapTint, '#000510', 0.5), 'line-width': 2 } },
    { id: 'road-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 13,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', ['minor', 'service', 'path', 'track']]]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': paper(0.1), 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 0.4, 16, 2.2, 19, 10] } },
    { id: 'road-major', type: 'line', source: 'omt', 'source-layer': 'transportation',
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']]]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': paper(0.17), 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 0.6, 14, 2, 16, 6, 19, 26] } },
    { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': paper(0.12), 'line-width': 1, 'line-dasharray': [3, 3] } },
    { id: 'mask', type: 'fill', source: 'mask', paint: { 'fill-color': rgba(mix(LOOK.ink, '#000000', 0.2), 0.58) } },
    { id: 'area-glow', type: 'line', source: 'area', paint: { 'line-color': R.look ? LOOK.paper : '#fff', 'line-width': 12, 'line-blur': 10, 'line-opacity': 0.2 } },
    { id: 'walk', type: 'line', source: 'walk', layout: { 'line-join': 'round' },
      paint: { 'line-color': '#fff', 'line-width': 0.8, 'line-dasharray': [1, 3], 'line-opacity': ['match', ['get', 'min'], 1, 0.42, 2, 0.3, 0.2] } },
    // 路线是一条铺在地上的宽带子（朱红，白边），画在楼的下面，所以会被楼挡住一部分，像真的铺在街上。
    // 整条先是淡淡的一层；走过的一段是实的。（学自参考图：真实的城市退成白模，路线和节点用平涂的亮色）
    { id: 'route-ribbon', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': LOOK.accent, 'line-opacity': 0.26, 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 3, 15, 8, 17, 22, 19, 60] } },
    { id: 'street-glow', type: 'line', source: 'street', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': LOOK.paper, 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 5, 15, 11, 17, 27, 19, 68] } },
    { id: 'street', type: 'line', source: 'street', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': LOOK.accent, 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 3, 15, 8, 17, 22, 19, 60] } },
    { id: 'route-glow', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 5, 15, 11, 17, 27, 19, 68], 'line-gradient': ['step', ['line-progress'], clear(LOOK.paper), 1, clear(LOOK.paper)] } },
    { id: 'route-walk', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 3, 15, 8, 17, 22, 19, 60], 'line-gradient': ['step', ['line-progress'], clear(LOOK.accent), 1, clear(LOOK.accent)] } },
    { id: 'bld', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 13,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], tone, 0, LOOK.paper, 16, mix(LOOK.paper, ground, 0.12), 40, mix(LOOK.paper, ground, 0.38), 80, mix(LOOK.paper, ground, 0.68), 160, mix(LOOK.paper, ground, 0.86), 420, mix(LOOK.paper, ground, 0.94), 900, mix(LOOK.paper, ground, 0.98)],   // 贴着路线的楼是白模
        'fill-extrusion-height': ['*', 1.15, ['coalesce', ['get', 'render_height'], 6]],
        'fill-extrusion-base': ['*', 1.15, ['coalesce', ['get', 'render_min_height'], 0]],
        'fill-extrusion-opacity': 0.96,
        'fill-extrusion-vertical-gradient': true,
      } },
    { id: 'area-line', type: 'line', source: 'area', layout: { 'line-join': 'round' }, paint: { 'line-color': paper(0.85), 'line-width': 1.2 } },
    // 只知道是哪条街的主题：把这条街本身描出来
    // 把找到的点连起来的线：整条是虚线；已经走过的那一段是实的
    { id: 'route-base', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 1.6, 'line-dasharray': [0.2, 2.6], 'line-opacity': 0.55 } },   // 楼上面再留一条细虚线：带子被楼挡住的地方也看得出路往哪走
    { id: 'ring', type: 'circle', source: 'active', paint: { 'circle-pitch-alignment': 'map', 'circle-color': rgba(LOOK.accent, 0.1), 'circle-stroke-color': LOOK.paper, 'circle-stroke-width': 1.2, 'circle-radius': 0, 'circle-stroke-opacity': 0.9 } },
  ],
}

// ── 镜头 ───────────────────────────────────────────────────────────────────────
// 手机上地图在上半屏：下面让出这一屏文字和底栏占掉的高度，镜头对准剩下的那一块
let current = null
const padding = () => {
  if (!narrow()) return { top: 70, bottom: 100, left: Math.min(620, window.innerWidth * 0.4), right: 50 }
  const col = current && current.querySelector('.tm-col'), h = window.innerHeight
  return { top: 70, bottom: clamp(col ? col.offsetHeight + $('#dock').offsetHeight + 24 : h * 0.5, h * 0.3, h * 0.6), left: 0, right: 0 }
}
let map = null
try {
  map = new maplibregl.Map({
    container: 'map', style, transformRequest, center: R.center, zoom: 14.5, pitch: 50, bearing: -24, padding: padding(),
    attributionControl: false, canvasContextAttributes: { antialias: true }, maxPitch: 70, minZoom: 9, maxZoom: 19.5,
    scrollZoom: false, keyboard: false, doubleClickZoom: false, boxZoom: false, touchZoomRotate: false, dragPan: !narrow(), dragRotate: !narrow(), touchPitch: false,
    fadeDuration: 250,
  })
  watchTiles(map)
} catch (e) { console.warn('[topic map] 地图没有启动', e); document.documentElement.classList.add('tm-nomap') }

// 整条线都看得见的远景（按范围算出来），以及每一处的近景
const fit = (bearing, pitch) => {
  // （地图自己已经记着四边留白，这里不再重复给，否则会算两遍、退得太远；中心直接用范围的中心）
  const c = map.cameraForBounds(R.bounds, { padding: 0, bearing }) || { zoom: 15 }
  return { center: R.center, zoom: Math.min(R.free ? 12.6 : 16.3, c.zoom - 0.35), pitch, bearing }
}
const overview = () => fit(-24, 52)
const closing = () => fit(148, 44)
const heading = (i) => { // 沿着线往前走的方向
  const s = stops[i], nxt = stops.slice(i + 1).find((p) => p.lngLat), prv = [...stops.slice(0, i)].reverse().find((p) => p.lngLat)
  const a = nxt ? s.lngLat : prv ? prv.lngLat : null, b = nxt ? nxt.lngLat : prv ? s.lngLat : null
  return a ? (Math.atan2((b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), b[1] - a[1]) * 180) / Math.PI : i * 47
}
const shot = (i) => ({ center: stops[i].lngLat, zoom: (narrow() ? 16.6 : 17.1) - (stops[i].approx ? 0.5 : 0), pitch: 58, bearing: heading(i) + (i % 2 ? 32 : -32) })

// 标记：一个编号、一根细杆、一张小卡片。都是页面元素，所以永远是清楚的
const pins = stops.map((s, i) => {
  if (!s.lngLat || !map) return null
  const el = document.createElement('div')
  const ph = photos[i]
  el.className = 'tm-pin' + (s.tag === '途经' ? ' tm-pin--via' : '') + (ph ? ' tm-pin--pic' : '')
  el.innerHTML = `<div class="tm-pin__card"><b>${esc(L(s.zh, s.en))}</b><span>${tagText(s)}${s.approx ? ' · ' + L('大致位置', 'approximate') : ''}</span></div><span class="tm-pin__dot">${ph ? `<img src="${esc(ph.src)}" alt="" loading="lazy" decoding="async" />` : ''}<span class="tm-pin__no">${pinText(s)}</span></span><i class="tm-pin__stem"></i><i class="tm-pin__foot"></i>`
  el.addEventListener('click', () => { const sec = document.querySelector(`.tm-stop[data-step="${i}"]`); if (sec) glideTo(sec.getBoundingClientRect().top + window.scrollY) })
  new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, 3] }).setLngLat(s.lngLat).addTo(map)
  return el
})
// 沿途的公开地标（不是站）：只是一个小点，名字在悬停时出现
for (const p of R.sights || []) {
  if (!map) break
  const el = document.createElement('div')
  el.className = 'tm-sight'; el.innerHTML = `<i></i><span>${esc(L(p.zh, p.en))}</span>`
  new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(p.lngLat).addTo(map)
}

// ── 滚到哪一屏，镜头就飞到哪一处 ─────────────────────────────────────────────────
let step = null, ready = false, walked = 0, walkedTo = 0, drifting = false, userMoved = false, ringAt = 0, stripAt = 0, stripTo = 0
const secs = [...document.querySelectorAll('[data-scene]')]
let camFor = null
const stepOf = (el) => (el.dataset.step === 'end' ? N : Number(el.dataset.step))
const alongOf = (s) => { // 走到第 s 处时，线画到哪里（没标出来的站沿用上一处）
  if (!hasRoute) return 0
  const p = [...stops.slice(0, s + 1)].reverse().find((q) => q.along != null)
  return p ? p.along / R.length : 0
}
function go(s) {
  if (s === step && (camFor === current || !narrow())) return
  step = s; camFor = current
  document.body.dataset.step = s < 0 ? 'intro' : s >= N ? 'end' : String(s)
  pins.forEach((el, i) => { if (el) { el.classList.toggle('is-active', i === s); el.classList.toggle('is-passed', s >= N || i < s) } })
  strip.querySelectorAll('.s-tick').forEach((g, i) => g.classList.toggle('is-on', s >= N || i <= s))
  walkedTo = s < 0 ? 0 : s >= N ? 1 : alongOf(s)
  stripTo = s < 0 ? 0 : s >= N ? 1 : N > 1 ? s / (N - 1) : 1
  if (!map || !ready) return
  const here = s >= 0 && s < N && stops[s].lngLat
  map.getSource('active').setData(here ? { type: 'FeatureCollection', features: [feat({ type: 'Point', coordinates: stops[s].lngLat })] } : empty)
  ringAt = performance.now()
  // 没标出来的站：回到能看见整条线的远景，换一个角度
  const cam = s < 0 ? overview() : s >= N ? closing() : here ? shot(s) : fit(-24 + (s + 1) * 38, 50)
  drifting = false; userMoved = false
  if (reduced) map.jumpTo({ ...cam, padding: padding() })
  else map.flyTo({ ...cam, padding: padding(), duration: 2600, curve: 1.15, easing: ease, essential: true })
}
function onScroll() {
  // 占着屏幕最多的那一屏算“当前”（开场那一屏可能比一屏高）
  const vh = window.innerHeight
  let best = secs[0], bo = -1e9
  for (const el of secs) { const r = el.getBoundingClientRect(), o = Math.min(r.bottom, vh) - Math.max(r.top, 0); if (o > bo) { bo = o; best = el } }
  if (best !== current) {
    current = best
    for (const el of secs) { if (el === best) el.classList.add('is-on'); else if (!el.classList.contains('tm-story')) el.classList.remove('is-on') }
    document.body.dataset.at = best.classList.contains('tm-hero') ? 'hero' : best.classList.contains('tm-story') ? 'story' : best.classList.contains('tm-end') ? 'end' : 'stop'
  }
  go(stepOf(best))
}
window.addEventListener('scroll', onScroll, { passive: true })
$('#walkBtn').addEventListener('click', () => { const s = document.querySelector('.tm-stop'); if (s) glideTo(s.getBoundingClientRect().top + window.scrollY) })

// ── 每一帧：线一点点画出来；脚下那一圈一呼一吸；镜头停下以后慢慢地转 ────────────────────
let last = performance.now()
const mPerPx = () => (78271.517 * Math.cos((map.getCenter().lat * Math.PI) / 180)) / Math.pow(2, map.getZoom())
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (now - last) / 1000); last = now
  const k = reduced ? 1 : 1 - Math.exp(-dt * 2.4)
  const before = walked
  walked += (walkedTo - walked) * k; if (Math.abs(walkedTo - walked) < 0.0005) walked = walkedTo
  stripAt += (stripTo - stripAt) * k
  const sx = 10 + stripAt * 380
  $('#sWalk').setAttribute('x2', sx); $('#sDot').setAttribute('cx', sx)
  if (!map || !ready) return
  if (hasRoute && walked !== before) {
    const p = clamp(walked, 0.0001, 0.9999)
    map.setPaintProperty('route-walk', 'line-gradient', ['step', ['line-progress'], LOOK.accent, p, clear(LOOK.accent)])
    map.setPaintProperty('route-glow', 'line-gradient', ['step', ['line-progress'], LOOK.paper, p, clear(LOOK.paper)])
  }
  if (step >= 0 && step < N && stops[step].lngLat) {
    const age = (now - ringAt) / 1000, pop = 1 - Math.exp(-age * 3), breathe = reduced ? 0 : Math.sin(age * 1.6) * 0.06
    const metres = stops[step].approx ? 70 : 28                    // 大致位置的站，圈画大一些
    map.setPaintProperty('ring', 'circle-radius', (metres * (0.3 + 0.7 * pop) * (1 + breathe)) / mPerPx())
  }
  if (!reduced && !userMoved && !map.isMoving() && !drifting && step !== null) {
    drifting = true
    map.easeTo({ bearing: map.getBearing() + 14, duration: 26000, easing: (t) => t, essential: true })
  }
}

if (map) {
  window.__tm = map
  map.on('load', () => { ready = true; document.documentElement.classList.add('tm-ready'); map.jumpTo(overview()); const s = step; step = null; go(s ?? -1); onScroll() })
  map.on('error', (e) => { console.warn('[topic map]', e && e.error ? e.error.message : e) })
  map.on('dragstart', () => { userMoved = true; drifting = false })
  map.on('moveend', () => { drifting = false })
  window.addEventListener('resize', () => { map.setPadding(padding()) })
}
onScroll()
requestAnimationFrame(frame)
