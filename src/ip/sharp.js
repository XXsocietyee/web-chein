// 模式页的第三种地图画法“立体”：真实的楼和街，拉近也是清楚的（MapLibre + OpenFreeMap 矢量瓦片）。
// 另外两种（平面、实景）还是原来的 field.js。五张卡片各有一种看得见的效果：
//   城市定向：一条真实的线一站一站点亮；自由探索：门店去一家亮一家；城市大富翁：街区变成格子，三队占地盘；
//   迷雾探索：人走到哪里，哪里才亮；IP 入城：地标上立起入口。
// 用法：const sharp = createSharpMap(容器元素)；每一帧 sharp.set({ index, enter })；sharp.show(true/false)。
import * as maplibregl from 'maplibre-gl'
import { tileUrl, transformRequest, watchTiles } from '../site/tiles.js'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import './sharp.css'
import { EN } from '../site/chrome.js'
import { MODELS } from './models.js'
import ROUTES from '../topicmap/routes.json'
import DEMO from '../modes/demo.json'

export function createSharpMap(container, onLive = () => {}) {
maplibregl.setWorkerUrl(workerUrl)
const L = (zh, en) => (EN ? en : zh)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const narrow = () => window.innerWidth <= 860
const N = MODELS.length
// 文字在哪一边（models.js 里 side：1 在左，-1 在右），镜头往另一边让
const SIDE = MODELS.map((m) => (m.side === -1 ? 'right' : 'left'))
const live = (i, text) => onLive(i, text)
let entered = 0                                   // 0：还在转卡片；1：已经走进这张卡片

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
    omt: { type: 'vector', url: tileUrl() },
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
    { id: 'route-ribbon', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ff5a36', 'line-opacity': 0.26, 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 3, 15, 8, 17, 22, 19, 60] } },
    { id: 'route-glow', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 5, 15, 11, 17, 27, 19, 68], 'line-gradient': ['step', ['line-progress'], 'rgba(241, 237, 228, 0)', 1, 'rgba(241, 237, 228, 0)'] } },
    { id: 'route-walk', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 3, 15, 8, 17, 22, 19, 60], 'line-gradient': ['step', ['line-progress'], 'rgba(255, 90, 54, 0)', 1, 'rgba(255, 90, 54, 0)'] } },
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
    { id: 'trail-glow', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#dfe9ee', 'line-width': 16, 'line-blur': 14, 'line-opacity': 0.3 } },
    { id: 'trail', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#eef4f6', 'line-width': 2.2 } },
    { id: 'spot', type: 'circle', source: 'spot', paint: { 'circle-pitch-alignment': 'map', 'circle-color': 'rgba(255, 255, 255, 0.06)', 'circle-stroke-color': ['coalesce', ['get', 'color'], '#ffc857'], 'circle-stroke-width': 1.2, 'circle-radius': 0, 'circle-stroke-opacity': 0.9 } },
  ],
}
// 面板在左边时，镜头把画面往右让；在右边时往左让
const padding = (side) => {
  if (entered < 0.5) return { top: 0, bottom: 0, left: 0, right: 0 }
  if (narrow()) return { top: 70, bottom: window.innerHeight * 0.46, left: 0, right: 0 }
  const w = Math.min(640, window.innerWidth * 0.42)
  return side === 'right' ? { top: 70, bottom: 60, left: 40, right: w } : side === 'left' ? { top: 70, bottom: 60, left: w, right: 40 } : { top: 70, bottom: 60, left: window.innerWidth * 0.3, right: 0 }
}
let map = null
try {
  map = new maplibregl.Map({
    container, style, transformRequest, center: C, zoom: 15.2, pitch: 54, bearing: -20, padding: padding('hero'),
    attributionControl: false, canvasContextAttributes: { antialias: true }, maxPitch: 70, minZoom: 11, maxZoom: 19.5,
    scrollZoom: false, keyboard: false, doubleClickZoom: false, boxZoom: false, touchZoomRotate: false, dragPan: !narrow(), dragRotate: !narrow(), touchPitch: false, fadeDuration: 250,
  })
  watchTiles(map)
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
      if (Math.abs(walked - b) > 0.0004) { map.setPaintProperty('route-walk', 'line-gradient', grad(walked, '#ff5a36')); map.setPaintProperty('route-glow', 'line-gradient', grad(walked, '#f1ede4')) }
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

// ── 外面告诉它：现在是哪一张卡片、走进去了多少 ───────────────────────────────────────
let mode = null, ready = false, spotAt = 0, spotR = 28, drifting = false, shown = false, want = 0
function setMode(m) {
  if (m === mode) return
  const now = performance.now()
  if (mode !== null) CTRL[mode].leave()
  mode = m
  map.getSource('spot').setData(fc()); drifting = false
  CTRL[m].enter(now)
}
let last = performance.now()
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (now - last) / 1000); last = now
  if (!map || !ready || !shown || document.hidden) return
  if (mode !== want) setMode(want)
  CTRL[mode].tick(now, dt)
  const age = (now - spotAt) / 1000
  if (age < 6) map.setPaintProperty('spot', 'circle-radius', (spotR * (0.3 + 0.7 * (1 - Math.exp(-age * 3))) * (1 + (reduced ? 0 : Math.sin(age * 1.6) * 0.06))) / mPerPx())
  if (!reduced && !userMoved && !map.isMoving() && !drifting && mode !== 2 && mode !== 3) { drifting = true; map.easeTo({ bearing: map.getBearing() + 12, duration: 24000, easing: (t) => t, essential: true }) }
}
if (map) {
  map.on('load', () => { ready = true; container.classList.add('is-ready') })
  map.on('error', (e) => { console.warn('[sharp map]', e && e.error ? e.error.message : e) })
  map.on('dragstart', () => { userMoved = true; drifting = false })
  map.on('moveend', () => { drifting = false })
  requestAnimationFrame(frame)
}
return {
  ok: Boolean(map),
  // index：正对着的是哪一张卡片；enter：0 还在转卡片 … 1 已经走进去（走进去以后镜头给文字让出一边）
  set({ index, enter }) {
    want = ((index % N) + N) % N
    const e = enter > 0.5 ? 1 : 0
    if (e !== entered) { entered = e; if (map && ready && mode !== null) map.easeTo({ padding: padding(SIDE[mode]), duration: 900, essential: true }) }
  },
  show(v) { shown = v; container.classList.toggle('is-on', v); if (v && map) requestAnimationFrame(() => map.resize()) },
}
}
