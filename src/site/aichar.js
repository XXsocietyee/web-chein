// AI 的两块 3D 画面。气质：一间很干净的控制室——黑的台面、白的细线、只有一种强调色（琥珀）。
// 想讲的是“虚拟和现实叠在一起”：
//   · 人物是“正在被做出来的”：一道扫描线从脚往上走，线以下已经是实体，线以上还是白色线框
//   · 一张沙盘：真实的街区（苏州河口到外滩，OpenStreetMap）画成细线的微缩模型，路线和站点是琥珀色
//   · 背后是真实的外滩夜景照片（现实），桌上是它的线框（虚拟）
//   story（首页）：AI 角色（扫描成形 + 一圈“性格”刻度）、AI 向导（沙盘上带路的光点）、天气、剧本（分支在被改写）
//   config（构建页）：转台上的角色可以换人、换颜色，每次换人重新扫描成形
// 模型：Quaternius（CC0）；夜景：Poly Haven Shanghai Bund（CC0）。见 public/assets/chars/SOURCES.md。
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const loader = new GLTFLoader(), cache = new Map()
const load = (name) => { if (!cache.has(name)) cache.set(name, loader.loadAsync(`/assets/chars/${name}.glb`)); return cache.get(name) }
const ACCENT = { lamp: 0xff5a36, signal: 0xffc857, jade: 0x4fd6a8, paper: 0xf1ede4 }
const AMBER = 0xffc857, CERAMIC = 0xe9e5dd, GRAPHITE = 0x1b1e22
const sm = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const line = (pts, color, opacity, Cls = THREE.LineSegments) => { const l = new Cls(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); l.frustumCulled = false; return l }
const circle = (r, y, n = 96) => { const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2; p.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(b) * r, y, Math.sin(b) * r) } return p }

