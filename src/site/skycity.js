// 合作页的背景：悬在空中的城。八块真实的街区（楼的轮廓和高度来自 OpenStreetMap，光影是 Blender 烘的，
// 见 scripts/maps/build-islands.py）歪着、斜着浮在夜空里，窗和招牌是霓虹的颜色；镜头随着页面滚动从它们之间落下去。
// 全部是实打实的几何体，按屏幕分辨率画，所以是清楚的；辉光只加在发亮的地方。
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

// 每座岛放在哪、多大、怎么歪（单位：1 = 100 米）。有的几乎竖起来，像被另一个方向的重力拉着
const PLACE = [
  { p: [1.6, 0.4, -1.5], s: 1.25, r: [0.22, 0.4, -0.1] },
  { p: [-6.2, -2.6, -6.5], s: 1.0, r: [-0.55, 1.3, 0.38] },
  { p: [6.4, -4.4, -4.2], s: 1.1, r: [0.95, -0.5, 0.2] },
  { p: [-2.2, -7.6, -1.6], s: 1.35, r: [-0.12, 2.1, -0.3] },
  { p: [8.6, 2.6, -11.5], s: 1.2, r: [1.3, 0.7, 0.12] },
  { p: [-8.8, 3.4, -12.5], s: 1.15, r: [0.4, -1.2, -0.5] },
  { p: [3.2, -12.2, -6.2], s: 1.5, r: [0.1, 0.9, 0.16] },
  { p: [-5.6, -14.8, -9.5], s: 1.1, r: [-0.7, -0.3, 0.3] },
]
// 镜头的路：页面从上滚到下，镜头从城的上方一路落到最下面那座岛旁边
const PATH = [
  { at: 0.0, pos: [2.5, 5.2, 11.5], look: [0.6, -0.6, -3.5], roll: -0.05 },
  { at: 0.3, pos: [-3.4, 0.4, 9.2], look: [1.2, -3.6, -4.5], roll: 0.1 },
  { at: 0.62, pos: [4.2, -6.2, 8.2], look: [-1.6, -8.4, -3.2], roll: -0.09 },
  { at: 1.0, pos: [-1.2, -11.6, 7.6], look: [1.6, -13.2, -6.5], roll: 0.06 },
]

