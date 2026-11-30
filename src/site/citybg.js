// 内页的背景：和首页同一座真实的 3D 上海（外滩—南京东路—陆家嘴，夜景）。
// 每一段文字对应一个真实的地点和一个镜头（shot）：页面滚到哪一段，镜头就飞到哪里。
// 鼠标是一束照在城里的光；点击时，落点附近的楼散开、抬起，再落回去。
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { createRealCity } from '../home/realcity.js'

// 真实的地点（米，x 向东、y 向北，原点在外滩附近）。h 镜头看向的高度，dist 距离，pitch 俯角，heading 朝向（0 北、90 东）
export const SHOTS = {
  skyline: { x: 330, y: 60, h: 120, dist: 1250, pitch: 13, heading: 84 },        // 隔着黄浦江看陆家嘴
  bund: { x: -160, y: 260, h: 30, dist: 620, pitch: 24, heading: 20 },           // 外滩沿江的一排老楼
  street: { x: -820, y: -30, h: 20, dist: 430, pitch: 30, heading: 73 },         // 沿南京东路往外滩看
  blocks: { x: -760, y: -160, h: 0, dist: 1250, pitch: 74, heading: 18 },        // 俯瞰南京东路两侧的街区
  pearl: { x: 500, y: 211, h: 190, dist: 760, pitch: 9, heading: 48 },           // 东方明珠
  towers: { x: 1100, y: -450, h: 260, dist: 1150, pitch: 14, heading: 118 },     // 陆家嘴的三座高楼
  river: { x: 260, y: 120, h: 0, dist: 1900, pitch: 50, heading: 350 },          // 高处看黄浦江的弯
  lanes: { x: -1150, y: 260, h: 0, dist: 700, pitch: 52, heading: 140 },         // 南京路北侧的里弄街区
}

export async function createCityBg(canvas, { shot = 'skyline', lite = false } = {}) {
  let renderer
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' }) } catch (e) { return null }
  if (!renderer.capabilities.isWebGL2) return null
  renderer.setClearColor(0x050607, 1)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 600)
  const timeU = { value: 0 }, lightU = { value: new THREE.Vector3(0, 0, 0) }, lightK = { value: 0 }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const coarse = matchMedia('(pointer: coarse)').matches

  const S = 1 / 16                                             // 和首页一样：场景里 1 个单位 = 16 米
  const city = await createRealCity({ url: '/assets/city3d/shanghai-bund.json', fogDensity: 0.0085, shared: { uTime: timeU, uLight: lightU, uLightK: lightK }, lite })
  city.group.scale.setScalar(S)
  scene.add(city.group)
  city.k = 0

  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.35, 0.82)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  const cur = { ...SHOTS[shot] }, target = { ...SHOTS[shot] }
  let draw = 0, drawT = 0, dim = 0, dimT = 0, shiftX = 0, shiftT = 0
  const ptr = new THREE.Vector2(9, 9), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3()
  let tapAt = -1, tapX = 0, tapZ = 0, ptrOn = false

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight, pr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5)
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) {
      renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h)
      camera.aspect = w / h; camera.updateProjectionMatrix()
    }
  }
  const toNdc = (e) => ptr.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1)
  const ground = () => { ray.setFromCamera(ptr, camera); return ray.ray.intersectPlane(plane, hit) }
  if (!coarse) {
    window.addEventListener('pointermove', (e) => { toNdc(e); ptrOn = true }, { passive: true })
    document.addEventListener('pointerleave', () => { ptrOn = false })
  }
  window.addEventListener('pointerdown', (e) => { toNdc(e); if (ground()) { tapX = hit.x; tapZ = hit.z; tapAt = timeU.value } }, { passive: true })

  const D2R = Math.PI / 180
  let last = performance.now(), running = true, raf = 0, born = -1
  function frame(now) {
    raf = running ? requestAnimationFrame(frame) : 0
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    if (!reduced) timeU.value += dt
    if (born < 0) born = now
    size()
    const k = reduced ? 1 : 1 - Math.exp(-dt * 1.6)
    for (const key of ['x', 'y', 'h', 'dist', 'pitch']) cur[key] += (target[key] - cur[key]) * k
    cur.heading += ((((target.heading - cur.heading) % 360) + 540) % 360 - 180) * k     // 朝向走最近的那一边
    draw += (drawT - draw) * k; dim += (dimT - dim) * k; shiftX += (shiftT - shiftX) * k
    const head = (cur.heading + (reduced ? 0 : Math.sin(timeU.value * 0.07) * 5)) * D2R, pit = cur.pitch * D2R
    const dx = Math.sin(head), dz = -Math.cos(head)
    const tx = cur.x * S, tz = -cur.y * S, ty = cur.h * S, dd = cur.dist * S
    camera.position.set(tx - dx * dd * Math.cos(pit), ty + dd * Math.sin(pit), tz - dz * dd * Math.cos(pit))
    camera.lookAt(tx, ty, tz)
    // 画面往一侧让开，给文字留地方（shift：-1 … 1，正数表示城市往右让）
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (Math.abs(shiftX) > 0.002) camera.setViewOffset(w, h, -w * 0.18 * shiftX, 0, w, h); else if (camera.view && camera.view.enabled) camera.clearViewOffset()
    if (ptrOn && ground()) { lightU.value.lerp(hit, 0.2); lightK.value += (1 - lightK.value) * 0.08 } else lightK.value *= 0.94
    city.k = Math.min(1, (now - born) / 1400) * (1 - dim * 0.85)
    city.draw = draw
    city.tap(tapX, tapZ, tapAt < 0 || timeU.value - tapAt > 3 ? -1 : timeU.value - tapAt)
    composer.render()
  }
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) } })
  raf = requestAnimationFrame(frame)

  return {
    shot(name, extra) { Object.assign(target, typeof name === 'string' ? SHOTS[name] : name, extra || {}) },
    snap(name) { Object.assign(target, SHOTS[name]); Object.assign(cur, target) },
    set draw(v) { drawT = v },
    set dim(v) { dimT = v },
    set shift(v) { shiftT = v },
  }
}

// 画布 + 数据来源署名；没有 WebGL2 时什么都不做，页面保持深色底
export async function mountCityBg(opts) {
  let canvas = document.getElementById('field')
  if (!canvas) { canvas = document.createElement('canvas'); canvas.id = 'field'; canvas.className = 'field'; canvas.setAttribute('aria-hidden', 'true'); document.body.insertBefore(canvas, document.body.firstChild) }
  const lite = matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 600
  let bg = null
  try { bg = await createCityBg(canvas, { ...opts, lite }) } catch (e) { console.warn('[city] 背景没有启动', e) }
  if (!bg) { document.documentElement.classList.add('no-webgl'); return null }
  const credit = document.createElement('p')
  credit.className = 'mapcredit'
  credit.innerHTML = (opts && opts.en ? 'Buildings and streets © ' : '楼宇与街道数据 © ') + '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' + (opts && opts.en ? ' contributors' : ' 贡献者')
  document.body.appendChild(credit)
  return bg
}