// 把一个模型做成“白瓷的身体 + 白色线框”两层，中间用一道水平面切开（setScan）：面以下是实体，面以上是线框。
// accent：哪几块材质是“衣服”（深色，或者构建页里可以换的颜色）；hide：不要的零件
function prep(gltf, height, { hide = /^$/, accent = /^$/ } = {}) {
  const root = gltf.scene, meshes = [], mats = {}
  root.traverse((o) => { if (o.isMesh) meshes.push(o) })
  const cutSolid = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e3), cutWire = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e3)
  const wire = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.4, depthWrite: false, clippingPlanes: [cutWire] }), none = new THREE.MeshBasicMaterial({ visible: false })
  meshes.forEach((o) => {
    o.frustumCulled = false
    const list = Array.isArray(o.material) ? o.material : [o.material]
    list.forEach((m) => {
      mats[m.name] = m
      if (hide.test(m.name)) { m.visible = false; return }
      const c = m.color, eye = /eye|^light$/i.test(m.name) || (c && c.r > 0.6 && c.g < 0.25 && c.b < 0.25)
      if (eye) { m.color.set(AMBER); m.emissive = new THREE.Color(AMBER); m.emissiveIntensity = 1.8 }
      else { m.color.set(accent.test(m.name) ? GRAPHITE : CERAMIC); m.metalness = accent.test(m.name) ? 0.3 : 0.05; m.roughness = accent.test(m.name) ? 0.5 : 0.4 }
      m.clippingPlanes = [cutSolid]
    })
    const wm = Array.isArray(o.material) ? list.map((m) => (hide.test(m.name) ? none : wire)) : hide.test(list[0].name) ? none : wire
    const w = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, wm) : new THREE.Mesh(o.geometry, wm)
    if (o.isSkinnedMesh) w.bind(o.skeleton, o.bindMatrix)
    w.position.copy(o.position); w.quaternion.copy(o.quaternion); w.scale.copy(o.scale); w.frustumCulled = false; o.parent.add(w)
  })
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), k = height / (size.y || 1)
  root.scale.multiplyScalar(k); root.updateMatrixWorld(true)
  const b2 = new THREE.Box3().setFromObject(root), c2 = b2.getCenter(new THREE.Vector3())
  root.position.x -= c2.x; root.position.z -= c2.z; root.position.y -= b2.min.y
  const g = new THREE.Group(); g.add(root)
  const mixer = gltf.animations.length ? new THREE.AnimationMixer(root) : null
  const clips = Object.fromEntries(gltf.animations.map((a) => [a.name, a]))
  let cur = null
  const play = (name, { once = false, back = null, fade = 0.35 } = {}) => {
    if (!mixer || !clips[name]) return
    const a = mixer.clipAction(clips[name])
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once
    if (cur && cur !== a) a.crossFadeFrom(cur, fade, false)
    a.play(); cur = a
    if (once && back) { const done = (e) => { if (e.action === a) { mixer.removeEventListener('finished', done); play(back) } }; mixer.addEventListener('finished', done) }
  }
  const wp = new THREE.Vector3()
  // u：0（全是线框）… 1.1（全是实体）
  const setScan = (u) => { g.getWorldPosition(wp); const y = wp.y + u * height; cutSolid.constant = y; cutWire.constant = -y; return y }
  setScan(1.2)
  return { g, mixer, play, mats, clips, height, setScan, wire }
}
// 一个黑亮的圆台，边上一圈白线
function plinth(r, h = 0.05) {
  const g = new THREE.Group()
  const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 96), new THREE.MeshBasicMaterial({ color: 0x07090b })); d.position.y = -h / 2; g.add(d)   // 纯黑的台面，一点不反光，线才清楚
  g.add(line(circle(r, 0.002), 0xffffff, 0.55), line(circle(r * 0.62, 0.002), 0xffffff, 0.14))
  return g
}
// 圆台外面一圈刻度，长短在慢慢变（像在调一个人的各项参数）；其中六根是琥珀色
function dial(r, n = 48) {
  const pos = new Float32Array(n * 6), col = new Float32Array(n * 6), a = new THREE.Color(AMBER), w = new THREE.Color(0xffffff)
  for (let i = 0; i < n; i++) { const c = i % 8 === 0 ? a : w; col.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6) }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3))
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false })); l.frustumCulled = false
  const seed = Array.from({ length: n }, () => Math.random() * 6.28)
  l.userData.tick = (t, k = 1) => { for (let i = 0; i < n; i++) { const an = (i / n) * Math.PI * 2, len = (i % 8 === 0 ? 0.16 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.9 + seed[i])) : 0.05 + 0.07 * (0.5 + 0.5 * Math.sin(t * 1.7 + seed[i]))) * k; pos.set([Math.cos(an) * r, 0.004, Math.sin(an) * r, Math.cos(an) * (r + len), 0.004, Math.sin(an) * (r + len)], i * 6) } geo.attributes.position.needsUpdate = true }
  return l
}

// 线上的安全策略允许 blob: 图片，但不允许用 fetch() 读 blob: 地址——GLTFLoader 在有 createImageBitmap 时正是这么读模型贴图的。
// 去掉它，GLTFLoader 就退回用 <img> 解码。这个文件只在构建页的角色转台里用，页面上没有别的东西依赖它。
try { window.createImageBitmap = undefined } catch (e) { /* 只读就算了 */ }

