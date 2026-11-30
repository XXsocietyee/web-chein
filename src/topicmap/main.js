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
const fact = (label, big, unit) => `<div><dt>${label}</dt><dd><b>${esc(big)}</b>${unit ? `<span>${unit}</span>` : ''}</dd></div>`
$('#heroFacts').innerHTML = [
  fact(L('时长', 'Play time'), R.mins || theme.duration || '90', L('分钟', 'min')),
  fact(L('人数', 'Players'), String(theme.players || '1-4人').replace(/人$/, '').replace('-', '–'), L('人', 'people')),
  R.km ? fact(L('全程约', 'Distance'), R.km, L('公里', 'km')) : '',
  R.total ? fact(L('停留', 'Stops'), R.total, L('处', 'places')) : '',
].join('')
// 封面（不用大）、价格、购买；“出发前”那一大段注意事项收在最后
$('#heroCover').src = theme.imgUrl || '/assets/live-covers/tpl-990051.webp'
const price = theme.priceText || '¥29.9'
$('#heroPrice').textContent = price; $('#endPrice').textContent = price
let buy = `/login.html?redirect=${encodeURIComponent('/checkout.html?id=' + theme.id)}`
try { if (getToken()) buy = `/checkout.html?id=${encodeURIComponent(theme.id)}` } catch (e) { /* 读不到登录状态就先去登录 */ }
for (const a of document.querySelectorAll('[data-buy]')) a.href = buy
{
  const d = String(theme.description || ''), cut = d.indexOf('出发前：')
  if (cut > 40 && !EN) { $('#notes').hidden = false; $('#notesText').textContent = d.slice(cut + 4).trim() }
}
if (!N) $('#walkBtn').hidden = true

$('#stops').innerHTML = stops.map((s, i) => {
  const ph = photos[i]
  const note = !s.lngLat ? L('这一处还没有在地图上标出。', 'This place is not marked on the map yet.') : s.approx ? L('地图上是大致位置。', 'Shown at an approximate position.') : ''
  const prev = hasRoute && s.along != null && i > 0 ? [...stops.slice(0, i)].reverse().find((p) => p.along != null) : null
  const dist = prev ? Math.round(s.along - prev.along) : null
  return `
  <section class="tm-sec tm-stop" data-scene data-step="${i}">
    <div class="tm-col">
      ${ph ? `<figure class="tm-photo"><img src="${esc(ph.src)}" alt="" loading="lazy" decoding="async" /><figcaption><a href="${esc(ph.page)}" target="_blank" rel="noopener">${esc(ph.credit)}</a></figcaption></figure>` : ''}
      <p class="tm-no"><b>${tagText(s)}</b><span>${i + 1} / ${N}</span></p>
      <h2 class="tm-h2 tm-h2--stop">${esc(L(s.zh, s.en))}</h2>
      ${dist && dist > 20 ? `<dl class="tm-rows"><div><dt>${L('离上一处', 'From the last place')}</dt><dd>${dist < 1000 ? dist : (dist / 1000).toFixed(1)}<span>${dist < 1000 ? L('米', 'm') : L('公里', 'km')}</span></dd></div></dl>` : ''}
      ${note ? `<p class="tm-hint">${note}</p>` : ''}
    </div>
  </section>`
}).join('')
if (R.free) $('#endTitle').textContent = L('这个主题没有固定路线，地点自选。', 'No fixed route: you pick the places.')
else if (R.total && N < R.total) $('#endNote').textContent = L(`全程 ${R.total} 处，这里只列出简介里写明的 ${N} 处。`, `${R.total} places in all; only the ${N} named in the public introduction are listed here.`)

// ── 路线条：各站按顺序排开 ───────────────────────────────────────────────────────
const strip = $('#stripSvg'), X = (i) => (N > 1 ? 10 + (i / (N - 1)) * 380 : 200)
strip.innerHTML = `<line class="s-base" x1="10" y1="15" x2="390" y2="15"/><line class="s-walk" id="sWalk" x1="10" y1="15" x2="10" y2="15"/>` +
  stops.map((s, i) => `<g class="s-tick${s.lngLat ? '' : ' is-off'}"><line x1="${X(i)}" y1="9" x2="${X(i)}" y2="21"/><text x="${X(i)}" y="31" text-anchor="middle">${pinText(s)}</text></g>`).join('') +
  `<circle class="s-dot" id="sDot" cx="10" cy="15" r="3.2"/>`
$('#stripName').textContent = L(R.area, R.areaEn)
$('#stripAt').textContent = R.km ? L(`全程约 ${R.km} 公里`, `About ${R.km} km`) : ''
if (!N) $('#strip').hidden = true

