// 模式页：一张真实的上海地图（苏州河口到外滩），五种模式各有一种看得见的效果，都演在这张图上。
//   01 城市定向   一条真实的步行线，一站一站点亮
//   02 自由探索   十几家真实门店的位置，想先去哪家都行，去一家亮一家
//   03 城市大富翁 街区变成格子，三支队伍一格一格占地盘，楼跟着变成队伍的颜色
//   04 迷雾探索   整座城是暗的，人走到哪里，哪里的楼才亮起来
//   05 IP 入城    几座真实的地标上立起“入口”
// 文字仍然来自 src/ip/models.js。地图和主题地图是同一套画法（MapLibre + OpenFreeMap 矢量瓦片），拉近不糊。
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { initChrome, EN, glideTo, jumpTo } from '../site/chrome.js'
import { MODELS } from '../ip/models.js'
import ROUTES from '../topicmap/routes.json'
import DEMO from './demo.json'

initChrome()
maplibregl.setWorkerUrl(workerUrl)

const $ = (s) => document.querySelector(s)
const L = (zh, en) => (EN ? en : zh)
const T = (m) => (EN ? m.en : m.zh)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const narrow = () => window.innerWidth <= 860
const N = MODELS.length
const pad2 = (n) => String(n).padStart(2, '0')

// ── 文字 ───────────────────────────────────────────────────────────────────────
// 每种模式的面板放在哪一边：左、右交替，镜头给另一边留出地方
const SIDE = ['left', 'right', 'left', 'right', 'left']
function block(b, i) {
  if (b.type === 'steps') return `<section class="md-blk"><h3>${esc(b.h)}</h3><ol class="md-steps">${b.items.map(([t, d]) => `<li><h4>${esc(t)}</h4><p>${esc(d)}</p></li>`).join('')}</ol></section>`
  if (b.type === 'table') return `<section class="md-blk"><h3>${esc(b.h)}</h3>${b.note ? `<p class="md-blk__note">${esc(b.note)}</p>` : ''}<ul class="md-tbl">${b.rows.map(([a, c, d]) => `<li><b>${esc(a)}</b><em>${esc(c)}</em><span>${esc(d)}</span></li>`).join('')}</ul></section>`
  if (b.type === 'case') return `<section class="md-blk md-case"><div><h3>${esc(b.h)}</h3><p class="md-case__sub">${esc(b.sub)}</p>${b.p.map((p) => `<p>${esc(p)}</p>`).join('')}</div><dl>${b.meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`
  return `<section class="md-blk md-prose"><h3>${esc(b.h)}</h3><div>${b.p.map((p) => `<p>${esc(p)}</p>`).join('')}</div></section>`
}
$('#index').innerHTML = MODELS.map((m, i) => `<li><button type="button" data-go="${i}" style="--tone:${m.tone}"><b>${m.no}</b><span>${esc(T(m).name)}</span><em>${esc(T(m).one)}</em></button></li>`).join('')
$('#rail').innerHTML = MODELS.map((m, i) => `<button type="button" data-go="${i}" style="--tone:${m.tone}" aria-label="${esc(T(m).name)}"><i></i><span>${esc(T(m).name)}</span></button>`).join('')
$('#modes').innerHTML = MODELS.map((m, i) => {
  const t = T(m)
  return `
  <section class="md-sec md-act md-act--${SIDE[i]}" id="${m.id}" data-scene data-mode="${i}" style="--tone:${m.tone}">
    <div class="md-panel">
      <p class="md-no"><b>${m.no}</b><span>/ ${pad2(N)}</span></p>
      <h2 class="md-name">${esc(t.name)}</h2>
      <p class="md-one">${esc(t.one)}</p>
      <p class="md-lead">${esc(t.lead)}</p>
      <ul class="md-facts">${t.facts.map(([b, s]) => `<li><b>${esc(b)}</b><span>${esc(s)}</span></li>`).join('')}</ul>
      <p class="md-live" aria-hidden="true"><i></i><span id="live${i}"></span></p>
    </div>
  </section>
  <section class="md-more" data-mode="${i}" data-more style="--tone:${m.tone}">
    <div class="md-more__in">
      ${t.blocks.map(block).join('')}
      <div class="md-cta">${t.links.map(([label, href, main]) => `<a class="btn ${main ? 'btn--lamp' : 'btn--line'}" href="${href}">${esc(label)}</a>`).join('')}</div>
    </div>
  </section>`
}).join('')
const sectionOf = (i) => document.querySelector(`.md-act[data-mode="${i}"]`)
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]'); if (!b) return
  const s = sectionOf(Number(b.dataset.go)); if (s) glideTo(s.getBoundingClientRect().top + window.scrollY)
})
const live = (i, text) => { const el = document.getElementById('live' + i); if (el && el.textContent !== text) el.textContent = text }