export async function mountSky(canvas) {
  let renderer
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }) } catch (e) { return null }
  if (!renderer.capabilities.isWebGL2) return null
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const lite = matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 600
  renderer.setClearColor(0x04070a, 1)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400)
  const uTime = { value: 0 }, uK = { value: 0 }

  // 天：上面是近乎黑的蓝，往下泛青，地平线上压着一条暖色的光
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uK },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uK; varying vec3 vD;
      void main(){ float h = vD.y;
        vec3 c = mix(vec3(0.006, 0.016, 0.022), vec3(0.002, 0.004, 0.008), smoothstep(-0.2, 0.6, h));
        c += vec3(0.012, 0.055, 0.05) * exp(-pow((h + 0.2) * 3.4, 2.0));                // 青色的雾带（很暗，霓虹才跳得出来）
        c += vec3(0.09, 0.028, 0.012) * exp(-pow((h + 0.62) * 4.5, 2.0));               // 最底下一条暖光
        gl_FragColor = vec4(c * uK, 1.0); }`,
  })))

  // 岛：颜色、霓虹的窗和招牌在这里画；光影用烘好的贴图
  const mat = (tLight, hue) => new THREE.ShaderMaterial({
    uniforms: { uK, uTime, tLight: { value: tLight }, uHue: { value: hue } },
    vertexShader: `attribute vec2 aUv; attribute vec2 aLm; attribute vec2 aKs; varying vec3 vN; varying vec3 vP; varying vec3 vW; varying vec2 vU; varying vec2 vLm; varying float vKind; varying float vSeed;
      void main(){ vN = normalize(normalMatrix * normal); vP = position; vU = aUv; vLm = aLm; vKind = aKs.x; vSeed = aKs.y; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uK, uTime, uHue; uniform sampler2D tLight; varying vec3 vN; varying vec3 vP; varying vec3 vW; varying vec2 vU; varying vec2 vLm; varying float vKind; varying float vSeed;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      // 霓虹只用三种：青、琥珀、朱红（全站的三种强调色），偶尔一格白
      vec3 neon(float r){ return r < 0.42 ? vec3(0.18, 0.95, 0.78) : (r < 0.72 ? vec3(1.0, 0.72, 0.28) : (r < 0.94 ? vec3(1.0, 0.32, 0.18) : vec3(0.9, 0.95, 1.0))); }
      void main(){
        vec3 n = normalize(vN);
        vec3 lm = texture2D(tLight, vLm).rgb * 0.55 + vec3(0.01, 0.014, 0.018);
        float sd = fract(vSeed * 0.123 + uHue);
        vec3 c;
        if (vKind < 0.5) {                                                       // 墙
          vec2 g = vU / vec2(3.2, 3.3), cell = floor(g), f = fract(g);
          float lit = step(0.42, h(cell + vSeed * 0.37));
          float win = step(0.2, f.x) * step(f.x, 0.8) * step(0.28, f.y) * step(f.y, 0.82);
          vec3 tone = neon(fract(sd + step(0.9, h(cell + 5.0)) * 0.31));         // 一栋楼基本是一种颜色，偶尔有几格别的
          vec3 fine = vec3(0.07, 0.078, 0.086) * lm * (1.0 - 0.6 * win) + win * lit * tone * (0.55 + 0.75 * h(cell + 9.7));
          // 有的楼每隔几层横着一道灯带；有的楼侧面竖着一条招牌，慢慢地明暗
          float band = step(0.55, fract(sd * 7.3)) * step(0.86, fract(cell.y / 7.0 + sd)) * step(0.1, f.y) * step(f.y, 0.34);
          float sign = step(0.72, fract(sd * 3.7)) * step(abs(fract(vU.x / 26.0 + sd) - 0.5), 0.045) * smoothstep(6.0, 12.0, vU.y);
          fine += band * tone * 1.5 + sign * neon(fract(sd + 0.5)) * (1.3 + 0.5 * sin(uTime * 1.3 + sd * 40.0));
          float far = clamp(max(fwidth(g.x), fwidth(g.y)) * 1.3 - 0.15, 0.0, 1.0); // 远了以后窗不再一格格画，免得闪
          c = mix(fine, vec3(0.07, 0.078, 0.086) * lm + tone * 0.2 * (0.5 + h(floor(g * 0.2) + vSeed)), far);
        } else if (vKind < 1.5) {                                                // 屋顶：暗的，上面有一格一格很淡的线
          vec2 q = abs(fract(vP.xz / 9.0) - 0.5);
          c = vec3(0.1, 0.108, 0.116) * lm + neon(sd) * 0.12 * smoothstep(0.47, 0.5, max(q.x, q.y));
        } else if (vKind < 2.5) {                                                // 岛底下的岩体：往下越来越暗，挂着零星的灯
          float d = clamp(-vP.y / 150.0, 0.0, 1.0);
          c = mix(vec3(0.11, 0.1, 0.095), vec3(0.03, 0.032, 0.036), d) * (lm + vec3(0.05)) + neon(sd) * 0.5 * pow(1.0 - d, 6.0);
          c += neon(h(floor(vP.xz / 7.0))) * step(0.965, h(floor(vP.xz / 3.0) + floor(vP.y / 3.0))) * 1.4;
        } else {                                                                 // 地面：街上有霓虹映下来的光
          vec2 q = abs(fract(vP.xz / 14.0) - 0.5);
          c = vec3(0.05, 0.055, 0.06) * lm + neon(sd) * 0.3 * smoothstep(0.44, 0.5, max(q.x, q.y)) * (0.4 + lm.g);
        }
        c += neon(sd) * 0.05 * pow(1.0 - abs(n.z), 2.5);                         // 轮廓上一圈光
        float dist = length(vW - cameraPosition);
        c = mix(c, vec3(0.006, 0.024, 0.026), 1.0 - exp(-dist * 0.03));        // 远处沉进青色的雾里（只是变淡，不是变糊）
        gl_FragColor = vec4(c * uK, 1.0);
      }`,
  })

  const isles = []
  try {
    const buf = await (await fetch('/assets/islands/islands.bin')).arrayBuffer()
    const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n
    head.cities.forEach((c, i) => {
      const v = c.verts, o = base + c.offset
      const p16 = new Int16Array(buf.slice(o, o + v * 6)), u16 = new Int16Array(buf.slice(o + v * 6, o + v * 10)), l16 = new Uint16Array(buf.slice(o + v * 10, o + v * 14))
      const pos = new Float32Array(v * 3), uv = new Float32Array(v * 2), lm = new Float32Array(v * 2)
      for (let k = 0; k < v * 3; k++) pos[k] = p16[k] * 0.1
      for (let k = 0; k < v * 2; k++) { uv[k] = u16[k] * 0.1; lm[k] = l16[k] / 65535 }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf.slice(o + v * 14, o + v * 17)), 3, true))
      g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aLm', new THREE.BufferAttribute(lm, 2))
      g.setAttribute('aKs', new THREE.BufferAttribute(new Float32Array(new Uint8Array(buf.slice(o + v * 17, o + v * 19))), 2))
      const tex = new THREE.TextureLoader().load(c.light); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4
      const mesh = new THREE.Mesh(g, mat(tex, i * 0.37)); mesh.frustumCulled = false; mesh.scale.setScalar(0.01)
      const P = PLACE[i % PLACE.length], holder = new THREE.Group()
      holder.add(mesh); holder.position.set(...P.p); holder.rotation.set(...P.r); holder.scale.setScalar(P.s); scene.add(holder)
      isles.push({ holder, mesh, P, ph: i * 1.7 })
    })
  } catch (e) { console.warn('[sky] 浮岛没有加载', e); return null }

  // 在岛和岛之间穿行的小光点（飞行器的灯）和很细的雨丝；都是清楚的小点、细线
  const fly = (() => {
    const N = lite ? 26 : 60, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), seeds = []
    const cols = [[0.18, 0.95, 0.78], [1.0, 0.72, 0.28], [1.0, 0.32, 0.18]]
    for (let i = 0; i < N; i++) { seeds.push([Math.random() * 6.28, 3 + Math.random() * 9, -15 + Math.random() * 19, 0.05 + Math.random() * 0.12, Math.random() * 6.28]); col.set(cols[i % 3], i * 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))
    m.frustumCulled = false; scene.add(m)
    return { m, tick(t) { for (let i = 0; i < N; i++) { const s = seeds[i], a = s[0] + t * s[3]; pos[i * 3] = Math.cos(a) * s[1]; pos[i * 3 + 1] = s[2] + Math.sin(t * 0.3 + s[4]) * 0.6; pos[i * 3 + 2] = -5 + Math.sin(a) * s[1] * 0.8 } g.attributes.position.needsUpdate = true } }
  })()
  const rain = (() => {
    const N = lite ? 120 : 320, pos = new Float32Array(N * 6), base = []
    for (let i = 0; i < N; i++) base.push([(Math.random() - 0.5) * 34, Math.random() * 30, -18 + Math.random() * 28, 6 + Math.random() * 6])
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9fd8cf, transparent: true, opacity: 0, depthWrite: false }))
    m.frustumCulled = false; scene.add(m)
    return { m, tick(t, cy) { for (let i = 0; i < N; i++) { const b = base[i], y = cy + 14 - ((b[1] + t * b[3]) % 30); pos.set([b[0], y, b[2], b[0] - 0.02, y - 0.34, b[2]], i * 6) } g.attributes.position.needsUpdate = true } }
  })()

  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.42, 0.62)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight, pr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2)
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) {
      renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h)
      camera.aspect = w / h; camera.updateProjectionMatrix()
    }
  }
  const sm = (t) => t * t * (3 - 2 * t)
  const cam = (p) => {
    let i = 0; while (i < PATH.length - 2 && p > PATH[i + 1].at) i++
    const a = PATH[i], b = PATH[i + 1], t = sm(Math.min(1, Math.max(0, (p - a.at) / (b.at - a.at))))
    const mix = (x, y) => x.map((v, k) => v + (y[k] - v) * t)
    return { pos: mix(a.pos, b.pos), look: mix(a.look, b.look), roll: a.roll + (b.roll - a.roll) * t }
  }
  let pT = 0, p = 0, shiftT = 0, shift = 0, dimT = 0, dim = 0, px = 0, py = 0, pxT = 0, pyT = 0
  window.addEventListener('pointermove', (e) => { pxT = (e.clientX / window.innerWidth) * 2 - 1; pyT = (e.clientY / window.innerHeight) * 2 - 1 }, { passive: true })
  const look = new THREE.Vector3(), fwd = new THREE.Vector3()
  let last = performance.now(), born = -1, running = true, raf = 0
  function frame(now) {
    raf = running ? requestAnimationFrame(frame) : 0
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    if (born < 0) born = now
    if (!reduced) uTime.value += dt
    size()
    const k = reduced ? 1 : 1 - Math.exp(-dt * 2.6)
    p += (pT - p) * k; shift += (shiftT - shift) * k; dim += (dimT - dim) * k; px += (pxT - px) * k; py += (pyT - py) * k
    uK.value = Math.min(1, (now - born) / 1600) * (1 - dim * 0.6)
    const c = cam(p), t = uTime.value
    camera.position.set(c.pos[0] + px * 0.5, c.pos[1] - py * 0.3 + Math.sin(t * 0.21) * 0.12, c.pos[2])
    look.set(c.look[0], c.look[1], c.look[2]); camera.up.set(Math.sin(c.roll + Math.sin(t * 0.13) * 0.012), Math.cos(c.roll), 0); camera.lookAt(look)
    // 文字在哪一边，画面就往另一边让
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (Math.abs(shift) > 0.002) camera.setViewOffset(w, h, -w * 0.2 * shift, 0, w, h); else if (camera.view && camera.view.enabled) camera.clearViewOffset()
    // 岛：各自轻轻地浮、慢慢地转
    for (const o of isles) {
      o.holder.position.y = o.P.p[1] + (reduced ? 0 : Math.sin(t * 0.42 + o.ph) * 0.16 + Math.sin(t * 0.17 + o.ph * 2.0) * 0.08)
      o.holder.rotation.set(o.P.r[0] + (reduced ? 0 : Math.sin(t * 0.19 + o.ph) * 0.02), o.P.r[1] + (reduced ? 0 : t * 0.018), o.P.r[2] + (reduced ? 0 : Math.cos(t * 0.23 + o.ph) * 0.02))
    }
    fly.tick(t); fly.m.material.opacity = uK.value
    rain.tick(t, camera.position.y); rain.m.material.opacity = 0.22 * uK.value
    composer.render()
  }
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) } })
  raf = requestAnimationFrame(frame)
  // p：页面滚了多少（0–1）；shift：文字在左是 1、在右是 -1、居中是 0；dim：读正文时把背景压暗多少
  return { set({ p: pp, shift: s = 0, dim: d = 0 }) { pT = pp; shiftT = s; dimT = d } }
}