export async function mountAIStage(el, { mode = 'story', reduced = false } = {}) {
  let renderer
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) } catch (e) { return null }
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.localClippingEnabled = true
  const canvas = renderer.domElement; canvas.className = 'aic'; el.appendChild(canvas)
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(mode === 'story' ? 32 : 28, 1, 0.1, 120)
  const bg = new THREE.Color(0x05070a); scene.background = bg
  scene.fog = new THREE.Fog(bg, 30, 90)
  // 光：冷白的主光，背后一道偏冷的轮廓光；反射来自那张真实的外滩夜景
  const hemi = new THREE.HemisphereLight(0xcfe0f2, 0x0c0a08, 0.35); scene.add(hemi)
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(3, 6, 5); scene.add(key)
  const rim = new THREE.DirectionalLight(0xbfd8ff, 1.6); rim.position.set(-5, 2, -6); scene.add(rim)
  new THREE.TextureLoader().load('/assets/chars/bund-env.jpg', (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(t).texture; scene.environmentIntensity = 0.7; t.dispose(); pm.dispose()
  })
  const mixers = [], tick = []
  let T = 0

  // ── 天气：四种，都是细线和小点 ──
  const WX = { clear: { bg: 0x05070a, fog: [30, 90], hemi: 0.35, key: 1.5 }, rain: { bg: 0x080c10, fog: [16, 46], hemi: 0.3, key: 0.9 }, fog: { bg: 0x262d33, fog: [3, 17], hemi: 0.9, key: 0.6 }, snow: { bg: 0x141c25, fog: [14, 46], hemi: 0.8, key: 1.1 } }
  let weather = 'clear'
  const R = mode === 'story' ? [10, 7, 9] : [4.4, 4.2, 4.4], N = mode === 'story' ? 420 : 160
  const rainPos = new Float32Array(N * 6), snowPos = new Float32Array(N * 3), seeds = Array.from({ length: N }, () => [Math.random(), Math.random(), Math.random(), 0.6 + Math.random() * 0.8])
  const rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rainPos, 3)), new THREE.LineBasicMaterial({ color: 0xcfe2ea, transparent: true, opacity: 0, depthWrite: false }))
  const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(snowPos, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.045, transparent: true, opacity: 0, depthWrite: false }))
  for (const o of [rain, snow]) { o.frustumCulled = false; scene.add(o) }
  const tmpC = new THREE.Color()
  tick.push((t, dt) => {
    const w = WX[weather], k = 1 - Math.exp(-dt * 2.4)
    bg.lerp(tmpC.set(w.bg), k); scene.fog.near += (w.fog[0] - scene.fog.near) * k; scene.fog.far += (w.fog[1] - scene.fog.far) * k
    hemi.intensity += (w.hemi - hemi.intensity) * k; key.intensity += (w.key - key.intensity) * k
    rain.material.opacity += ((weather === 'rain' ? 0.5 : 0) - rain.material.opacity) * k
    snow.material.opacity += ((weather === 'snow' ? 0.95 : 0) - snow.material.opacity) * k
    if (rain.material.opacity > 0.01) { for (let i = 0; i < N; i++) { const s = seeds[i], x = (s[0] - 0.5) * R[0], z = (s[2] - 0.5) * R[2], y = R[1] - ((s[1] * R[1] + t * 9 * s[3]) % R[1]) - 1; rainPos.set([x, y, z, x - 0.05, y - 0.42, z], i * 6) } rain.geometry.attributes.position.needsUpdate = true }
    if (snow.material.opacity > 0.01) { for (let i = 0; i < N; i++) { const s = seeds[i], y = R[1] - ((s[1] * R[1] + t * 0.8 * s[3]) % R[1]) - 1; snowPos.set([(s[0] - 0.5) * R[0] + Math.sin(t * 0.7 + i) * 0.18, y, (s[2] - 0.5) * R[2]], i * 3) } snow.geometry.attributes.position.needsUpdate = true }
  })

  const api = { setWeather(w) { weather = w }, get weather() { return weather } }
  const drone = prep(await load('drone'), mode === 'story' ? 0.5 : 0.46, { accent: /^Main2$|^Edge$/ })
  drone.play('Idle'); mixers.push(drone.mixer)
  // 向导是“虚拟的”：始终是一只琥珀色的线框，不变成实体（角色是实体，向导是全息）
  drone.setScan(-100); drone.wire.color.set(AMBER); drone.wire.opacity = 0.75
  // 扫描线：一圈细细的光，停在“实体 / 线框”的分界上
  const scanRing = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.006, 6, 96), new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0, depthWrite: false })); scanRing.rotation.x = Math.PI / 2; scene.add(scanRing)

  if (mode === 'story') {
    // ── 背后：真实的陆家嘴夜景（现实）──
    {
      const RR = 34, lon = [-28, 104], lat = [0.8, 27], rad = Math.PI / 180, yH = -2.2
      const geo = new THREE.CylinderGeometry(RR, RR, RR * (Math.tan(lat[1] * rad) - Math.tan(lat[0] * rad)), 64, 1, true, Math.PI - (lon[1] - lon[0]) * rad / 2, (lon[1] - lon[0]) * rad)
      const tex = new THREE.TextureLoader().load('/assets/chars/bund-plate.webp'); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1
      const sky = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))
      sky.position.y = yH + RR * (Math.tan(lat[1] * rad) + Math.tan(lat[0] * rad)) / 2; sky.rotation.y = 0.05; sky.renderOrder = -1; scene.add(sky)
      const K = { clear: 0.8, rain: 0.5, snow: 0.6, fog: 0.0 }
      tick.push((t, dt) => { sky.material.opacity += (K[weather] - sky.material.opacity) * (1 - Math.exp(-dt * 2.4)) })
    }
    // 地上两圈很淡的线，给整个场面一个“地面”
    scene.add(line([...circle(4.4, 0), ...circle(6.4, 0)], 0xffffff, 0.1))

    // ── 沙盘：一张黑亮的圆桌，上面是真实街区的线框（虚拟）──
    const TOP = 0.92, C = new THREE.Vector3(0.9, 0, -0.5), TR = 2.5
    const table = new THREE.Group(); table.position.copy(C); scene.add(table)
    const top = plinth(TR, 0.07); top.position.y = TOP; table.add(top)
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.8, TOP - 0.07, 48), new THREE.MeshBasicMaterial({ color: 0x090b0d })); leg.position.y = (TOP - 0.07) / 2; table.add(leg)
    { const p = []; for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, r0 = TR - (i % 6 === 0 ? 0.14 : 0.06); p.push(Math.cos(a) * r0, TOP + 0.003, Math.sin(a) * r0, Math.cos(a) * (TR - 0.02), TOP + 0.003, Math.sin(a) * (TR - 0.02)) } table.add(line(p, 0xffffff, 0.35)) }
    const mini = new THREE.Group(); mini.position.y = TOP + 0.004; table.add(mini)
    let routeLine = null, routePts = [], routeLen = [], stops = []
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: AMBER })); dot.visible = false; mini.add(dot)
    fetch('/assets/chars/table-city.json').then((r) => r.json()).then((d) => {
      const s = (TR - 0.2) / d.r, HS = s * 1.4, near = [], far = [], vert = [], base = [], water = []
      for (const b of d.b) {
        const h = Math.min(b[0], 110) * HS, tgt = b[1] ? near : far, n = (b.length - 2) / 2
        for (let i = 0; i < n; i++) {
          const x0 = b[2 + i * 2] * s, z0 = -b[3 + i * 2] * s, j = (i + 1) % n, x1 = b[2 + j * 2] * s, z1 = -b[3 + j * 2] * s
          tgt.push(x0, h, z0, x1, h, z1); base.push(x0, 0, z0, x1, 0, z1)
          if (b[0] > 14) vert.push(x0, 0, z0, x0, h, z0)
        }
      }
      for (const w of d.water) for (let i = 0; i + 3 < w.length; i += 2) water.push(w[i] * s, 0, -w[i + 1] * s, w[i + 2] * s, 0, -w[i + 3] * s)
      mini.add(line(water, 0x9fc4d8, 0.4), line(base, 0xffffff, 0.12), line(vert, 0xffffff, 0.15), line(far, 0xffffff, 0.36), line(near, 0xffffff, 0.95))
      // 路线：整条是淡的白线，走过的一段是琥珀色
      const rp = d.route.map(([x, y]) => new THREE.Vector3(x * s, 0.012, -y * s)), flat = rp.flatMap((v) => [v.x, v.y, v.z])
      mini.add(line(flat, 0xffffff, 0.3, THREE.Line))
      routeLine = line(flat, AMBER, 1, THREE.Line); routeLine.geometry.setDrawRange(0, 0); mini.add(routeLine)
      routePts = rp; let acc = 0; routeLen = rp.map((v, i) => (acc += i ? v.distanceTo(rp[i - 1]) : 0))
      // 四个站：一根细细的光柱，底下一个小圈
      stops = d.stops.map(([x, y]) => {
        const g = new THREE.Group(); g.position.set(x * s, 0, -y * s)
        const pole = line([0, 0, 0, 0, 0.34, 0], AMBER, 0.9), ring = line(circle(0.07, 0.006, 32), AMBER, 0.9); g.add(pole, ring); mini.add(g)
        let best = 0, bd = 1e9; rp.forEach((v, i) => { const dd = Math.hypot(v.x - g.position.x, v.z - g.position.z); if (dd < bd) { bd = dd; best = i } })
        return { g, pole, ring, at: routeLen[best] / routeLen[routeLen.length - 1] }
      })
    }).catch(() => { /* 沙盘上没有街区也不影响别的 */ })

    // ── AI 角色：站在自己的小圆台上，被一道扫描线“做出来” ──
    const HOST = new THREE.Vector3(-2.0, 0, 1.0)
    const stand = plinth(0.8); stand.position.copy(HOST); scene.add(stand)
    const ring = dial(0.9); ring.position.copy(HOST); scene.add(ring)
    const npc = prep(await load('cyborg'), 1.95, { hide: /^Blade/, accent: /^Accent/ }); npc.g.position.copy(HOST); npc.g.rotation.y = 0.55; scene.add(npc.g)
    npc.play('Idle_Neutral'); mixers.push(npc.mixer)
    scene.add(drone.g)
    const voice = document.createElement('div'); voice.className = 'aic-voice'; voice.innerHTML = '<i></i><i></i><i></i><i></i><i></i>'; el.appendChild(voice)

    // ── 剧本：一张立着的全息图，故事的分支像线路一样；其中两段被划掉，两段新的长出来（不用字）──
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 448
    const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.69), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }))
    sheet.position.set(3.1, 2.35, -2.3); sheet.rotation.y = -0.5; scene.add(sheet)
    const COL = [70, 230, 390, 550, 700], NODE = [[224], [120, 224, 330], [70, 170, 280, 380], [120, 224, 330], [224]]
    const EDGE = [[0, 0, 1, 0], [0, 0, 1, 1], [0, 0, 1, 2], [1, 0, 2, 0], [1, 0, 2, 1], [1, 1, 2, 1], [1, 1, 2, 2], [1, 2, 2, 2], [1, 2, 2, 3], [2, 0, 3, 0], [2, 1, 3, 0], [2, 1, 3, 1], [2, 2, 3, 1], [2, 3, 3, 2], [3, 0, 4, 0], [3, 1, 4, 0], [3, 2, 4, 0]]
    const OLD = [6, 12], NEW = [[1, 1, 2, 3], [2, 3, 3, 1]]
    const seg = (a, b, c, d2, k = 1) => { const x0 = COL[a], y0 = NODE[a][b], x1 = COL[c], y1 = NODE[c][d2], mx = (x0 + x1) / 2; cx.beginPath(); cx.moveTo(x0, y0); cx.bezierCurveTo(mx, y0, mx, y1, x1, y1); cx.setLineDash(k < 1 ? [k * 260, 400] : []); cx.stroke() }
    const draw = (p) => {
      cx.clearRect(0, 0, 768, 448); cx.lineCap = 'round'
      cx.fillStyle = 'rgba(5, 7, 10, 0.78)'; cx.fillRect(0, 0, 768, 448); cx.strokeStyle = 'rgba(241, 237, 228, 0.3)'; cx.lineWidth = 2; cx.setLineDash([]); cx.strokeRect(1, 1, 766, 446)   // 深色的底，后面的夜景不抢线
      EDGE.forEach((e, i) => { const old = OLD.includes(i), o = old ? 1 - sm(p * 2.4 - OLD.indexOf(i) * 0.4) : 1; cx.strokeStyle = `rgba(241, 237, 228, ${0.55 * o + (old ? 0.08 : 0)})`; cx.lineWidth = 2; seg(...e) })
      NEW.forEach((e, i) => { const k = sm(p * 2.2 - 0.8 - i * 0.5); if (k <= 0) return; cx.strokeStyle = '#ffc857'; cx.lineWidth = 3; seg(...e, k) })
      cx.setLineDash([])
      NODE.forEach((col, a) => col.forEach((y) => { cx.beginPath(); cx.arc(COL[a], y, 6, 0, 6.3); cx.fillStyle = '#05070a'; cx.fill(); cx.strokeStyle = 'rgba(241, 237, 228, 0.9)'; cx.lineWidth = 2; cx.stroke() }))
      tex.needsUpdate = true
    }
    draw(0)

    let focus = 'npc', at = 0, scanAt = 0
    api.focus = (kf) => {
      focus = kf; at = 0
      if (kf === 'npc') { scanAt = T; npc.play('Wave', { once: true, back: 'Idle_Neutral' }) }
      if (kf === 'guide') { drone.play('Walk'); npc.play('Interact', { once: true, back: 'Idle_Neutral' }) } else drone.play('Idle')
    }
    const CAM = { npc: [[0.5, 1.6, 5.5], [-1.45, 1.12, 0.8]], guide: [[2.5, 3.5, 3.6], [0.9, 0.95, -0.55]], weather: [[3.9, 2.6, 6.3], [0.2, 1.1, -0.3]], script: [[1.5, 2.15, 3.5], [2.8, 2.25, -2.0]] }
    const pos = new THREE.Vector3(...CAM.npc[0]), look = new THREE.Vector3(...CAM.npc[1]), tp = new THREE.Vector3(), tl = new THREE.Vector3(), head = new THREE.Vector3(), gp = new THREE.Vector3(), home = new THREE.Vector3()
    tick.push((t, dt) => {
      at += dt
      const k = reduced ? 1 : 1 - Math.exp(-dt * 1.9)
      tp.set(...CAM[focus][0]); tl.set(...CAM[focus][1]); pos.lerp(tp, k); look.lerp(tl, k)
      camera.position.set(pos.x + Math.sin(t * 0.21) * 0.2, pos.y + Math.sin(t * 0.17) * 0.06, pos.z); camera.lookAt(look)
      // 扫描成形：每次轮到“AI 角色”，从脚到头重新做一遍
      const u = reduced ? 1.2 : Math.min(1.2, ((t - scanAt) / 3.0) * 1.2), y = npc.setScan(u)
      scanRing.position.set(HOST.x, y, HOST.z); scanRing.material.opacity += ((u < 1.12 ? 0.95 : 0) - scanRing.material.opacity) * 0.15
      ring.userData.tick(t, focus === 'npc' ? 1 : 0.45)
      // 语音气泡
      const you = Math.floor(at / 1.7) % 2 === 1, talk = focus === 'npc' && u > 1.1
      voice.classList.toggle('is-on', talk); voice.classList.toggle('is-you', you)
      if (talk && !you) { head.set(HOST.x, 2.05, HOST.z).project(camera); voice.style.left = ((head.x + 1) * 50 + 6).toFixed(1) + '%'; voice.style.top = ((1 - head.y) * 50).toFixed(1) + '%' }
      if (focus === 'npc' && at > 9) { at = 0; scanAt = t; npc.play('Wave', { once: true, back: 'Idle_Neutral' }) }
      // 向导：沙盘上一个光点沿真实的路线走，走到哪一站，哪一站亮；飞行器跟在它上面
      const total = routeLen.length ? routeLen[routeLen.length - 1] : 0
      const gu = focus === 'guide' ? sm((at * 0.16) % 1.15) : 0
      if (routeLine && total) {
        const dist = Math.min(1, gu) * total; let i = 1; while (i < routePts.length - 1 && routeLen[i] < dist) i++
        const f = (dist - routeLen[i - 1]) / Math.max(1e-6, routeLen[i] - routeLen[i - 1]); gp.lerpVectors(routePts[i - 1], routePts[i], Math.min(1, Math.max(0, f)))
        dot.position.copy(gp); dot.visible = focus === 'guide'
        const pa = routeLine.geometry.attributes.position
        for (let n = 0; n < routePts.length; n++) { const v = n < i ? routePts[n] : gp; pa.setXYZ(n, v.x, v.y, v.z) }
        pa.needsUpdate = true; routeLine.geometry.setDrawRange(0, focus === 'guide' ? routePts.length : 0)
        stops.forEach((s) => { const on = focus === 'guide' && Math.min(1, gu) >= s.at - 0.01; s.pole.material.opacity += ((on ? 1 : 0.25) - s.pole.material.opacity) * 0.12; s.pole.scale.y += ((on ? 1.5 : 0.6) - s.pole.scale.y) * 0.12; s.ring.scale.setScalar(on ? 1 + 0.25 * Math.sin(t * 4) : 1) })
      }
      home.set(HOST.x + 0.8, 1.72 + Math.sin(t * 1.6) * 0.05, HOST.z + 0.35)
      if (focus === 'guide' && total) { mini.localToWorld(gp); drone.g.position.lerp(gp.setY(gp.y + 0.42 + Math.sin(t * 3) * 0.02), 0.12); drone.g.rotation.y += 0.01 } else { drone.g.position.lerp(home, 0.06); drone.g.rotation.y += (-0.7 - drone.g.rotation.y) * 0.06 }
      // 剧本
      sheet.material.opacity += ((focus === 'script' ? 0.95 : 0.4) - sheet.material.opacity) * 0.1
      if (focus === 'script') draw(Math.min(1, at / 3.4))
    })
  } else {
    // ── 构建页：转台上的角色，可以换人、换颜色；每次换人重新扫描成形 ──
    const stand = plinth(1.25, 0.08); scene.add(stand)
    const ring = dial(1.36, 60); scene.add(ring)
    const table = new THREE.Group(); scene.add(table)
    const CAST = [
      { n: 'cyborg', h: 1.75, idle: 'Idle_Neutral', hi: 'Wave', tint: ['Accent'], hide: /^Blade/, accent: /^Accent/ },
      { n: 'punk', h: 1.72, idle: 'Female_Idle', hi: 'Female_Clapping', tint: ['Jacket', 'LightJacket'], accent: /Jacket|Pants|Hair/ },
      { n: 'mech', h: 1.85, idle: 'Idle', hi: 'Hello', tint: ['Accent'], accent: /^Accent$|^Black$/ },
      { n: 'robot', h: 1.7, idle: 'Robot_Idle', hi: 'Robot_Wave', tint: ['Main'], accent: /^Main$|^Black$/ },
    ]
    const made = []
    const get = async (i) => { if (!made[i]) { const c = CAST[i], p = prep(await load(c.n), c.h, { hide: c.hide || /^$/, accent: c.accent }); p.c = c; p.g.visible = false; table.add(p.g); mixers.push(p.mixer); made[i] = p } return made[i] }
    let cur = null, idx = 0, color = ACCENT.signal, swapAt = -9, guideOn = true
    const paint = (p) => p.c.tint.forEach((m) => { if (p.mats[m]) p.mats[m].color.set(color) })
    api.count = CAST.length
    api.show = async (i) => {
      idx = ((i % CAST.length) + CAST.length) % CAST.length
      const p = await get(idx)
      if (cur && cur !== p) cur.g.visible = false
      cur = p; p.g.visible = true; paint(p); p.play(p.c.idle); p.play(p.c.hi, { once: true, back: p.c.idle }); swapAt = T
      get((idx + 1) % CAST.length)
      return idx
    }
    api.next = (d = 1) => api.show(idx + d)
    api.color = (name) => { color = ACCENT[name] ?? color; scanRing.material.color.set(color); if (cur) paint(cur) }
    api.guide = (v) => { guideOn = v }
    scene.add(drone.g); scanRing.scale.setScalar(1.25)
    camera.position.set(0, 1.25, 6.4)
    tick.push((t) => {
      camera.position.x = Math.sin(t * 0.2) * 0.25; camera.lookAt(0, 0.95, 0)
      table.rotation.y = reduced ? 0.4 : 0.4 + Math.sin(t * 0.35) * 0.55
      const u = reduced ? 1.2 : Math.min(1.2, ((t - swapAt) / 2.2) * 1.2)
      if (cur) { const y = cur.setScan(u); scanRing.position.set(0, y, 0); scanRing.material.opacity += ((u < 1.12 ? 0.95 : 0) - scanRing.material.opacity) * 0.15 }
      ring.userData.tick(t + idx * 3.1, 1)
      const a = t * 0.7; drone.g.position.set(Math.cos(a) * 1.45, 1.55 + Math.sin(t * 1.7) * 0.06, Math.sin(a) * 1.45); drone.g.rotation.y = -a
      drone.g.scale.setScalar(drone.g.scale.x + ((guideOn ? 1 : 0.001) - drone.g.scale.x) * 0.12)
    })
    await api.show(0)
  }

  function size() {
    const w = el.clientWidth, h = el.clientHeight, pr = Math.min(window.devicePixelRatio || 1, 2)
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) { renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
  }
  const clock = new THREE.Clock()
  let running = false
  function frame() {
    if (running) requestAnimationFrame(frame)
    const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime
    T = t
    size(); mixers.forEach((m) => m && m.update(dt)); tick.forEach((f) => f(t, dt)); renderer.render(scene, camera)
  }
  api.run = (v) => { if (v === running) return; running = v; if (v) { clock.getDelta(); requestAnimationFrame(frame) } }
  size(); renderer.render(scene, camera)
  return api
}