// ── 地图 ───────────────────────────────────────────────────────────────────────
const C = DEMO.center
const paper = (a) => `rgba(241, 237, 228, ${a})`
const feat = (geometry, properties = {}) => ({ type: 'Feature', properties, geometry })
const fc = (features = []) => ({ type: 'FeatureCollection', features })
// 楼的颜色：按“离某样东西多远”来定；再按楼高错开一点，相邻的楼不会是同一个颜色
const jitter = ['*', 3, ['%', ['coalesce', ['get', 'render_height'], 6], 6]]
const WARM = [0, '#d8cfbc', 14, '#aba497', 34, '#7b7770', 70, '#44464a', 150, '#27292c', 420, '#191b1e', 900, '#121416']
const SOFT = [0, '#8a8478', 160, '#5a5956', 340, '#34363a', 700, '#1d1f22', 1200, '#131517']
const DARK = '#16181b'
const lit = (geometry, stops = WARM) => ['interpolate', ['linear'], ['+', ['distance', geometry], jitter], ...stops]
const TEAM = [null, { zh: '琥珀队', en: 'Amber', line: '#ffc857', bld: '#e3c58a' }, { zh: '青队', en: 'Jade', line: '#4fd6a8', bld: '#86cfb6' }, { zh: '朱队', en: 'Vermilion', line: '#ff5a36', bld: '#e79480' }]