// ── 地图样式：夜色的底，离这条线近的楼是亮的，越远越暗 ───────────────────────────────
const lineGeom = hasRoute ? { type: 'LineString', coordinates: R.route } : R.street ? { type: 'MultiLineString', coordinates: R.street } : null
const located = stops.filter((s) => s.lngLat)
const focus = lineGeom || (located.length ? { type: 'MultiPoint', coordinates: located.map((s) => s.lngLat) } : null)
const near = focus ? ['distance', focus] : 400
// 楼的深浅主要看离线多远；再按楼高错开一点，相邻的楼不会是同一个颜色
const tone = ['+', near, ['*', 3, ['%', ['coalesce', ['get', 'render_height'], 6], 6]]]
const paper = (a) => `rgba(241, 237, 228, ${a})`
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
    { id: 'bg', type: 'background', paint: { 'background-color': '#0a0c0d' } },
    { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': '#0f1814', 'fill-opacity': 0.9 } },
    { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#101a15', 'fill-opacity': 0.9 } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#05080b' } },
    { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': '#05080b', 'line-width': 2 } },
    { id: 'road-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 13,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', ['minor', 'service', 'path', 'track']]]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': paper(0.1), 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 0.4, 16, 2.2, 19, 10] } },
    { id: 'road-major', type: 'line', source: 'omt', 'source-layer': 'transportation',
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']]]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': paper(0.17), 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 0.6, 14, 2, 16, 6, 19, 26] } },
    { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': paper(0.12), 'line-width': 1, 'line-dasharray': [3, 3] } },
    { id: 'mask', type: 'fill', source: 'mask', paint: { 'fill-color': 'rgba(4, 5, 6, 0.58)' } },
    { id: 'area-glow', type: 'line', source: 'area', paint: { 'line-color': '#fff', 'line-width': 12, 'line-blur': 10, 'line-opacity': 0.2 } },
    { id: 'walk', type: 'line', source: 'walk', layout: { 'line-join': 'round' },
      paint: { 'line-color': '#fff', 'line-width': 0.8, 'line-dasharray': [1, 3], 'line-opacity': ['match', ['get', 'min'], 1, 0.42, 2, 0.3, 0.2] } },
    // 路线是一条铺在地上的宽带子（朱红，白边），画在楼的下面，所以会被楼挡住一部分，像真的铺在街上。
    // 整条先是淡淡的一层；走过的一段是实的。（学自参考图：真实的城市退成白模，路线和节点用平涂的亮色）
    { id: 'route-ribbon', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ff5a36', 'line-opacity': 0.26, 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 3, 15, 8, 17, 22, 19, 60] } },
    { id: 'street-glow', type: 'line', source: 'street', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#f1ede4', 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 5, 15, 11, 17, 27, 19, 68] } },
    { id: 'street', type: 'line', source: 'street', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ff5a36', 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 3, 15, 8, 17, 22, 19, 60] } },
    { id: 'route-glow', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 5, 15, 11, 17, 27, 19, 68], 'line-gradient': ['step', ['line-progress'], 'rgba(241, 237, 228, 0)', 1, 'rgba(241, 237, 228, 0)'] } },
    { id: 'route-walk', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 3, 15, 8, 17, 22, 19, 60], 'line-gradient': ['step', ['line-progress'], 'rgba(255, 90, 54, 0)', 1, 'rgba(255, 90, 54, 0)'] } },
    { id: 'bld', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 13,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], tone, 0, '#f1ede4', 16, '#d5d1c8', 40, '#9a9892', 80, '#55575a', 160, '#2c2e31', 420, '#1a1c1f', 900, '#121416'],   // 贴着路线的楼是白模
        'fill-extrusion-height': ['*', 1.15, ['coalesce', ['get', 'render_height'], 6]],
        'fill-extrusion-base': ['*', 1.15, ['coalesce', ['get', 'render_min_height'], 0]],
        'fill-extrusion-opacity': 0.96,
        'fill-extrusion-vertical-gradient': true,
      } },
    { id: 'area-line', type: 'line', source: 'area', layout: { 'line-join': 'round' }, paint: { 'line-color': paper(0.85), 'line-width': 1.2 } },
    // 只知道是哪条街的主题：把这条街本身描出来
    // 把找到的点连起来的线：整条是虚线；已经走过的那一段是实的
    { id: 'route-base', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 1.6, 'line-dasharray': [0.2, 2.6], 'line-opacity': 0.55 } },   // 楼上面再留一条细虚线：带子被楼挡住的地方也看得出路往哪走
    { id: 'ring', type: 'circle', source: 'active', paint: { 'circle-pitch-alignment': 'map', 'circle-color': 'rgba(255, 90, 54, 0.1)', 'circle-stroke-color': '#f1ede4', 'circle-stroke-width': 1.2, 'circle-radius': 0, 'circle-stroke-opacity': 0.9 } },
  ],
}

// ── 镜头 ───────────────────────────────────────────────────────────────────────
const padding = () => (narrow() ? { top: 70, bottom: window.innerHeight * 0.6, left: 0, right: 0 } : { top: 70, bottom: 100, left: Math.min(620, window.innerWidth * 0.4), right: 50 })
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
const stepOf = (el) => (el.dataset.step === 'end' ? N : Number(el.dataset.step))
const alongOf = (s) => { // 走到第 s 处时，线画到哪里（没标出来的站沿用上一处）
  if (!hasRoute) return 0
  const p = [...stops.slice(0, s + 1)].reverse().find((q) => q.along != null)
  return p ? p.along / R.length : 0
}
function go(s) {
  if (s === step) return
  step = s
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
  const mid = window.innerHeight * 0.5
  let best = secs[0], bd = 1e9
  for (const el of secs) { const r = el.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - mid); if (d < bd) { bd = d; best = el } }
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
    map.setPaintProperty('route-walk', 'line-gradient', ['step', ['line-progress'], '#ff5a36', p, 'rgba(255, 90, 54, 0)'])
    map.setPaintProperty('route-glow', 'line-gradient', ['step', ['line-progress'], '#f1ede4', p, 'rgba(241, 237, 228, 0)'])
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