const style = {
  version: 8,
  sources: {
    omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    route: { type: 'geojson', lineMetrics: true, data: fc() },
    cells: { type: 'geojson', data: fc() },
    trail: { type: 'geojson', data: fc() },
    spot: { type: 'geojson', data: fc() },
  },
  light: { anchor: 'map', color: '#fff1d6', intensity: 0.62, position: [1.4, 300, 52] },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#0a0c0d' } },
    { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': '#0f1814', 'fill-opacity': 0.9 } },
    { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#101a15', 'fill-opacity': 0.9 } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#05080b' } },
    { id: 'road-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 13,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', ['minor', 'service', 'path', 'track']]]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#f1ede4', 'line-opacity': 0.1, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 0.4, 16, 2.2, 19, 10] } },
    { id: 'road-major', type: 'line', source: 'omt', 'source-layer': 'transportation',
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']]]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#f1ede4', 'line-opacity': 0.17, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 0.6, 14, 2, 16, 6, 19, 26] } },
    // 大富翁的格子：先铺在地上，楼再从上面长出来
    { id: 'cells-fill', type: 'fill', source: 'cells', paint: { 'fill-color': ['match', ['get', 'team'], 1, TEAM[1].line, 2, TEAM[2].line, 3, TEAM[3].line, '#ffffff'], 'fill-opacity': ['case', ['==', ['get', 'team'], 0], 0.02, ['get', 'last'], 0.5, 0.2] } },
    { id: 'bld', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 13,
      paint: {
        'fill-extrusion-color': lit({ type: 'Point', coordinates: C }, SOFT),
        'fill-extrusion-height': ['*', 1.15, ['coalesce', ['get', 'render_height'], 6]],
        'fill-extrusion-base': ['*', 1.15, ['coalesce', ['get', 'render_min_height'], 0]],
        'fill-extrusion-opacity': 0.96, 'fill-extrusion-vertical-gradient': true,
      } },
    // 格子的线画在楼的上面：从上往下看，整座城就是一张棋盘
    { id: 'cells-line', type: 'line', source: 'cells', paint: { 'line-color': ['match', ['get', 'team'], 1, TEAM[1].line, 2, TEAM[2].line, 3, TEAM[3].line, '#ffffff'], 'line-width': ['case', ['get', 'last'], 2.4, 1], 'line-opacity': ['case', ['==', ['get', 'team'], 0], 0.2, 0.9] } },
    { id: 'route-base', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 2, 'line-dasharray': [0.2, 2.2], 'line-opacity': 0.75 } },
    { id: 'route-glow', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': 12, 'line-blur': 10, 'line-gradient': ['step', ['line-progress'], 'rgba(255, 90, 54, 0)', 1, 'rgba(255, 90, 54, 0)'] } },
    { id: 'route-walk', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': 3, 'line-gradient': ['step', ['line-progress'], 'rgba(255, 90, 54, 0)', 1, 'rgba(255, 90, 54, 0)'] } },
    { id: 'trail-glow', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#dfe9ee', 'line-width': 16, 'line-blur': 14, 'line-opacity': 0.3 } },
    { id: 'trail', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#eef4f6', 'line-width': 2.2 } },
    { id: 'spot', type: 'circle', source: 'spot', paint: { 'circle-pitch-alignment': 'map', 'circle-color': 'rgba(255, 255, 255, 0.06)', 'circle-stroke-color': ['coalesce', ['get', 'color'], '#ffc857'], 'circle-stroke-width': 1.2, 'circle-radius': 0, 'circle-stroke-opacity': 0.9 } },
  ],
}
// 面板在左边时，镜头把画面往右让；在右边时往左让
const padding = (side) => {
  if (narrow()) return { top: 70, bottom: window.innerHeight * 0.46, left: 0, right: 0 }
  const w = Math.min(640, window.innerWidth * 0.42)
  return side === 'right' ? { top: 70, bottom: 60, left: 40, right: w } : side === 'left' ? { top: 70, bottom: 60, left: w, right: 40 } : { top: 70, bottom: 60, left: window.innerWidth * 0.3, right: 0 }
}
let map = null
try {
  map = new maplibregl.Map({
    container: 'map', style, center: C, zoom: 15.2, pitch: 54, bearing: -20, padding: padding('hero'),
    attributionControl: false, canvasContextAttributes: { antialias: true }, maxPitch: 70, minZoom: 11, maxZoom: 19.5,
    scrollZoom: false, keyboard: false, doubleClickZoom: false, boxZoom: false, touchZoomRotate: false, dragPan: !narrow(), dragRotate: !narrow(), touchPitch: false, fadeDuration: 250,
  })
} catch (e) { console.warn('[modes] 地图没有启动', e); document.documentElement.classList.add('md-nomap') }

const mPerPx = () => (78271.517 * Math.cos((map.getCenter().lat * Math.PI) / 180)) / Math.pow(2, map.getZoom())
const tone = (expr) => map.setPaintProperty('bld', 'fill-extrusion-color', expr)
const roads = (k) => { map.setPaintProperty('road-minor', 'line-opacity', 0.1 * k); map.setPaintProperty('road-major', 'line-opacity', 0.17 * k) }
let userMoved = false
const fly = (cam, side, ms = 2600) => { userMoved = false; if (reduced) map.jumpTo({ ...cam, padding: padding(side) }); else map.flyTo({ ...cam, padding: padding(side), duration: ms, curve: 1.15, easing: ease, essential: true }) }
// 页面元素做的标记：外层由地图摆位置，里层自己做出现、消失的动画
const marker = (lngLat, cls, html, anchor = 'bottom') => {
  const el = document.createElement('div'); el.className = 'md-mk is-off'; el.innerHTML = `<div class="${cls}">${html}</div>`
  if (map) el._marker = new maplibregl.Marker({ element: el, anchor }).setLngLat(lngLat).addTo(map)
  return el
}
const bearingOf = (a, b) => (Math.atan2((b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), b[1] - a[1]) * 180) / Math.PI
const metres = (a, b) => Math.hypot((a[0] - b[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * 110540)

// ── 01 城市定向：一条真实的线（邮政大楼 → 外白渡桥 → 乍浦路桥 → 外滩源），一站一站点亮 ─────────
const orient = (() => {
  const R = ROUTES['9913801'], stops = R.stops.filter((s) => s.lngLat)
  const pins = stops.map((s, i) => marker(s.lngLat, 'md-pin', `<div class="md-pin__card"><b>${esc(L(s.zh, s.en))}</b></div><span class="md-pin__no">${i + 1}</span><i class="md-pin__stem"></i><i class="md-pin__foot"></i>`))
  let k = -1, next = 0, walked = 0, walkedTo = 0
  const grad = (p, c) => ['step', ['line-progress'], c, Math.min(0.9999, Math.max(0.0001, p)), 'rgba(255, 90, 54, 0)']
  return {
    side: SIDE[0],
    enter(now) { map.getSource('route').setData(feat({ type: 'LineString', coordinates: R.route })); tone(lit({ type: 'LineString', coordinates: R.route })); pins.forEach((p) => p.classList.remove('is-off')); k = -1; next = now; walked = walkedTo = 0 },
    tick(now, dt) {
      if (now >= next) {
        k = (k + 1) % stops.length; next = now + (k === stops.length - 1 ? 4200 : 3200)
        pins.forEach((p, i) => { p.classList.toggle('is-on', i === k); p.classList.toggle('is-done', i < k) })
        walkedTo = stops[k].along / R.length
        if (k === 0) walked = 0
        const nx = stops[Math.min(stops.length - 1, k + 1)], pv = stops[Math.max(0, k - 1)]
        fly({ center: stops[k].lngLat, zoom: narrow() ? 16.4 : 16.9, pitch: 60, bearing: bearingOf(pv.lngLat, nx.lngLat) + (k % 2 ? 30 : -30) }, this.side, 2400)
        map.getSource('spot').setData(fc([feat({ type: 'Point', coordinates: stops[k].lngLat }, { color: '#ff5a36' })])); spotAt = now; spotR = 28
        live(0, L(`第 ${k + 1} 站 / ${stops.length} · ${stops[k].zh}`, `Stop ${k + 1} of ${stops.length} · ${stops[k].en}`))
      }
      const b = walked; walked += (walkedTo - walked) * (1 - Math.exp(-dt * 2.2))
      if (Math.abs(walked - b) > 0.0004) { map.setPaintProperty('route-walk', 'line-gradient', grad(walked, '#ff5a36')); map.setPaintProperty('route-glow', 'line-gradient', grad(walked, 'rgba(255, 90, 54, 0.5)')) }
    },
    leave() { pins.forEach((p) => p.classList.add('is-off')); map.getSource('route').setData(fc()) },
  }
})()

// ── 02 自由探索：十几家真实门店的位置，没有顺序，去一家亮一家 ──────────────────────────────
const free = (() => {
  const shops = DEMO.shops, pins = shops.map((s) => marker(s, 'md-shop', '<i></i>', 'center'))
  let order = [], n = 0, next = 0
  const apply = () => tone(n ? lit({ type: 'MultiPoint', coordinates: order.slice(0, n).map((i) => shops[i]) }, [0, '#e2d3ad', 18, '#b3a98f', 45, '#6f6c66', 90, '#3a3c3f', 200, '#222427', 600, '#15171a']) : DARK)
  return {
    side: SIDE[1],
    enter(now) { pins.forEach((p) => p.classList.remove('is-off', 'is-on')); order = shops.map((_, i) => i).sort(() => Math.random() - 0.5); n = 0; next = now + 1500; apply(); fly({ center: C, zoom: narrow() ? 15.2 : 15.75, pitch: 48, bearing: 62 }, this.side); live(1, L(`已点亮 0 / ${shops.length} 家`, `0 of ${shops.length} shops lit`)) },
    tick(now) {
      if (now < next) return
      if (n >= shops.length) { pins.forEach((p) => p.classList.remove('is-on')); n = 0; order.sort(() => Math.random() - 0.5); next = now + 1400; apply() }
      else {
        const i = order[n]; n++; pins[i].classList.add('is-on'); next = now + (n >= shops.length ? 3600 : 1250); apply()
        map.getSource('spot').setData(fc([feat({ type: 'Point', coordinates: shops[i] }, { color: '#ffc857' })])); spotAt = now; spotR = 34
      }
      live(1, L(`已点亮 ${n} / ${shops.length} 家`, `${n} of ${shops.length} shops lit`))
    },
    leave() { pins.forEach((p) => p.classList.add('is-off')) },
  }
})()

// ── 03 城市大富翁：街区变成格子，三支队伍一格一格占地盘 ─────────────────────────────────────
const monopoly = (() => {
  const HR = 64, kx = 111320 * Math.cos((C[1] * Math.PI) / 180), ky = 110540, cells = []
  for (let q = -6; q <= 6; q++) for (let r = -4; r <= 4; r++) {
    const x = 1.5 * HR * q, y = Math.sqrt(3) * HR * (r + (q & 1 ? 0.5 : 0))
    const ring = []; for (let a = 0; a <= 6; a++) ring.push([C[0] + (x + HR * 0.94 * Math.cos((a * Math.PI) / 3)) / kx, C[1] + (y + HR * 0.94 * Math.sin((a * Math.PI) / 3)) / ky])
    cells.push({ x, y, ring, team: 0, nb: [] })
  }
  cells.forEach((a, i) => cells.forEach((b, j) => { if (i !== j && Math.hypot(a.x - b.x, a.y - b.y) < HR * 1.9) a.nb.push(j) }))
  const seedAt = (x, y) => cells.reduce((best, c, i) => (Math.hypot(c.x - x, c.y - y) < Math.hypot(cells[best].x - x, cells[best].y - y) ? i : best), 0)
  let turn = 0, claims = 0, next = 0, last = -1
  const reset = () => { cells.forEach((c) => (c.team = 0)); [[-380, 180], [360, 210], [20, -300]].forEach(([x, y], t) => { const s = seedAt(x, y); cells[s].team = t + 1; cells[s].nb.slice(0, 2).forEach((j) => (cells[j].team = t + 1)) }); claims = 0; last = -1 }
  const count = (t) => cells.filter((c) => c.team === t).length
  const paint = () => {
    map.getSource('cells').setData(fc(cells.map((c, i) => feat({ type: 'Polygon', coordinates: [c.ring] }, { team: c.team, last: i === last }))))
    const poly = (t) => ({ type: 'MultiPolygon', coordinates: cells.filter((c) => c.team === t).map((c) => [c.ring]) })
    tone(['case', ['<', ['distance', poly(1)], 1], TEAM[1].bld, ['<', ['distance', poly(2)], 1], TEAM[2].bld, ['<', ['distance', poly(3)], 1], TEAM[3].bld, '#2a2c30'])
    live(2, [1, 2, 3].map((t) => `${L(TEAM[t].zh, TEAM[t].en)} ${count(t)}`).join(' · ') + L(' 格', ' blocks'))
  }
  return {
    side: SIDE[2],
    // 像看棋盘那样从上往下看
    enter(now) { reset(); paint(); next = now + 1600; fly({ center: C, zoom: narrow() ? 14.9 : 15.55, pitch: 22, bearing: -8 }, this.side) },
    tick(now) {
      if (now < next) return
      if (claims >= 34) { reset(); paint(); next = now + 1600; return }
      const t = (turn++ % 3) + 1
      const cand = []; cells.forEach((c, i) => { if (c.team !== t && c.nb.some((j) => cells[j].team === t)) cand.push(i) })
      if (cand.length) {
        const free0 = cand.filter((i) => cells[i].team === 0), pool = free0.length && Math.random() < 0.75 ? free0 : cand, pick = pool[Math.floor(Math.random() * pool.length)]   // 多半先占空地，偶尔抢别人的
        cells[pick].team = t; last = pick; claims++
      }
      paint(); next = now + 1350
    },
    leave() { map.getSource('cells').setData(fc()) },
  }
})()

// ── 04 迷雾探索：整座城是暗的，人走到哪里，哪里的楼才亮起来 ────────────────────────────────
const fog = (() => {
  const P = ROUTES['9913601'].route, cum = [0]
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + metres(P[i - 1], P[i]))
  const total = cum[cum.length - 1], you = marker(P[0], 'md-you', '<i></i>', 'center')
  const at = (d) => { let i = 1; while (i < P.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]); return { i, pt: [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t] } }
  let d = 0, next = 0, head = 0
  const step = (now) => {
    const { i, pt } = at(d), line = [...P.slice(0, i), pt]
    if (line.length < 2) line.push([pt[0] + 1e-6, pt[1]])
    map.getSource('trail').setData(feat({ type: 'LineString', coordinates: line }))
    tone(lit({ type: 'LineString', coordinates: line }, [0, '#d7dee2', 22, '#aab2b6', 55, '#62686c', 100, '#2c3033', 170, '#17191b', 400, '#0f1012']))
    if (you._marker) you._marker.setLngLat(pt)
    const ahead = at(Math.min(total, d + 60)).pt; head += ((((bearingOf(pt, ahead) - head) % 360) + 540) % 360 - 180) * 0.35
    userMoved = false
    if (reduced) map.jumpTo({ center: pt, zoom: 16.5, pitch: 60, bearing: head - 20, padding: padding(fogApi.side) })
    else map.easeTo({ center: pt, zoom: narrow() ? 16.1 : 16.5, pitch: 60, bearing: head - 20, padding: padding(fogApi.side), duration: 1000, easing: (t) => t, essential: true })
    live(3, L(`已走 ${Math.round(d)} 米，走过的地方亮了`, `${Math.round(d)} m walked; what you pass lights up`))
  }
  const fogApi = {
    side: SIDE[3],
    enter(now) { you.classList.remove('is-off'); roads(0.3); d = 0; head = bearingOf(P[0], P[Math.min(P.length - 1, 6)]); step(now); next = now + 1000 },
    tick(now) { if (now < next) return; d += 42; if (d > Math.min(total, 1500)) d = 0; step(now); next = now + 1000 },
    leave() { you.classList.add('is-off'); roads(1); map.getSource('trail').setData(fc()) },
  }
  return fogApi
})()

// ── 05 IP 入城：几座真实的地标上立起“入口”（类别取自这一种模式自己的介绍：影视、游戏、角色、品牌）──────
const ip = (() => {
  const KIND = [['影视', 'Film'], ['游戏', 'Game'], ['角色', 'Character'], ['品牌', 'Brand']]
  const lm = DEMO.landmarks, gates = lm.map((p, i) => marker(p.lngLat, 'md-gate', `<div class="md-gate__chip"><b>${esc(L(KIND[i % 4][0], KIND[i % 4][1]))}</b><span>${esc(L(p.zh, p.en))}</span></div><i class="md-gate__beam"></i><i class="md-gate__ring"></i>`))
  let k = -1, next = 0
  return {
    side: SIDE[4],
    enter(now) { gates.forEach((g) => g.classList.remove('is-off')); tone(lit({ type: 'MultiPoint', coordinates: lm.map((p) => p.lngLat) }, [0, '#f1ede4', 30, '#c9c3b6', 70, '#6f6d68', 130, '#34363a', 300, '#1d1f22', 800, '#131517'])); k = -1; next = now },
    tick(now) {
      if (now < next) return
      k = (k + 1) % lm.length; next = now + 4200
      gates.forEach((g, i) => g.classList.toggle('is-on', i === k))
      fly({ center: lm[k].lngLat, zoom: narrow() ? 16.2 : 16.7, pitch: 64, bearing: -30 + k * 75 }, this.side, 3000)
      live(4, L(`${KIND[k % 4][0]} · ${lm[k].zh}`, `${KIND[k % 4][1]} · ${lm[k].en}`))
    },
    leave() { gates.forEach((g) => g.classList.add('is-off')) },
  }
})()
const CTRL = [orient, free, monopoly, fog, ip]

// ── 滚到哪一种，地图就演哪一种 ────────────────────────────────────────────────────
let mode = null, ready = false, spotAt = 0, spotR = 28, drifting = false
const all = [...document.querySelectorAll('[data-mode]')]
function setMode(m, reading) {
  document.body.classList.toggle('is-reading', reading)
  if (m === mode) return
  const now = performance.now()
  if (ready && mode !== null && mode >= 0 && mode < N) CTRL[mode].leave()
  mode = m
  document.body.dataset.mode = m < 0 ? 'hero' : m >= N ? 'end' : String(m)
  document.body.dataset.side = m >= 0 && m < N ? SIDE[m] : 'hero'
  document.querySelectorAll('#rail button').forEach((b, i) => b.setAttribute('aria-current', i === m ? 'true' : 'false'))
  if (m >= 0 && m < N) { try { history.replaceState(null, '', `${location.pathname}#${MODELS[m].id}`) } catch (e) { /* 忽略 */ } }
  if (!map || !ready) return
  map.getSource('spot').setData(fc()); drifting = false
  if (m >= 0 && m < N) CTRL[m].enter(now)
  else { tone(lit({ type: 'Point', coordinates: C }, SOFT)); fly(m < 0 ? { center: C, zoom: narrow() ? 14.6 : 15.2, pitch: 54, bearing: -20 } : { center: C, zoom: narrow() ? 14.4 : 15.0, pitch: 46, bearing: 150 }, 'hero') }
}
function onScroll() {
  const mid = window.innerHeight * 0.5
  let hit = all[0]
  for (const el of all) { const r = el.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { hit = el; break } }
  const v = hit.dataset.mode
  setMode(v === 'end' ? N : Number(v), hit.hasAttribute('data-more'))
}
window.addEventListener('scroll', onScroll, { passive: true })

let last = performance.now()
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (now - last) / 1000); last = now
  if (!map || !ready || document.hidden) return
  if (mode >= 0 && mode < N) CTRL[mode].tick(now, dt)
  // 落点上的一圈：先放大再稳住
  const age = (now - spotAt) / 1000
  if (age < 6) map.setPaintProperty('spot', 'circle-radius', (spotR * (0.3 + 0.7 * (1 - Math.exp(-age * 3))) * (1 + (reduced ? 0 : Math.sin(age * 1.6) * 0.06))) / mPerPx())
  // 镜头停下以后慢慢地转（棋盘那一屏和跟着人走的那一屏不转）
  if (!reduced && !userMoved && !map.isMoving() && !drifting && mode !== 2 && mode !== 3) { drifting = true; map.easeTo({ bearing: map.getBearing() + 12, duration: 24000, easing: (t) => t, essential: true }) }
}

if (map) {
  // 标记对象挂在元素上，跟着人走的那个点要用
  map.on('load', () => { ready = true; document.documentElement.classList.add('md-ready'); const m = mode; mode = null; setMode(m ?? -1, document.body.classList.contains('is-reading')); onScroll() })
  map.on('error', (e) => { console.warn('[modes]', e && e.error ? e.error.message : e) })
  map.on('dragstart', () => { userMoved = true; drifting = false })
  map.on('moveend', () => { drifting = false })
  window.addEventListener('resize', () => { if (mode !== null) map.setPadding(padding(mode >= 0 && mode < N ? SIDE[mode] : 'hero')) })
}
// 旧链接：/ip.html#fog、?m=fog
{
  const want = (location.hash || '').slice(1) || new URLSearchParams(location.search).get('m') || ''
  const i = MODELS.findIndex((m) => m.id === want)
  // 等字体和版面都定了再跳（早了位置会偏）；用 jumpTo 是因为页面的滚动由平滑滚动接管着
  const go = () => { const s = sectionOf(i); if (s) jumpTo(s.getBoundingClientRect().top + window.scrollY) }
  if (i >= 0) { if (document.readyState === 'complete') requestAnimationFrame(go); else window.addEventListener('load', () => requestAnimationFrame(go)); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => requestAnimationFrame(go)) }
}
onScroll()
requestAnimationFrame(frame)
