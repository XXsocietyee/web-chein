// 城瘾首页的世界：一块画布，一条镜头路线。
// 圆环（故事）→ 穿过圆环坠落 → 亮灯的城市与一条路线 → 升空 → 圆环重新合拢。
import * as THREE from 'three'
// realcity.js（真实城市模型）只在需要时才取：首页不再画城市（state.noCity），不会加载它
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'

// 画面里的“空”一律是纯黑，夜空的底色在最后一道后期里统一加回去，避免天空与雾的颜色对不上
const C_VOID = new THREE.Color(0x000000)
const C_LAMP = new THREE.Color(0xff5a36)    // 朱砂红：主色
const C_SIGNAL = new THREE.Color(0xffc857)  // 灯黄：路线与光
const C_PAPER = new THREE.Color(0xf1ede4)
const GROUND = -60
const FOG_D = 0.0105
const RING_R = 6.2

const FOG_GLSL = /* glsl */ `
  uniform vec3 uFog; uniform float uFogD;
  float fogAmt(float d){ float f = uFogD * d; return 1.0 - exp(-f * f); }
`
const HASH_GLSL = /* glsl */ `
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`

// 镜头关键帧：[T, 位置 xyz, 注视点 xyz]。T 由页面滚动决定（第几屏 + 屏内进度）。
const KEYS = [
  [0.0, 0, 0.8, 16.5, 0, 0, 0],
  [0.9, 0, 8.5, 8.5, 0, -1, 0],
  [1.5, 0, 3, 0.5, 0, -30, -4],
  // 2.0–3.6：沿第五大道。点都落在大道的中线上（终点 (23.2,-37.1)，方向 (0.615,-0.789)），离地约 30 米，
  // 所以是“在街里穿行”的视角，不会切进两边的楼里
  [2.0, -19.85, -18, 18.13, -17.39, -60, 14.97],
  [2.22, -17.39, -44, 14.97, -8.78, -58, 3.93],
  [2.42, -14.93, -58.0, 11.82, -5.09, -58.2, -0.81],
  [2.7, -6.32, -58.1, 0.77, 3.52, -58.2, -11.85],
  [3.0, 1.06, -58.1, -8.70, 10.9, -58.2, -21.32],
  [3.3, 7.21, -58.1, -16.59, 17.05, -58.1, -29.21],
  [3.6, 11.52, -58.0, -22.11, 20.74, -57.6, -33.94],
  [4.3, 8, -8, 2, 9, -60, -0.5],
  [5.2, 0, 6, 30, 0, -60, 0],
  [6.6, 0, 22, 40, 0, -8, 0],
]

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const rnd = (a, b) => a + Math.random() * (b - a)

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

// 一张故事卡：封面 + 底部渐暗 + 城市与标题
function drawCard(canvas, story, img) {
  const W = canvas.width, H = canvas.height
  const g = canvas.getContext('2d')
  g.fillStyle = '#0b111c'
  g.fillRect(0, 0, W, H)
  if (img) {
    const s = Math.max(W / img.width, H / img.height)
    const w = img.width * s, h = img.height * s
    g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
  } else {
    const gr = g.createLinearGradient(0, 0, W, H)
    gr.addColorStop(0, '#1a2233'); gr.addColorStop(1, '#0b111c')
    g.fillStyle = gr; g.fillRect(0, 0, W, H)
  }
  const shade = g.createLinearGradient(0, H * 0.42, 0, H)
  shade.addColorStop(0, 'rgba(4,6,11,0)')
  shade.addColorStop(0.62, 'rgba(4,6,11,0.78)')
  shade.addColorStop(1, 'rgba(4,6,11,0.94)')
  g.fillStyle = shade
  g.fillRect(0, H * 0.42, W, H * 0.58)

  const font = '"Chein Home","PingFang SC","Microsoft YaHei",sans-serif'
  const pad = 44
  g.textBaseline = 'alphabetic'
  // 标题：最多两行
  g.font = `500 50px ${font}`
  const lines = []
  let line = ''
  for (const ch of story.title) {
    if (g.measureText(line + ch).width > W - pad * 2 && line) { lines.push(line); line = ch } else line += ch
  }
  if (line) lines.push(line)
  const shown = lines.slice(0, 2)
  let y = H - pad - (shown.length - 1) * 62
  g.fillStyle = '#f1ede4'
  for (const l of shown) { g.fillText(l, pad, y); y += 62 }
  g.font = `400 25px ${font}`
  g.fillStyle = 'rgba(241,237,228,0.78)'
  g.fillText(`${story.city}　${story.duration} 分钟`, pad, H - pad - shown.length * 62 - 4)
}

export async function createWorld({ canvas, stories, state, onProgress }) {
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const small = Math.min(window.innerWidth, window.innerHeight) < 620
  const lite = coarse || small

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
  renderer.setClearColor(C_VOID, 1)
  const maxAniso = renderer.capabilities.getMaxAnisotropy()

  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(C_VOID, FOG_D)
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400)
  const fogU = { uFog: { value: C_VOID }, uFogD: { value: FOG_D } }
  const timeU = { value: 0 }

  // ── 圆环 ──────────────────────────────────────────
  const N = stories.length
  const ARC = ((Math.PI * 2) / N) * 0.9
  const PW = RING_R * ARC
  const PH = PW * 1.32
  const ring = new THREE.Group()
  const spinner = new THREE.Group()
  ring.add(spinner)
  scene.add(ring)

  const panelGeo = new THREE.PlaneGeometry(PW, PH, 24, 1)
  {
    const p = panelGeo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) / RING_R
      p.setX(i, Math.sin(a) * RING_R)
      p.setZ(i, Math.cos(a) * RING_R - RING_R)
    }
    panelGeo.computeVertexNormals()
  }

  const panelVert = /* glsl */ `
    varying vec2 vUv; varying vec3 vView; varying vec3 vN;
    void main(){
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vView = mv.xyz; vN = normalMatrix * normal;
      gl_Position = projectionMatrix * mv;
    }`
  const panelFrag = /* glsl */ `
    uniform sampler2D map; uniform float uHover; uniform float uTime; uniform vec2 uSize;
    varying vec2 vUv; varying vec3 vView; varying vec3 vN;
    ${FOG_GLSL}
    float sdRound(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    void main(){
      vec2 uv = vUv; if (!gl_FrontFacing) uv.x = 1.0 - uv.x;
      vec2 p = (vUv - 0.5) * uSize;
      float d = sdRound(p, uSize * 0.5, 0.17);
      float aa = fwidth(d);
      float mask = 1.0 - smoothstep(-aa, aa, d);
      if (mask < 0.01) discard;
      vec3 col = texture2D(map, uv).rgb * 0.94;
      float face = gl_FrontFacing ? 1.0 : 0.22;
      col *= face;
      // 薄膜干涉一样的边
      float edge = smoothstep(-0.075, -0.005, d);
      float fres = pow(1.0 - abs(dot(normalize(vN), normalize(-vView))), 2.0);
      float ik = 0.5 + 0.5 * sin(6.2831 * (vUv.y * 0.7 + vUv.x * 0.3 + fres * 1.4 + uTime * 0.04));
      vec3 iri = mix(vec3(1.0, 0.35, 0.21), vec3(1.0, 0.78, 0.34), ik) * 0.75 + vec3(0.25) * ik * ik;   // 边缘的光：朱砂到灯黄，不再是彩虹
      col = mix(col, iri * (1.1 + uHover * 0.9), edge * (0.5 + 0.5 * uHover) * mix(0.35, 1.0, face));
      col += uHover * 0.05 * face;
      col = mix(col, uFog, fogAmt(length(vView)));
      gl_FragColor = vec4(col, mask);
    }`

  const panels = []
  let loaded = 0
  const images = await Promise.all(stories.map((s) => loadImage(s.imgUrl).then((img) => {
    loaded++
    onProgress && onProgress(loaded / N)
    return img
  })))
  // 画布文字需要字体；等不到就先用系统字体，字体到了再重画
  const fontReady = document.fonts ? document.fonts.load('500 50px "Chein Home"', '城瘾故事') : Promise.resolve()
  await Promise.race([fontReady, new Promise((r) => setTimeout(r, 1500))])

  stories.forEach((story, i) => {
    const cv = document.createElement('canvas')
    cv.width = 640; cv.height = Math.round(640 * 1.32)
    drawCard(cv, story, images[i])
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = Math.min(8, maxAniso)
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uHover: { value: 0 }, uTime: timeU, uSize: { value: new THREE.Vector2(PW, PH) }, ...fogU },
      vertexShader: panelVert, fragmentShader: panelFrag, side: THREE.DoubleSide, transparent: true,
    })
    const mesh = new THREE.Mesh(panelGeo, mat)
    const pivot = new THREE.Group()
    pivot.rotation.y = (i / N) * Math.PI * 2
    pivot.add(mesh)
    spinner.add(pivot)
    mesh.userData.index = i
    panels.push({
      mesh, mat, tex, cv, story, img: images[i], hover: 0,
      dx: rnd(-7, 7), dy: rnd(-24, 5), dz: rnd(5, 19),
      rx: rnd(-0.9, 0.9), ry: rnd(-1.2, 1.2), rz: rnd(-0.6, 0.6),
      delay: Math.random(), phase: Math.random() * 6.28,
    })
  })
  fontReady.then(() => panels.forEach((p) => { drawCard(p.cv, p.story, p.img); p.tex.needsUpdate = true })).catch(() => {})

  // 圆环下方一片很淡的暖光：城市在底下亮着
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: C_LAMP }, uCold: { value: C_SIGNAL }, uK: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform vec3 uCold; uniform float uK; varying vec2 vUv;
        void main(){
          float r = length(vUv - 0.5) * 2.0;
          float a = pow(max(1.0 - r, 0.0), 2.6);
          vec3 c = mix(uCold, uColor, smoothstep(0.0, 0.5, 1.0 - r));
          gl_FragColor = vec4(c * a * 0.065 * uK, 1.0);
        }`,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }),
  )
  glow.position.y = -9
  scene.add(glow)

  // ── 漂浮的碎片 ──────────────────────────────────────────
  const SCRAPS = lite ? 70 : 150
  const scrapMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
    SCRAPS,
  )
  const scraps = []
  const tmpColor = new THREE.Color()
  for (let i = 0; i < SCRAPS; i++) {
    const nearRing = i < SCRAPS * 0.5
    const r = nearRing ? rnd(3, 15) : rnd(6, 24)
    const a = Math.random() * 6.28
    scraps.push({
      x: Math.cos(a) * r, y: nearRing ? rnd(-6.5, 6.5) : rnd(-50, -6), z: Math.sin(a) * r,
      s: rnd(0.06, 0.2), rx: rnd(0, 6.28), ry: rnd(0, 6.28), vx: rnd(-0.5, 0.5), vy: rnd(-0.6, 0.6), ph: rnd(0, 6.28),
    })
    tmpColor.copy(C_PAPER).multiplyScalar(rnd(0.25, 0.8))    // 只留白色：首屏像在太空里
    scrapMesh.setColorAt(i, tmpColor)
  }
  scrapMesh.instanceColor.needsUpdate = true
  scrapMesh.frustumCulled = false
  scene.add(scrapMesh)
  scrapMesh.visible = false          // 方形的纸片换成了雪和星星

  // ── 尘埃 ──────────────────────────────────────────
  const DUST = lite ? 1300 : 2800
  const dustGeo = new THREE.BufferGeometry()
  {
    const pos = new Float32Array(DUST * 3), seed = new Float32Array(DUST * 3)
    for (let i = 0; i < DUST; i++) {
      pos[i * 3] = rnd(-46, 46); pos[i * 3 + 1] = rnd(-62, 26); pos[i * 3 + 2] = rnd(-46, 46)
      seed[i * 3] = rnd(0.5, 1.6); seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = Math.random()
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))
  }
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: timeU, uPx: { value: 1 }, uPaper: { value: C_PAPER }, uLamp: { value: C_LAMP }, uSignal: { value: C_SIGNAL }, uPointer: { value: new THREE.Vector2(9, 9) }, uAspect: { value: 1 }, uPK: { value: 0 }, ...fogU },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed; uniform float uTime; uniform float uPx; uniform float uFogD; uniform vec2 uPointer; uniform float uAspect; uniform float uPK;
      varying float vA; varying float vTint;
      void main(){
        vec3 p = position;
        p.y += sin(uTime * 0.12 + aSeed.y * 6.28) * 0.6;
        p.x += cos(uTime * 0.09 + aSeed.y * 9.0) * 0.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        gl_PointSize = clamp(aSeed.x * uPx * 46.0 / max(d, 0.1), 1.0, 22.0 * uPx);
        float f = uFogD * d;
        vA = exp(-f * f) * (0.3 + 0.7 * abs(sin(uTime * 0.5 * (0.5 + aSeed.y) + aSeed.y * 40.0))) * smoothstep(0.4, 3.0, d);
        vTint = aSeed.z;
        // 尘埃躲开鼠标，并在它周围亮起来
        vec4 clip = projectionMatrix * mv;
        vec2 dd = (clip.xy / max(clip.w, 0.001) - uPointer) * vec2(uAspect, 1.0);
        float near = exp(-dot(dd, dd) * 7.0) * uPK;
        clip.xy += normalize(dd + 0.0001) * near * 0.11 * clip.w;
        vA *= 1.0 + near * 2.4;
        gl_PointSize *= 1.0 + near * 0.8;
        gl_Position = clip;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uPaper; uniform vec3 uLamp; uniform vec3 uSignal; varying float vA; varying float vTint;
      void main(){
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)); a *= a;
        vec3 c = mix(uPaper, uLamp, step(0.7, vTint)); c = mix(c, uSignal, step(0.95, vTint));
        gl_FragColor = vec4(c * 0.8, a * vA);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  scene.add(dust)

  // ── 首屏的“太空”：三层远近不同的白色光点，在圆环后面慢慢漂。越远越小越密，近处是几颗柔和的大光斑；
  //    鼠标移动时三层错开的幅度不同，所以有纵深。往下滚进城时淡出。
  const spaceU = { uTime: timeU, uPx: { value: 1 }, uK: { value: 0 }, uBurst: { value: 0 } }
  const space = new THREE.Group()
  const mkStars = (count, r0, r1, s0, s1, soft, par, flow, fall) => {
    const pos = new Float32Array(count * 3), seed = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = rnd(r0, r1), q = Math.sqrt(1 - u * u)
      pos[i * 3] = Math.cos(a) * q * r; pos[i * 3 + 1] = u * r * 0.7; pos[i * 3 + 2] = Math.sin(a) * q * r
      seed[i * 3] = rnd(s0, s1); seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = Math.pow(Math.random(), 2.2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { ...spaceU, uSoft: { value: soft }, uFlow: { value: flow }, uFall: { value: fall }, uR: { value: r1 } }, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed; uniform float uTime, uPx, uBurst, uFlow, uFall, uR; varying float vA;
        void main(){
          vec3 p = position;
          p.z = mod(p.z + uTime * uFlow + uR, 2.0 * uR) - uR;                        // 星星朝镜头流过来：像在太空里往前飞
          p.y = mod(p.y - uTime * uFall + uR * 0.7, 1.4 * uR) - uR * 0.7;            // 雪往下落
          p.x += sin(uTime * (0.2 + aSeed.y * 0.3) + aSeed.y * 40.0) * (0.3 + uFall); // 轻轻左右摆
          float b = 1.0 - pow(1.0 - uBurst, 4.0);
          p *= mix(0.015, 1.0, b);                                                    // 开场：从一个点炸开
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSeed.x * uPx * 60.0 / max(-mv.z, 0.1), 1.0, 90.0 * uPx) * (1.0 + 2.5 * (1.0 - b));
          float tw = 0.65 + 0.35 * sin(uTime * (0.4 + aSeed.y * 1.6) + aSeed.y * 90.0);
          float edge = smoothstep(uR, uR * 0.8, abs(p.z));                           // 流到尽头时淡出，再从另一头淡入
          vA = (0.25 + 0.75 * aSeed.z) * tw * edge * (1.0 + 3.0 * (1.0 - b));
        }`,
      fragmentShader: /* glsl */ `
        uniform float uK, uSoft; varying float vA;
        void main(){
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = mix(smoothstep(1.0, 0.15, r), pow(max(1.0 - r, 0.0), 2.2) * 0.5, uSoft);
          gl_FragColor = vec4(vec3(0.95, 0.95, 1.0) * a * vA * uK * 1.7, 1.0);
        }`,
    }))
    m.frustumCulled = false; m.userData.par = par
    space.add(m)
  }
  mkStars(lite ? 900 : 2600, 110, 190, 2.5, 6.5, 0, 0.15, 2.5, 0)      // 远处的星：又小又密，慢慢流过
  mkStars(lite ? 200 : 520, 42, 95, 2.0, 4.5, 0, 0.5, 5.0, 0)          // 中间一层，流得快一些（点小一些，看上去是清楚的星）
  // （近处那几颗虚掉的大光斑去掉了：首页不要模糊的漂浮物）
  // （近处往下飘的“雪”也去掉了：离镜头近的点怎么画都是一团虚的）
  space.renderOrder = -20
  scene.add(space)

  // ── 城市：一条路线穿过亮灯的街区 ──────────────────────────────────────────
  const stops = [new THREE.Vector3(-10, GROUND, 10), new THREE.Vector3(4, GROUND, -8), new THREE.Vector3(17, GROUND, -27)]
  const routeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-26, GROUND, 26), stops[0], stops[1], stops[2], new THREE.Vector3(27, GROUND, -42),
  ])
  const routeSamples = routeCurve.getPoints(90)
  const distToRoute = (x, z) => {
    let m = 1e9
    for (const p of routeSamples) { const dx = p.x - x, dz = p.z - z; const d = dx * dx + dz * dz; if (d < m) m = d }
    return Math.sqrt(m)
  }

  const nearRoute = (x, z) => {
    let m = 1e9, bi = 0
    routeSamples.forEach((p, i) => { const dx = p.x - x, dz = p.z - z; const d = dx * dx + dz * dz; if (d < m) { m = d; bi = i } })
    return { d: Math.sqrt(m), i: bi }
  }
  const city = new THREE.Group()
  scene.add(city)

  // 天边一圈紫红色的城市光
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(320, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: { uK: { value: 0 } }, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uK; varying vec3 vP;
        void main(){
          float e = normalize(vP).y;
          vec3 c = vec3(0.022, 0.022, 0.032) * exp(-max(e, 0.0) * 5.5) + vec3(0.005, 0.007, 0.014) * exp(-max(e, 0.0) * 1.6);
          gl_FragColor = vec4(c * uK * step(-0.02, e), 1.0);
        }`,
    }),
  )
  sky.position.y = GROUND
  sky.renderOrder = -10
  scene.add(sky)

  const cityU = {
    uReveal: { value: 0 }, uCenter: { value: stops[0].clone() }, uLamp: { value: C_LAMP }, uCold: { value: C_SIGNAL },
    uModel: { value: 1 },   // 1 = “建筑模型”风格（浅色体块 + 红色路线），0 = 之前的夜景
    uGround: { value: GROUND }, uTime: timeU, uLight: { value: new THREE.Vector3(0, GROUND, 0) }, uLightK: { value: 0 },
    uPing: { value: new THREE.Vector3(0, 0, 99) }, uPx: { value: 1 }, ...fogU,
  }
  const CITY_GLSL = /* glsl */ `
    uniform float uReveal; uniform float uTime; uniform float uGround; uniform float uModel; uniform vec3 uCenter; uniform vec3 uLamp; uniform vec3 uCold;
    uniform vec3 uLight; uniform float uLightK; uniform vec3 uPing;
    ${FOG_GLSL} ${HASH_GLSL}
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    float reveal(vec2 xz){ return smoothstep(0.0, 12.0, uReveal * 125.0 - distance(xz, uCenter.xz)); }
    float torch(vec2 xz){ float d = distance(xz, uLight.xz); return uLightK * 0.7 * (exp(-d * d / 70.0) + 0.6 * exp(-d * d / 9.0)); }
    float pingRing(vec2 xz){ float d = distance(xz, uPing.xy); return smoothstep(0.7, 0.0, abs(d - uPing.z * 16.0)) * exp(-uPing.z * 1.4); }
    vec3 atmosphere(vec3 col, float dist, float y, float rev){
      vec3 haze = vec3(0.017, 0.019, 0.028) * rev * exp(-max(y, 0.0) * 0.045) * exp(-dist * 0.011);
      return mix(col, haze, fogAmt(dist));
    }`
  const CITY_VARY = /* glsl */ `varying vec3 vLocal; varying vec3 vWorld; varying vec3 vN; varying vec3 vNo; varying vec3 vScale; varying float vSeed; varying float vKind; varying float vDist;`
  const cityVert = /* glsl */ `
    attribute float aSeed; attribute vec3 aScale; attribute float aKind;
    ${CITY_VARY}
    void main(){
      vLocal = position; vSeed = aSeed; vScale = aScale; vKind = aKind; vNo = normal;
      vN = normalize(mat3(instanceMatrix) * normal);
      vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vec4 mv = viewMatrix * wp; vDist = length(mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`

  const step = lite ? 3.1 : 2.5
  const towerTops = [], pieces = [], flags = [], cars = [], ppl = []
  let carMesh = null, pplMesh = null, refl = null
  if (state.noCity) { city.visible = false; sky.visible = false }   // 首页：城市那一段换成了多伦路的影片（src/home/duolun.js），这里不建楼、不取城市数据
  else {
    const half = Math.floor(62 / step)
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3()
    const box = { m: [], seed: [], scale: [], kind: [] }
    const signSpots = [], signs = { m: [], color: [], kind: [], seed: [] }
    const NEON = [[1, 0.2, 0.14], [1, 0.82, 0.3], [1, 1, 1], [1, 0.96, 0.9], [0.3, 1, 0.55], [0.3, 0.62, 1], [1, 0.55, 0.2], [1, 0.72, 0.4], [0.95, 0.93, 0.85], [1, 0.3, 0.2]]   // 不用粉和紫
    const addSign = (x, y, z, dirX, dirZ, w, h, kind) => {
      q.setFromAxisAngle(v3.set(0, 1, 0), Math.atan2(dirX, dirZ))
      m4.compose(v3.set(x, y, z), q, s3.set(w, h, 1))
      const c = NEON[(Math.random() * NEON.length) | 0]
      signs.m.push(m4.clone()); signs.color.push(c[0], c[1], c[2]); signs.kind.push(kind); signs.seed.push(Math.random())
    }
    const roof = { m: [], seed: [], scale: [], kind: [] }
    const addBox = (x, y, z, w, h, d, seed, kind) => {
      m4.makeScale(w, h, d).setPosition(x, y, z)
      box.m.push(m4.clone()); box.seed.push(seed); box.scale.push(w, h, d); box.kind.push(kind)
    }
    const isStreet = (g) => ((g % 4) + 4) % 4 === 0
    for (let gx = -half; gx <= half; gx++) {
      for (let gz = -half; gz <= half; gz++) {
        if (isStreet(gx) || isStreet(gz)) continue
        const x = gx * step, z = gz * step
        const dr = distToRoute(x, z)
        if (dr < 4.1) continue
        if (Math.random() < 0.05) continue
        const seed = Math.random()
        const w = rnd(step * 0.8, step * 0.99), d = rnd(step * 0.8, step * 0.99)
        const near = 1 - smooth(4, 26, dr)
        const cluster = 0.5 + 0.5 * Math.sin(x * 0.1 + 1.7) * Math.cos(z * 0.085 - 0.6)
        const h = 2.2 + Math.pow(Math.random(), 1.6) * (9 + 20 * near + 10 * cluster)
        const kind = h > 7 ? 2 : 1
        if (h > 9 && Math.random() < 0.55) {
          const ph = rnd(0.9, 1.8)
          addBox(x, GROUND, z, w, ph, d, seed + 0.11, 1)                                        // 裙楼
          addBox(x + rnd(-0.15, 0.15), GROUND + ph, z + rnd(-0.15, 0.15), w * rnd(0.62, 0.82), h - ph, d * rnd(0.62, 0.82), seed, 2)
        } else addBox(x, GROUND, z, w, h, d, seed, kind)
        signSpots.push({ x, z, w, d, h, tall: h > 6, dr })
        if (dr < 7.5) {
          const nr = nearRoute(x, z), rp = routeSamples[nr.i], tan = routeCurve.getTangent(nr.i / 90)
          const tx = (rp.x - x) / nr.d, tz = (rp.z - z) / nr.d
          const reach = Math.min(nr.d - 2.05, Math.max(w, d) / 2 + 0.3)
          const count = 1 + ((Math.random() * 3) | 0)
          for (let k = 0; k < count; k++) {
            const sh = rnd(0.8, 1.9), al = rnd(-1, 1)
            addSign(x + tx * reach + tan.x * al, GROUND + rnd(0.75, Math.min(h - 1, 5.2)) + sh / 2, z + tz * reach + tan.z * al, tan.x, tan.z, sh * 0.27, sh, 3)
          }
        }
        let top = h, tw = w, td = d
        if (h > 10 && Math.random() < 0.6) {
          tw *= rnd(0.55, 0.8); td *= rnd(0.55, 0.8)
          const h2 = h * rnd(0.12, 0.3)
          addBox(x + rnd(-0.2, 0.2), GROUND + top, z + rnd(-0.2, 0.2), tw, h2, td, seed, 2); top += h2
        } else if (Math.random() < 0.5) {
          addBox(x + rnd(-0.4, 0.4), GROUND + top, z + rnd(-0.4, 0.4), w * rnd(0.25, 0.5), rnd(0.25, 0.7), d * rnd(0.25, 0.5), seed + 0.37, 1)
        }
        if (dr < 16) for (let k = 0; k < 3; k++) addBox(x + rnd(-0.3, 0.3) * tw, GROUND + top, z + rnd(-0.3, 0.3) * td, rnd(0.12, 0.3), rnd(0.08, 0.22), rnd(0.12, 0.3), seed + k * 0.13, 1)
        if (top > 16) {
          if (Math.random() < 0.5) addBox(x, GROUND + top, z, 0.05, rnd(1.2, 3), 0.05, seed, 3)
          towerTops.push(x, GROUND + top + 0.15, z)
        }
      }
    }

    // 路线两旁：沿街成排的里弄房子，两三层，坡屋顶，有的开着老虎窗
    {
      const total = routeCurve.getLength()
      for (const side of [1, -1]) {
        for (let row = 0; row < 0; row++) {
          const off = 2.05 + row * 2.2
          let a = rnd(0, 1)
          while (a < total - 1) {
            const w = rnd(1.5, 2.4), d = rnd(1.55, 1.95), h = rnd(0.74, 1.28)
            const u = Math.min(0.999, (a + w / 2) / total)
            const p = routeCurve.getPointAt(u), tan = routeCurve.getTangentAt(u)
            const x = p.x - tan.z * off * side, z = p.z + tan.x * off * side
            a += w + (Math.random() < 0.16 ? rnd(0.5, 0.9) : rnd(0.02, 0.1))   // 偶尔留一条弄堂口
            if (Math.random() < 0.04) continue
            const seed = Math.random(), th = Math.atan2(-tan.z, tan.x)
            q.setFromAxisAngle(v3.set(0, 1, 0), th)
            m4.compose(v3.set(x, GROUND, z), q, s3.set(w, h, d))
            box.m.push(m4.clone()); box.seed.push(seed); box.scale.push(w, h, d); box.kind.push(0)
            const rh = rnd(0.34, 0.56)
            q.setFromAxisAngle(v3.set(0, 1, 0), th + Math.PI / 2)
            m4.compose(v3.set(x, GROUND + h, z), q, s3.set(d + 0.12, rh, w + 0.06))
            roof.m.push(m4.clone()); roof.seed.push(seed); roof.scale.push(s3.x, s3.y, s3.z); roof.kind.push(0)
            // 店招：竖着的霓虹字，朝着街
            if (Math.random() < 0.62) {
              const fx = x + tan.z * (d / 2 + 0.04) * side, fz = z - tan.x * (d / 2 + 0.04) * side
              const sh = rnd(0.55, 0.95)
              addSign(fx + tan.x * rnd(-0.5, 0.5) * w, GROUND + 0.42 + sh / 2 + rnd(0, 0.25), fz + tan.z * rnd(-0.5, 0.5) * w, tan.z * side, -tan.x * side, sh * 0.27, sh, 3)
            }
          }
        }
      }
      // 三个站点：涂成纯色的“棋子楼”，楼顶插一面问号旗
      if (false) stops.forEach((sp, i) => {
        const tan = routeCurve.getTangent((i + 1) * 0.25), side = i % 2 ? -1 : 1
        const x = sp.x - tan.z * 3.0 * side, z = sp.z + tan.x * 3.0 * side
        q.setFromAxisAngle(v3.set(0, 1, 0), Math.atan2(-tan.z, tan.x))
        m4.compose(v3.set(x, GROUND, z), q, s3.set(2.2, 2.7 + i * 0.5, 2.1))
        box.m.push(m4.clone()); box.seed.push(0.1 + i * 0.3); box.scale.push(s3.x, s3.y, s3.z); box.kind.push(4)
        pieces.push({ x, y: GROUND + 2.7 + i * 0.5, z })
      })
    }
    // 楼身上的招牌和大屏
    for (const b of signSpots) {
      const n = b.dr < 10 ? 2 + ((Math.random() * 2) | 0) : (b.tall ? (Math.random() < 0.5 ? 1 : 0) : (Math.random() < 0.3 ? 1 : 0))
      for (let k = 0; k < n; k++) {
        const ax = Math.random() < 0.5, sg = Math.random() < 0.5 ? 1 : -1
        const dirX = ax ? sg : 0, dirZ = ax ? 0 : sg
        const big = b.dr < 10 ? Math.random() < 0.7 : Math.random() < 0.3
        const sw = big ? rnd(1.0, Math.min(2.2, (ax ? b.d : b.w) * 0.95)) : rnd(0.24, 0.36)
        const sh = big ? sw * rnd(0.55, 1.5) : rnd(0.9, 2.2)
        const y = GROUND + Math.min(b.h - sh / 2 - 0.1, rnd(0.9, big ? b.h * 0.85 : Math.min(b.h, 7)))
        const along = rnd(-0.3, 0.3) * (ax ? b.d : b.w)
        addSign(b.x + dirX * (b.w / 2 + 0.04) + (ax ? 0 : along), y, b.z + dirZ * (b.d / 2 + 0.04) + (ax ? along : 0), dirX, dirZ, sw, sh, big ? (Math.random() < 0.5 ? 1 : 2) : (Math.random() < 0.55 ? 3 : 0))
      }
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    boxGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(box.seed), 1))
    boxGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(new Float32Array(box.scale), 3))
    boxGeo.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(box.kind), 1))
    const boxMat = new THREE.ShaderMaterial({
      uniforms: cityU, vertexShader: cityVert,
      fragmentShader: /* glsl */ `
        ${CITY_VARY} ${CITY_GLSL}
        void main(){
          float s1 = hash(vec2(vSeed, 1.3)), s2 = hash(vec2(vSeed, 7.1)), s3 = hash(vec2(vSeed, 13.7)), s4 = hash(vec2(vSeed, 21.9));
          float y = vWorld.y - uGround;
          float rev = reveal(vWorld.xz);
          float L = torch(vWorld.xz);
          bool house = vKind < 0.5; bool tower = vKind > 1.5;
          vec3 col;
          if (vKind > 3.5) {
            // 站点的棋子楼：一整块纯色，像贴上去的色纸
            vec3 paint = vSeed < 0.25 ? vec3(1.0, 0.3, 0.16) : (vSeed < 0.55 ? vec3(1.0, 0.82, 0.12) : vec3(1.0, 0.36, 0.08));
            float shade = vNo.y > 0.5 ? 1.0 : (abs(vNo.x) > 0.5 ? 0.78 : 0.6);
            col = paint * shade * (0.5 + 0.3 * rev) + L * 0.1;
          } else if (vKind > 2.5) {
            col = vec3(0.01);                                   // 天线
          } else if (vNo.y > 0.5) {
            // 屋顶：设备与管线；有的楼沿着屋檐挂一圈灯
            vec2 ruv = vLocal.xz * vScale.xz;
            float edge = min(0.5 * vScale.x - abs(ruv.x), 0.5 * vScale.z - abs(ruv.y));
            float parapet = 1.0 - smoothstep(0.05, 0.1, edge);
            vec2 rc = floor(ruv * 2.6 + vSeed * 10.0);
            float rr = hash(rc + vSeed);
            float unit = step(0.72, rr) * step(0.2, edge);
            vec2 rf = fract(ruv * 2.6 + vSeed * 10.0);
            float seam = step(0.9, max(rf.x, rf.y));
            col = vec3(0.0075, 0.008, 0.012) + parapet * vec3(0.012, 0.013, 0.018) + unit * vec3(0.012, 0.013, 0.018) * (0.4 + rr) + seam * vec3(0.004);
            float per = abs(ruv.x) > abs(ruv.y) * vScale.x / vScale.z ? ruv.y : ruv.x;
            float band = 1.0 - smoothstep(0.025, 0.06, edge);
            vec3 trim = vec3(0.0);
            if (s3 < 0.12) trim = vec3(1.0, 0.56, 0.16) * step(0.45, fract(per * 4.0));           // 橙色灯泡
            else if (s3 < 0.17) trim = vec3(0.25, 0.62, 1.0);                                       // 蓝色灯带（少量）
            else if (s3 < 0.235) trim = vec3(0.2, 1.0, 0.5);                                          // 绿色霓虹
            else if (s3 < 0.31) trim = vec3(1.0, 0.95, 0.9) * 0.6 * step(0.3, fract(per * 1.5));      // 白色泛光
            else if (s3 < 0.345) trim = vec3(1.0, 0.16, 0.1);                                         // 红色霓虹
            col += trim * band * 1.3 * rev;
            col += L * (vec3(0.16, 0.16, 0.17) + unit * vec3(0.16) * (0.4 + rr) + parapet * vec3(0.2) + seam * vec3(0.1)) * vec3(1.0, 0.97, 0.9);
            {   // 模型风格：浅色的屋面，设备是深一号的小方块
              vec3 mr = vec3(0.86, 0.85, 0.82) * (1.0 - 0.3 * unit * (0.5 + rr) - 0.1 * seam) * (0.9 + 0.1 * parapet) * 0.56 * rev;
              mr += trim * band * 0.55 * rev + L * 0.1;
              col = mix(col, mr, uModel);
            }
          } else {
            float floorH = house ? 0.36 : mix(0.15, 0.21, s1);
            float bayW = house ? mix(0.38, 0.52, s2) : mix(0.105, 0.19, s2);
            // 五种楼：玻璃幕墙 / 住宅板楼 / 砖石老楼 / 办公楼 / 带灯带的暗色塔楼。以前所有楼都是同一种“黑盒子加小亮点”
            float sA = hash(vec2(vSeed, 33.3));
            int arch = house ? 5 : (sA < 0.26 ? 0 : (sA < 0.48 ? 1 : (sA < 0.66 ? 2 : (sA < 0.86 ? 3 : 4))));
            bool strip = arch == 0;
            float u = abs(vNo.x) > 0.5 ? vLocal.z * vScale.z : vLocal.x * vScale.x;
            vec2 wuv = vec2(u / bayW + s4 * 7.0, y / floorH);
            vec2 cell = floor(wuv), f = fract(wuv);
            float r = hash(cell + vSeed * 31.7);
            float r2 = hash(cell * 1.37 + vSeed * 11.3);
            float fl = hash(vec2(cell.y, vSeed * 57.0));
            float occ = house ? 0.5 : (arch == 1 ? mix(0.3, 0.55, s4) : (arch == 2 ? mix(0.1, 0.25, s4) : (arch == 4 ? 0.07 : mix(0.1, 0.42, s4))));
            float lit = max(step(1.0 - occ, r), step(0.945, fl) * step(0.22, r));
            lit = max(lit, step(1.0 - L * 0.55, r));            // 手电照到的地方，有人开灯
            if (arch == 0) lit = max(step(0.42, fl) * step(0.1, r), step(1.0 - L * 0.55, r));   // 幕墙：整层整层地亮
            vec2 fw = fwidth(wuv);
            float mx = strip ? 0.045 : (arch == 2 ? 0.3 : 0.2);
            float my0 = strip ? 0.3 : 0.26, my1 = strip ? 0.92 : 0.8;
            float wx = smoothstep(mx, mx + fw.x, f.x) * smoothstep(1.0 - mx, 1.0 - mx - fw.x, f.x);
            float wy = smoothstep(my0, my0 + fw.y, f.y) * smoothstep(my1, my1 - fw.y, f.y);
            float win = wx * wy;
            win *= 1.0 - step(0.7, fract(cell.x * 0.25 + 0.01)) * step(0.5, s1);   // 每隔几开间一根实墙壁柱
            float lod = smoothstep(0.4, 1.5, max(fw.x, fw.y));
            vec3 warm = vec3(1.0, 0.64, 0.34), neutral = vec3(1.0, 0.87, 0.68), cool = vec3(0.66, 0.82, 1.0);
            vec3 wc = mix(warm, neutral, smoothstep(0.3, 0.72, r2));
            wc = mix(wc, cool, smoothstep(0.55, 0.62, r2) * (house ? 0.0 : 1.0));
            if (arch == 0) wc = mix(neutral, cool, 0.5 + 0.35 * r2);
            if (arch == 1 || arch == 2) wc = mix(warm, neutral, r2 * 0.6);
            float inten = mix(0.22, 1.0, hash(cell * 2.3 + vSeed)) * (0.68 + 0.32 * f.y);
            inten *= 0.86 + 0.14 * sin(uTime * (0.3 + r * 1.4) + r * 50.0);
            float tv = step(0.985, r2) * (0.55 + 0.45 * sin(uTime * 9.0 + r * 90.0));
            vec3 glass = wc * inten * lit + vec3(0.5, 0.7, 1.0) * tv * lit * 0.3;
            glass *= mix(1.0 - 0.6 * smoothstep(0.04, 0.0, abs(f.x - 0.5)), 1.0, lod);                 // 窗棂
            glass *= mix(1.0, 0.3 + 0.7 * step(f.y, mix(0.5, 0.82, r2)), step(0.55, r) * (1.0 - lod));   // 拉下一半的窗帘
            float avg = occ * (strip ? 0.5 : 0.3);
            vec3 light = mix(glass * win, wc * avg * 0.62, lod) * rev;
            vec3 wall = arch == 0 ? vec3(0.013, 0.018, 0.023) : (arch == 1 ? vec3(0.040, 0.037, 0.033) : (arch == 2 ? vec3(0.044, 0.028, 0.019) : (arch == 3 ? vec3(0.029, 0.029, 0.030) : vec3(0.011, 0.012, 0.014))));
            wall *= 0.75 + 0.5 * s2;
            if (house) wall = mix(vec3(0.030, 0.020, 0.015), vec3(0.026, 0.025, 0.023), step(0.5, s1));
            wall *= 0.7 + 1.0 * exp(-y * 0.22) * rev;            // 街上的光往上漫，楼脚比楼顶亮
            wall *= 0.8 + 0.35 * vnoise(vec2(u * 2.6, y * 1.1) + vSeed * 19.0);
            wall *= 1.0 - 0.22 * smoothstep(0.45, 0.8, vnoise(vec2(u * 9.0, y * 0.35) + vSeed * 5.0));
            wall *= 1.0 - 0.3 * step(f.y, 0.045) * (1.0 - lod);
            wall = mix(wall, wall * 0.45 + vec3(0.007, 0.009, 0.016), win * (1.0 - lod * 0.7));  // 没开灯的玻璃，隐约看得见格子
            wall *= 0.82 + 0.18 * step(0.5, abs(vNo.x));         // 两个朝向明暗不同
            if (arch == 1) wall += vec3(0.030, 0.028, 0.025) * step(f.y, 0.12) * (1.0 - lod);                       // 住宅：每层一道阳台板
            if (arch == 2) wall += vec3(0.034, 0.026, 0.018) * step(0.8, fract(cell.x * 0.5 + 0.1)) * (1.0 - lod);  // 老楼：石壁柱
            if (arch == 4) {
              float uu = abs(vNo.x) > 0.5 ? vLocal.z : vLocal.x;
              float sc = abs(vNo.x) > 0.5 ? vScale.z : vScale.x;
              float cornerD = (0.5 - abs(uu)) * sc;
              vec3 led = s2 < 0.5 ? vec3(1.0, 0.74, 0.36) : vec3(0.95, 0.97, 1.0);
              light += led * (1.0 - smoothstep(0.012, 0.03, cornerD)) * 1.1 * rev;                                   // 楼角的灯带
              vec2 mb = floor(vec2(uu * sc * 11.0, y * 4.0));
              float media = step(0.74, vLocal.y) * step(vLocal.y, 0.86) * step(0.7, s1) * step(0.06, cornerD);
              float mk = hash(mb + floor(uTime * 0.6) * 1.7 + vSeed);
              light += mix(vec3(1.0, 0.33, 0.2), vec3(1.0, 0.86, 0.6), step(0.5, mk)) * media * (0.25 + 0.75 * step(0.35, mk)) * 0.3 * rev;   // 楼身上的大屏
            }
            wall += vec3(1.0, 0.74, 0.5) * 0.03 * exp(-y * 0.5) * rev;      // 街灯的暖光打在墙脚
            {
              float topBand = 1.0 - smoothstep(0.06, 0.14, (1.0 - vLocal.y) * vScale.y);
              vec3 trim = s3 < 0.12 ? vec3(1.0, 0.56, 0.16) * step(0.45, fract(u * 4.0)) : (s3 < 0.17 ? vec3(0.25, 0.62, 1.0) : (s3 < 0.235 ? vec3(0.2, 1.0, 0.5) : (s3 < 0.31 ? vec3(0.6, 0.57, 0.54) : (s3 < 0.345 ? vec3(1.0, 0.16, 0.1) : vec3(0.0)))));
              wall += trim * topBand * 1.2 * rev;
            }
            {
              float su = u * 0.8 + s2 * 9.0;
              float sr = hash(vec2(floor(su), vSeed * 7.0));
              vec3 shop = sr < 0.3 ? vec3(1.0, 0.93, 0.8) : (sr < 0.5 ? vec3(1.0, 0.72, 0.36) : (sr < 0.66 ? vec3(1.0, 0.25, 0.16) : (sr < 0.8 ? vec3(0.35, 1.0, 0.62) : (sr < 0.92 ? vec3(0.45, 0.75, 1.0) : vec3(1.0)))));
              float gap = step(0.07, fract(su)) * step(fract(su), 0.95);
              float glassBand = step(0.05, y) * step(y, 0.44);
              float mull = 0.75 + 0.25 * step(0.12, fract(su * 4.0));
              light += mix(shop, vec3(1.0, 0.96, 0.9), 0.55) * (0.45 + 0.8 * sr) * glassBand * gap * mull * step(0.2, sr) * rev;
              light += shop * 0.9 * step(0.47, y) * step(y, 0.6) * gap * step(0.45, sr) * rev;   // 门头招牌
            }
            wall += L * (vec3(0.15, 0.15, 0.16) * (0.7 + 0.6 * s2) + (1.0 - win) * 0.05 + step(0.9, f.y) * 0.06) * vec3(1.0, 0.97, 0.9);   // 探照灯照出墙面和窗框
            col = wall + light * 1.2;
            {   // 模型风格：像一座浅色的建筑模型——体块按朝向分明暗，窗是一格格凹进去的暗格，少数亮着灯
              float side = abs(vNo.x) > 0.5 ? (vNo.x > 0.0 ? 0.95 : 0.5) : (vNo.z > 0.0 ? 0.72 : 0.6);
              vec3 mat = arch == 2 ? vec3(0.76, 0.67, 0.58) : (arch == 0 ? vec3(0.62, 0.68, 0.72) : (arch == 4 ? vec3(0.42, 0.43, 0.45) : vec3(0.80, 0.79, 0.76)));
              if (house) mat = vec3(0.78, 0.71, 0.64);
              mat *= 0.82 + 0.18 * s2;
              vec3 mw = mat * side * (0.5 + 0.5 * smoothstep(0.0, 1.8, y));
              mw *= 1.0 - 0.45 * win * (1.0 - lod);
              mw *= 1.0 - 0.18 * step(f.y, 0.06) * (1.0 - lod);
              mw = mix(mw, vec3(1.0, 0.80, 0.42), lit * win * (1.0 - lod) * 0.5 * step(0.55, r));
              mw = mw * 0.56 * rev + light * 0.3 + L * 0.12;
              col = mix(col, mw, uModel);
            }
          }
          // 亮灯之前，只看得见蓝图一样的棱线
          vec3 a = abs(vLocal);
          float ex = (0.5 - a.x) * vScale.x, ez = (0.5 - a.z) * vScale.z;
          float ey = min(vLocal.y, 1.0 - vLocal.y) * vScale.y;
          float e = abs(vNo.y) > 0.5 ? min(ex, ez) : (abs(vNo.x) > 0.5 ? min(ez, ey) : min(ex, ey));
          float line = 1.0 - smoothstep(0.0, 0.05, e);
          col += line * (vKind > 3.5 ? vec3(1.0) * 0.6 : uCold * (0.075 * (1.0 - rev) + 0.01));
          col += pingRing(vWorld.xz) * uCold * 0.5;
          gl_FragColor = vec4(atmosphere(col, vDist, y, rev), 1.0);
        }`,
    })
    const boxes = new THREE.InstancedMesh(boxGeo, boxMat, box.m.length)
    box.m.forEach((m, i) => boxes.setMatrixAt(i, m))
    boxes.instanceMatrix.needsUpdate = true
    boxes.frustumCulled = false
    city.add(boxes)

    // 招牌：纯色灯箱、滚动条纹、跳动的色块，还有竖排的故事名
    const atlasCv = document.createElement('canvas')
    atlasCv.width = 1024; atlasCv.height = 512
    {
      const g = atlasCv.getContext('2d')
      g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512)
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.font = '500 96px "Chein Home","PingFang SC","Microsoft YaHei",sans-serif'
      const names = stories.map((st) => st.title.replace(/[，。·《》、 ]/g, '').slice(0, 4))
      for (let i = 0; i < 8; i++) [...(names[i % names.length] || '城瘾')].forEach((ch, k, arr) => g.fillText(ch, i * 128 + 64, 256 + (k - (arr.length - 1) / 2) * 118))
    }
    const atlas = new THREE.CanvasTexture(atlasCv)
    atlas.anisotropy = Math.min(4, maxAniso)
    const signGeo = new THREE.PlaneGeometry(1, 1)
    signGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(new Float32Array(signs.color), 3))
    signGeo.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(signs.kind), 1))
    signGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(signs.seed), 1))
    const signMesh = new THREE.InstancedMesh(signGeo, new THREE.ShaderMaterial({
      uniforms: { ...cityU, uAtlas: { value: atlas } }, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec3 aColor; attribute float aKind; attribute float aSeed;
        varying vec2 vUv; varying vec3 vColor; varying float vKind; varying float vSeed; varying vec3 vWorld; varying float vDist;
        void main(){
          vUv = uv; vColor = aColor; vKind = aKind; vSeed = aSeed;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorld = wp.xyz; vec4 mv = viewMatrix * wp; vDist = length(mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        varying vec2 vUv; varying vec3 vColor; varying float vKind; varying float vSeed; varying vec3 vWorld; varying float vDist;
        ${CITY_GLSL}
        void main(){
          float rev = reveal(vWorld.xz);
          vec3 c = vColor; float m = 1.0;
          if (vKind < 0.5) m = 0.8 + 0.2 * step(0.1, vUv.x) * step(vUv.x, 0.9) * step(0.05, vUv.y) * step(vUv.y, 0.95);
          else if (vKind < 1.5) { m = 0.3 + 0.7 * step(0.5, fract(vUv.y * 5.0 - uTime * 0.5 * fract(vSeed * 7.0))); c = mix(c, mix(vec3(1.0, 0.86, 0.6), vec3(1.0, 0.3, 0.18), step(0.5, fract(vUv.y * 2.5))), step(0.7, fract(vSeed * 3.0))); }
          else if (vKind < 2.5) { vec2 g = floor(vUv * vec2(4.0, 3.0)); m = 0.2 + 0.8 * step(0.4, hash(g + floor(vSeed * 50.0) + floor(uTime * 0.8))); }
          else { float ux = gl_FrontFacing ? vUv.x : 1.0 - vUv.x; float t = texture2D(uAtlas, vec2((floor(vSeed * 8.0) + ux) / 8.0, vUv.y)).r; c = mix(vColor * 0.1, mix(vColor, vec3(1.0), 0.35), t); }
          float broken = 1.0 - 0.7 * step(0.94, fract(vSeed * 91.0)) * step(0.5, fract(uTime * 2.6 + vSeed * 10.0));
          vec3 col = c * m * broken * 1.45 * rev + c * 0.015;
          gl_FragColor = vec4(atmosphere(col, vDist, vWorld.y - uGround, rev), 1.0);
        }`,
    }), signs.m.length)
    signs.m.forEach((m, i) => signMesh.setMatrixAt(i, m))
    signMesh.instanceMatrix.needsUpdate = true
    signMesh.frustumCulled = false
    city.add(signMesh)

    // 站点上的问号旗
    const flagCv = document.createElement('canvas')
    flagCv.width = 256; flagCv.height = 256
    {
      const g = flagCv.getContext('2d')
      g.fillStyle = '#ffffff'; g.fillRect(118, 20, 8, 226)
      g.fillStyle = '#ff7a2f'; g.beginPath(); g.moveTo(126, 22); g.lineTo(244, 22); g.lineTo(214, 76); g.lineTo(244, 130); g.lineTo(126, 130); g.closePath(); g.fill()
      g.fillStyle = '#ffffff'; g.font = '700 96px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 178, 80)
    }
    const flagTex = new THREE.CanvasTexture(flagCv)
    flagTex.colorSpace = THREE.SRGBColorSpace
    pieces.forEach((pc) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flagTex, transparent: true, depthWrite: false, fog: false }))
      sp.center.set(0.48, 0.02)
      sp.position.set(pc.x, pc.y, pc.z)
      sp.scale.set(2.4, 2.4, 1)
      flags.push(sp)
      city.add(sp)
    })

    // 坡屋顶
    const P = [0.5, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0.5, 0, -0.5, 0, 1, 0.5, 0.5, 0, 0.5,
      -0.5, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5, -0.5, 0, 0.5, 0, 1, -0.5, -0.5, 0, -0.5,
      -0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5, 0, 1, -0.5]
    const Nn = [].concat(...Array(6).fill([0.894, 0.447, 0]), ...Array(6).fill([-0.894, 0.447, 0]), ...Array(3).fill([0, 0, 1]), ...Array(3).fill([0, 0, -1]))
    const roofGeo = new THREE.BufferGeometry()
    roofGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3))
    roofGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Nn), 3))
    roofGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(roof.seed), 1))
    roofGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(new Float32Array(roof.scale), 3))
    roofGeo.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(roof.kind), 1))
    const roofs = new THREE.InstancedMesh(roofGeo, new THREE.ShaderMaterial({
      uniforms: cityU, vertexShader: cityVert, side: THREE.DoubleSide,
      fragmentShader: /* glsl */ `
        ${CITY_VARY} ${CITY_GLSL}
        void main(){
          float y = vWorld.y - uGround;
          float rev = reveal(vWorld.xz);
          vec3 col;
          if (abs(vNo.z) > 0.5) {
            col = vec3(0.017, 0.0135, 0.0115);                 // 山墙
            float attic = step(abs(vLocal.x), 0.09) * step(0.2, vLocal.y) * step(vLocal.y, 0.5);
            col = mix(col, vec3(1.0, 0.64, 0.34) * 0.8 * step(0.62, hash(vec2(vSeed, 4.0))) * rev + vec3(0.004), attic);
          } else {
            vec3 tile = mix(vec3(0.021, 0.0115, 0.0085), vec3(0.0125, 0.012, 0.0125), step(0.55, hash(vec2(vSeed, 3.0))));
            float rows = fract(vLocal.y * 9.0);
            col = tile * (0.68 + 0.32 * smoothstep(0.0, 0.3, rows));
            col *= 0.7 + 0.6 * max(vN.x * 0.55 + 0.35, 0.0);    // 天光只照到一面坡
            // 老虎窗
            float side = sign(hash(vec2(vSeed, 6.0)) - 0.5);
            float dz = (vLocal.z - (hash(vec2(vSeed, 5.0)) - 0.5) * 0.4) * vScale.z;
            float dormer = step(0.45, hash(vec2(vSeed, 9.0))) * step(abs(dz), 0.17) * step(0.26, vLocal.y) * step(vLocal.y, 0.62) * step(0.0, vNo.x * side);
            vec3 dl = vec3(1.0, 0.66, 0.36) * step(0.4, hash(vec2(vSeed, 12.0))) * rev;
            col = mix(col, vec3(0.006) + dl * 0.95, dormer);
            col += vec3(0.008) * smoothstep(0.92, 1.0, vLocal.y);
          }
          col += torch(vWorld.xz) * vec3(0.05, 0.062, 0.085);
          col += pingRing(vWorld.xz) * uCold * 0.5;
          gl_FragColor = vec4(atmosphere(col, vDist, y, rev), 1.0);
        }`,
    }), roof.m.length)
    roof.m.forEach((m, i) => roofs.setMatrixAt(i, m))
    roofs.instanceMatrix.needsUpdate = true
    roofs.frustumCulled = false
    city.add(roofs)

    // 地面：街格、路口的灯、来往的车
    const groundVert = /* glsl */ `
      varying vec3 vWorld; varying float vDist; varying vec2 vUv;
      void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; vec4 mv = viewMatrix * wp; vDist = length(mv.xyz); gl_Position = projectionMatrix * mv; }`
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 340).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: cityU, vertexShader: groundVert,
        fragmentShader: /* glsl */ `
          varying vec3 vWorld; varying float vDist; varying vec2 vUv;
          ${CITY_GLSL}
          void main(){
            float rev = reveal(vWorld.xz);
            float P = ${(step * 4).toFixed(2)};
            vec2 Q = vWorld.xz / P;
            vec2 sgn = fract(Q + 0.5) - 0.5;                    // 到最近一条街中线的距离（带符号，单位：一个街区）
            vec2 f = abs(sgn);
            float hw = 0.125;                                   // 街宽的一半
            float inX = 1.0 - smoothstep(hw - 0.004, hw + 0.004, f.y);   // 沿 x 方向的街
            float inZ = 1.0 - smoothstep(hw - 0.004, hw + 0.004, f.x);   // 沿 z 方向的街
            float street = max(inX, inZ);
            // 离斜穿街区的大街越近，粉光越重
            vec2 A = vec2(-26.0, 26.0), B = vec2(27.0, -42.0);
            vec2 ab = B - A; float tt = clamp(dot(vWorld.xz - A, ab) / dot(ab, ab), 0.0, 1.0);
            float da = distance(vWorld.xz, A + ab * tt);
            float pink = exp(-da * 0.085);
            // 街区里的地面：水泥铺装，有分格缝；靠近大街的人行道被街灯一盏一盏照亮（以前这里是全黑，路像悬在半空）
            float tile = vnoise(vWorld.xz * 6.0);
            vec2 tg = abs(fract(vWorld.xz * 1.6) - 0.5);
            float joint = smoothstep(0.46, 0.5, max(tg.x, tg.y));
            vec3 pave = vec3(0.034, 0.033, 0.036) * (0.72 + 0.55 * tile) * (1.0 - 0.4 * joint);
            float along = tt * length(ab);
            float pf = fract(along / 3.2) - 0.5;
            float pool = exp(-pf * pf * 22.0) * smoothstep(6.0, 1.6, da);
            pave *= (0.5 + 2.0 * pink) * rev;
            pave += vec3(0.11, 0.082, 0.05) * pool * rev * 0.6;
            vec3 col = pave + vec3(0.004, 0.0042, 0.007);
            vec3 asphalt = vec3(0.028, 0.028, 0.031) * (0.6 + pink) + vec3(0.03, 0.028, 0.03) * pink * rev + vec3(0.022, 0.013, 0.007) * rev;
            col = mix(col, asphalt, street);
            // 中线、人行横道
            float midX = inX * (1.0 - inZ) * smoothstep(0.005, 0.0, f.y) * step(0.5, fract(Q.x * P * 0.7));
            float midZ = inZ * (1.0 - inX) * smoothstep(0.005, 0.0, f.x) * step(0.5, fract(Q.y * P * 0.7));
            col += (midX + midZ) * vec3(0.03);
            float zebX = inX * smoothstep(0.012, 0.0, abs(f.x - 0.155)) * 0.0;
            float cwX = inX * (1.0 - inZ) * step(abs(f.x - 0.158), 0.022) * step(0.5, fract(sgn.y * P * 3.0));
            float cwZ = inZ * (1.0 - inX) * step(abs(f.y - 0.158), 0.022) * step(0.5, fract(sgn.x * P * 3.0));
            col += (cwX + cwZ + zebX) * vec3(0.085, 0.08, 0.09) * (0.5 + pink) * rev;
            // 街沿一排暖色的灯
            float rowR = hash(vec2(floor(Q.y + 0.5), 5.0)), colR = hash(vec2(floor(Q.x + 0.5), 9.0));
            float kerbX = inX * (1.0 - inZ) * smoothstep(0.012, 0.0, abs(f.y - 0.108)) * step(0.35, fract(Q.x * P * 1.4 + rowR * 3.0)) * step(0.3, rowR);
            float kerbZ = inZ * (1.0 - inX) * smoothstep(0.012, 0.0, abs(f.x - 0.108)) * step(0.35, fract(Q.y * P * 1.4 + colR * 3.0)) * step(0.3, colR);
            col += kerbX * mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.12, 0.08), step(0.0, sgn.y)) * 0.55 * rev;
            col += kerbZ * mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.12, 0.08), step(0.0, sgn.x)) * 0.55 * rev;
            // 车：一边白灯，一边红灯
            float laneX = inX * smoothstep(0.022, 0.0, abs(f.y - 0.05)), laneZ = inZ * smoothstep(0.022, 0.0, abs(f.x - 0.05));
            float px = Q.x * P * 0.22 + sign(sgn.y) * uTime * (0.1 + rowR * 0.1) + rowR * 20.0;
            float pz = Q.y * P * 0.22 + sign(sgn.x) * uTime * (0.1 + colR * 0.1) + colR * 20.0;
            float carX = smoothstep(0.07, 0.0, abs(fract(px) - 0.5)) * step(0.55, hash(vec2(floor(px), floor(Q.y + 0.5)))) * laneX;
            float carZ = smoothstep(0.07, 0.0, abs(fract(pz) - 0.5)) * step(0.55, hash(vec2(floor(pz), floor(Q.x + 0.5)))) * laneZ;
            vec3 head = vec3(1.0, 0.95, 0.88), tail = vec3(1.0, 0.1, 0.06);
            col += (carX * mix(head, tail, step(0.0, sgn.y)) + carZ * mix(tail, head, step(0.0, sgn.x))) * 0.8 * rev;
            col *= mix(1.0, 0.72 + 0.55 * (vnoise(vWorld.xz * 16.0) * 0.55 + vnoise(vWorld.xz * 52.0) * 0.45), street);
            col += torch(vWorld.xz) * (vec3(0.07) + street * vec3(0.08)) * vec3(1.0, 0.97, 0.9);
            col += pingRing(vWorld.xz) * uCold * 0.6;
            // 距离要按像素算：这块地只有四个顶点，按顶点插值的距离处处都是“很远”，整片地面会被雾吃成全黑
            gl_FragColor = vec4(atmosphere(col, distance(vWorld, cameraPosition), 0.0, rev), 1.0);
          }`,
      }),
    )
    ground.position.y = GROUND - 0.02
    city.add(ground)

    // 主路：一条真的路——人行道、中线、两排街灯在湿路面上的光
    const total = routeCurve.getLength()
    const RN = 260, hw = 1.75
    const rp = [], ru = [], ri = []
    for (let i = 0; i <= RN; i++) {
      const u = i / RN
      const p = routeCurve.getPointAt(u), tan = routeCurve.getTangentAt(u)
      const nx = -tan.z, nz = tan.x
      rp.push(p.x + nx * hw, GROUND + 0.02, p.z + nz * hw, p.x - nx * hw, GROUND + 0.02, p.z - nz * hw)
      ru.push(u * total, -1, u * total, 1)
      if (i < RN) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    }
    const roadGeo = new THREE.BufferGeometry()
    roadGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rp), 3))
    roadGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ru), 2))
    roadGeo.setIndex(ri)
    const road = new THREE.Mesh(roadGeo, new THREE.ShaderMaterial({
      uniforms: cityU, vertexShader: groundVert, side: THREE.DoubleSide,
      fragmentShader: /* glsl */ `
        varying vec3 vWorld; varying float vDist; varying vec2 vUv;
        ${CITY_GLSL}
        void main(){
          float rev = reveal(vWorld.xz);
          float along = vUv.x, across = vUv.y;
          // 大街：整条被广告屏染成粉紫色，中间有红色的步行广场、斑马线和车流
          vec3 col = vec3(0.012, 0.012, 0.013);
          float mid = 1.0 - abs(across);
          col += (vec3(0.021, 0.021, 0.021) + vec3(0.031, 0.031, 0.031) * mid) * rev;         // 中性的沥青灰
          col += vec3(0.14, 0.05, 0.02) * exp(-pow((fract(along / 10.0) - 0.5) * 3.4, 2.0)) * step(0.58, hash(vec2(floor(along / 10.0), 3.0))) * rev;   // 只有广场那一段被广告屏染红
          col = mix(col, vec3(0.03, 0.03, 0.032) + vec3(0.03, 0.026, 0.022) * rev, smoothstep(0.84, 0.88, abs(across)));   // 人行道
          float seg = along / 10.0;
          float plaza = step(0.58, hash(vec2(floor(seg), 3.0))) * step(abs(fract(seg) - 0.5), 0.3) * step(abs(across - 0.12), 0.26);
          col = mix(col, vec3(0.2, 0.045, 0.022) * (0.5 + 0.5 * rev), plaza * 0.85);
          float cw = step(abs(fract(seg) - 0.06), 0.035) * step(abs(across), 0.82) * step(0.5, fract(across * 7.0));
          col += cw * vec3(0.22, 0.22, 0.22) * rev;
          col += step(abs(abs(across) - 0.42), 0.012) * step(0.5, fract(along / 0.9)) * vec3(0.13) * (1.0 - plaza);
          float lane = floor((across + 0.84) / 0.42);
          float lr = hash(vec2(lane, 2.0));
          float dirn = across > 0.0 ? 1.0 : -1.0;
          float cp = along * 0.4 + dirn * uTime * (0.25 + lr * 0.2) + lr * 30.0;
          float car = smoothstep(0.1, 0.0, abs(fract(cp) - 0.5)) * step(0.5, hash(vec2(floor(cp), lane))) * smoothstep(0.1, 0.0, abs(fract((across + 0.84) / 0.42) - 0.5) - 0.12) * step(abs(across), 0.82) * (1.0 - plaza);
          col += car * 0.0;
          float an = vnoise(vWorld.xz * 16.0) * 0.55 + vnoise(vWorld.xz * 52.0) * 0.45;
          float patchy = smoothstep(0.5, 0.62, vnoise(vWorld.xz * 1.1 + 7.0));
          col *= (0.72 + 0.55 * an) * (1.0 - 0.2 * patchy);                       // 沥青颗粒和修补色块
          float mh = 1.0 - smoothstep(0.05, 0.06, length(vec2((fract(along / 5.3) - 0.5) * 5.3, across * 1.75 - 0.42)));
          col = mix(col, col * 0.4 + vec3(0.004), mh);                            // 井盖
          col += torch(vWorld.xz) * vec3(0.16, 0.155, 0.15);
          col += pingRing(vWorld.xz) * uCold * 0.6;
          gl_FragColor = vec4(atmosphere(col, vDist, 0.0, rev), 1.0);
        }`,
    }))
    road.frustumCulled = false
    city.add(road)

    const carGeo = new THREE.BoxGeometry(0.11, 0.085, 0.27).translate(0, 0.045, 0)
    carMesh = new THREE.InstancedMesh(carGeo, new THREE.ShaderMaterial({
      uniforms: cityU,
      vertexShader: /* glsl */ `
        varying vec3 vLocal; varying vec3 vWorld; varying float vDist;
        void main(){ vLocal = position; vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vWorld = wp.xyz; vec4 mv = viewMatrix * wp; vDist = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vLocal; varying vec3 vWorld; varying float vDist;
        ${CITY_GLSL}
        void main(){
          float rev = reveal(vWorld.xz);
          vec3 col = vec3(0.014, 0.014, 0.018) + vec3(0.04, 0.04, 0.05) * step(0.08, vLocal.y) * rev;
          col = mix(col, vec3(0.004, 0.005, 0.009), step(0.05, vLocal.y) * step(vLocal.y, 0.078) * step(abs(vLocal.z), 0.09));
          float low = step(vLocal.y, 0.06);
          col += step(0.128, vLocal.z) * low * vec3(1.0, 0.95, 0.85) * 1.7 * rev;
          col += step(vLocal.z, -0.128) * low * vec3(1.0, 0.07, 0.05) * 1.5 * rev;
          gl_FragColor = vec4(atmosphere(col, vDist, 0.0, rev), 1.0);
        }`,
    }), lite ? 40 : 84)
    for (let i = 0; i < carMesh.count; i++) {
      const dir = i % 2 ? 1 : -1
      cars.push({ u: Math.random(), dir, lane: dir * [0.32, 0.74, 1.16][i % 3], v: rnd(0.012, 0.024) })
    }
    carMesh.frustumCulled = false
    city.add(carMesh)

    // 人行道上的行人（远看只是一个个剪影）和路灯杆
    pplMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.105, 0.03).translate(0, 0.0525, 0), new THREE.MeshBasicMaterial({ color: 0x0d0a13 }), lite ? 60 : 170)
    for (let i = 0; i < pplMesh.count; i++) ppl.push({ u: Math.random(), off: (i % 2 ? 1 : -1) * rnd(1.46, 1.72), v: rnd(0.0012, 0.0036) * (Math.random() < 0.5 ? 1 : -1) })
    pplMesh.frustumCulled = false
    city.add(pplMesh)

    // 湿路面：把整座城倒映在地上，越贴近地面看越明显（Safari 上疑似引起闪烁，先关掉）
    if (false) {
      refl = new Reflector(new THREE.PlaneGeometry(340, 340), {
        textureWidth: 768, textureHeight: 432, clipBias: 0.02,
        shader: {
          name: 'WetStreet',
          uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uK: { value: 0 } },
          vertexShader: /* glsl */ `
            uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
            void main(){ vUv = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: /* glsl */ `
            uniform sampler2D tDiffuse; uniform float uK; varying vec4 vUv; varying vec3 vW;
            void main(){
              vec2 uv = vUv.xy / vUv.w;
              vec3 c = texture2D(tDiffuse, uv).rgb * 0.28;
              c += (texture2D(tDiffuse, uv + vec2(0.0, 0.006)).rgb + texture2D(tDiffuse, uv - vec2(0.0, 0.006)).rgb) * 0.2;
              c += (texture2D(tDiffuse, uv + vec2(0.0, 0.016)).rgb + texture2D(tDiffuse, uv - vec2(0.0, 0.016)).rgb) * 0.11;
              c += (texture2D(tDiffuse, uv + vec2(0.004, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(0.004, 0.0)).rgb) * 0.05;
              vec3 v = normalize(cameraPosition - vW);
              float fres = pow(1.0 - max(v.y, 0.0), 2.6);
              gl_FragColor = vec4(c * (0.1 + 1.25 * fres) * uK, 1.0);
            }`,
        },
      })
      refl.rotation.x = -Math.PI / 2
      refl.position.y = GROUND + 0.035
      refl.material.blending = THREE.AdditiveBlending
      refl.material.transparent = true
      refl.material.depthWrite = false
      refl.visible = false
      city.add(refl)
    }

    // 街灯与楼顶的航空灯：一组会发光的点
    const lampPos = []
    for (let a = 1.2; a < total; a += 2.4) {
      const u = a / total, p = routeCurve.getPointAt(u), tan = routeCurve.getTangentAt(u)
      const side = Math.round(a / 1.2) % 2 === 0 ? 1 : -1
      lampPos.push(p.x - tan.z * 1.5 * side, GROUND + 0.6, p.z + tan.x * 1.5 * side)
    }
    const glowVert = /* glsl */ `
      uniform float uPx; uniform float uSize; varying float vA;
      ${CITY_GLSL}
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float d = -mv.z;
        gl_PointSize = clamp(uSize * uPx / max(d, 0.1), 1.5, 44.0 * uPx);
        vA = reveal(position.xz) * (1.0 - fogAmt(d) * 0.75);
        gl_Position = projectionMatrix * mv;
      }`
    const glowFrag = /* glsl */ `
      uniform vec3 uTint; uniform float uBlink; uniform float uTime; varying float vA;
      void main(){
        float r = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, r); a = a * a * a + smoothstep(0.12, 0.0, r);
        float blink = mix(1.0, step(0.55, fract(uTime * 0.6)), uBlink);
        gl_FragColor = vec4(uTint * a * vA * blink, 1.0);
      }`
    const glowPoints = (arr, tint, size, blink) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3))
      const pts = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { ...cityU, uTint: { value: tint }, uSize: { value: size }, uBlink: { value: blink } },
        vertexShader: glowVert, fragmentShader: glowFrag, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
      }))
      pts.frustumCulled = false
      city.add(pts)
    }
    glowPoints(lampPos, new THREE.Color(1.0, 0.85, 0.66).multiplyScalar(1.4), 130, 0)
    {
      const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.6, 0.014).translate(0, 0.3, 0), new THREE.MeshBasicMaterial({ color: 0x14121a }), lampPos.length / 3)
      for (let i = 0; i < lampPos.length / 3; i++) { m4.makeTranslation(lampPos[i * 3], GROUND, lampPos[i * 3 + 2]); posts.setMatrixAt(i, m4) }
      posts.frustumCulled = false
      city.add(posts)
    }
    glowPoints(towerTops, new THREE.Color(1.0, 0.08, 0.05).multiplyScalar(1.6), 120, 1)
  }

  // 路线：一条流动的光
  const routeU = { uDraw: { value: 0 }, uTime: timeU, uColor: { value: C_LAMP }, ...fogU }
  const route = new THREE.Mesh(
    (() => {
      const N = 300, hw = 0.11, pos = [], uv = [], idx = []
      for (let i = 0; i <= N; i++) {
        const u = i / N, p = routeCurve.getPoint(u), tan = routeCurve.getTangent(u)
        pos.push(p.x - tan.z * hw, p.y, p.z + tan.x * hw, p.x + tan.z * hw, p.y, p.z - tan.x * hw)
        uv.push(u, -1, u, 1)
        if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3))
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2))
      g.setIndex(idx)
      return g
    })(),
    new THREE.ShaderMaterial({
      uniforms: routeU,
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying float vDist;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `
        uniform float uDraw; uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying float vDist;
        ${FOG_GLSL}
        void main(){
          if (vUv.x > uDraw) discard;
          float head = smoothstep(uDraw - 0.035, uDraw, vUv.x);
          float chev = step(0.5, fract(vUv.x * 110.0 - uTime * 0.9 + abs(vUv.y) * 0.5));
          float edge = smoothstep(0.75, 0.95, abs(vUv.y));
          vec3 col = uColor * (0.55 + head * 2.4 + 0.0 * chev * edge) * (1.0 - fogAmt(vDist));
          gl_FragColor = vec4(col, 1.0);
        }`,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    }),
  )
  route.position.y = 0.12
  route.frustumCulled = false
  city.add(route)

  // 沿路线飞的光点
  const FLIES = 46
  const flyGeo = new THREE.BufferGeometry()
  const flyPos = new Float32Array(FLIES * 3)
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3))
  const flySeeds = Array.from({ length: FLIES }, () => ({ u: Math.random(), v: rnd(0.012, 0.035), ox: rnd(-0.5, 0.5), oy: rnd(0.2, 1.3), oz: rnd(-0.5, 0.5) }))
  const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({
    color: C_SIGNAL, size: 0.2, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
  }))
  flies.frustumCulled = false
  city.add(flies)
  flies.userData.keep = true

  // 站点：光柱 + 地面涟漪
  const beamVert = /* glsl */ `varying vec2 vUv; varying float vDist; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = length(mv.xyz); gl_Position = projectionMatrix * mv; }`
  const beamFrag = /* glsl */ `
    uniform float uOn; uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying float vDist;
    ${FOG_GLSL}
    void main(){
      float a = pow(1.0 - vUv.y, 2.4) * uOn * (0.72 + 0.28 * sin(uTime * 2.2 + vUv.y * 22.0));
      a *= (1.0 - fogAmt(vDist) * 0.8) * (0.35 + 0.65 * smoothstep(3.0, 16.0, vDist));
      gl_FragColor = vec4(uColor * a * 0.6, 1.0);
    }`
  const beamGeo = new THREE.CylinderGeometry(0.025, 0.06, 30, 10, 1, true).translate(0, 15, 0)
  const ringGeo = new THREE.RingGeometry(0.92, 1.0, 56).rotateX(-Math.PI / 2)
  const makeBeam = (pos, color, h = 1) => {
    const u = { uOn: { value: 0 }, uTime: timeU, uColor: { value: color }, ...fogU }
    const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: beamVert, fragmentShader: beamFrag, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide }))
    beam.position.copy(pos); beam.scale.set(0.45, h, 0.45)   // 光柱收细：不要一根粗柱子挡在街中间
    city.add(beam)
    return u
  }
  const beacons = stops.map((pos, i) => {
    const color = i === 2 ? C_LAMP : C_SIGNAL
    const u = makeBeam(pos, color)
    const ripple = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    ripple.position.copy(pos).setY(GROUND + 0.1)
    city.add(ripple)
    return { u, ripple, at: (i + 1) * 0.25, on: 0 }
  })
  // 远处还有别的故事在亮着
  const minor = []
  for (let i = 0; i < (lite ? 9 : 18); i++) {
    const p = new THREE.Vector3(rnd(-52, 52), GROUND, rnd(-56, 44))
    if (distToRoute(p.x, p.z) < 9) continue
    minor.push({ u: makeBeam(p, C_LAMP, rnd(0.3, 0.6)), k: rnd(0.25, 0.5) })
  }

  // ── 鼠标划过留下的水纹：一张很小的速度场，后期用它去折射画面 ──────────────────────
  const flowOpts = { type: THREE.HalfFloatType, depthBuffer: false }
  let flowA = new THREE.WebGLRenderTarget(192, 108, flowOpts), flowB = new THREE.WebGLRenderTarget(192, 108, flowOpts)
  const flowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const flowMat = new THREE.ShaderMaterial({
    uniforms: { tPrev: { value: null }, uPointer: { value: new THREE.Vector2(0.5, 0.5) }, uVel: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uTexel: { value: new THREE.Vector2(1 / 192, 1 / 108) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tPrev; uniform vec2 uPointer; uniform vec2 uVel; uniform float uAspect; uniform vec2 uTexel; varying vec2 vUv;
      void main(){
        vec2 v = texture2D(tPrev, vUv).xy * 0.4
          + (texture2D(tPrev, vUv + vec2(uTexel.x, 0.0)).xy + texture2D(tPrev, vUv - vec2(uTexel.x, 0.0)).xy
          + texture2D(tPrev, vUv + vec2(0.0, uTexel.y)).xy + texture2D(tPrev, vUv - vec2(0.0, uTexel.y)).xy) * 0.15;
        v *= 0.955;
        vec2 d = (vUv - uPointer) * vec2(uAspect, 1.0);
        v += uVel * exp(-dot(d, d) * 110.0);
        gl_FragColor = vec4(clamp(v, -1.0, 1.0), 0.0, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  })
  const flowScene = new THREE.Scene()
  flowScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flowMat))

  // ── 后期：辉光、胶片颗粒、暗角、色散，以及调频时的干扰 ──────────────────────
  // ── 城市影片（可选）：有预渲染帧时，用它代替实时生成的城市。画在场景最底层，
  //    所以水波、光斑、颗粒和调色照常叠在上面。见 film.js
  let film = null, filmIndex = -1, filmHide = [], cityShown = true
  const filmTex = new THREE.Texture()
  filmTex.colorSpace = THREE.SRGBColorSpace
  filmTex.minFilter = THREE.LinearFilter; filmTex.magFilter = THREE.LinearFilter; filmTex.generateMipmaps = false
  const filmMat = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: filmTex }, uK: { value: 0 }, uFit: { value: new THREE.Vector2(1, 1) }, uPtr: { value: new THREE.Vector2(0, 0) }, uSpot: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
    fragmentShader: `uniform sampler2D tMap; uniform float uK, uSpot, uAspect; uniform vec2 uFit, uPtr; varying vec2 vUv;
      void main(){
        vec2 uv = (vUv - 0.5) * uFit + 0.5;
        vec3 c = texture2D(tMap, uv).rgb;
        vec2 d = (vUv * 2.0 - 1.0 - uPtr) * vec2(uAspect, 1.0);
        c *= 0.82 + uSpot * 0.75 * exp(-dot(d, d) / 0.16);
        gl_FragColor = vec4(c, uK);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthTest: false, depthWrite: false,
  })
  const filmQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), filmMat)
  filmQuad.frustumCulled = false; filmQuad.renderOrder = -1000; filmQuad.visible = false
  scene.add(filmQuad)

  // ── 真实的城市模型（外滩—南京东路—陆家嘴，OpenStreetMap 的真实楼宇轮廓与高度）──
  //    加载好以后替换掉上面那座生成的城市；镜头原来沿“大街”飞，现在沿真实的南京东路飞向外滩。
  let real = null, tapAt = -1, tapX = 0, tapZ = 0, camLift = 0
  let wantStyle = 0, pendingStyle = -1, styleFade = 1
  const geo = [], geoV = new THREE.Vector3()
  const geoBox = document.createElement('div')
  geoBox.className = 'geos'; geoBox.setAttribute('aria-hidden', 'true')
  document.body.appendChild(geoBox)
  // 城市：曼哈顿中城（楼高数据最全，夜景最完整）。镜头沿第五大道往南飞，尽头是帝国大厦
  const AVENUE = [[833.5, 874.5], [-52.2, -723.4]]                    // 第五大道：57 街 → 34 街（米，原点在模型中心）
  // 这座城有 9 MB（楼体、立面贴图）。首屏只有圆环，用不到它：等页面开始往下滚再去取，省流量模式不取（一直用生成的城市）
  let cityAsked = false
  const askCity = () => { cityAsked = true; import('./realcity.js').then(({ createRealCity }) => createRealCity({ url: '/assets/city3d/nyc-midtown.json', fogDensity: FOG_D, shared: { uTime: timeU, uLight: cityU.uLight, uLightK: cityU.uLightK }, lite, line: AVENUE, landmarks: false, official: '/assets/city3d/nyc-midtown-official.bin' }).then((rc) => {
    const S = 1 / 16                                           // 场景里 1 个单位 = 16 米
    const [P0, P1] = rc.line
    const ang = (x, z) => Math.atan2(z, x)
    const phi = ang(P1[0] - P0[0], -(P1[1] - P0[1])) - ang(0.615, -0.789)   // 把南京东路转到原来那条“大街”的方向上
    rc.group.scale.setScalar(S)
    rc.group.rotation.y = phi
    const c = Math.cos(phi), sn = Math.sin(phi), lx = P1[0] * S, lz = -P1[1] * S
    rc.group.position.set(23.2 - (lx * c + lz * sn), GROUND + 0.02, -37.1 - (-lx * sn + lz * c))   // 路线的终点（外滩）落在大街的尽头
    scene.add(rc.group)
    for (const ch of city.children) if (!ch.userData.keep) ch.visible = false
    rc.setStyle(wantStyle)
    real = rc
    // 地名：钉在真实位置上的小标签，文字说到哪里，画面里就看得到哪里
    for (const g of state.places || []) {
      const el = document.createElement('span')
      el.className = 'geo'; el.textContent = g.text
      geoBox.appendChild(el)
      geo.push({ el, local: new THREE.Vector3(g.x, g.h || 90, -g.y), from: g.from ?? 1.9, to: g.to ?? 3.9 })
    }
  })).catch((e) => console.warn('[home] 真实城市模型没有加载，继续用生成的城市', e)) }

  // ── 宝箱：路线尽头的那只箱子。“在现场破案”的时候它出现在街的尽头，调对信号（或者走到跟前）就打开 ──
  const chest = new THREE.Group()
  let chestOpen = 0
  {
    const wood = new THREE.MeshBasicMaterial({ color: 0x2a1a10 }), gold = new THREE.MeshBasicMaterial({ color: 0xffc857 }), dark = new THREE.MeshBasicMaterial({ color: 0x120b07 })
    const box = (w, h, d, m, x, y, z, parent = chest) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.position.set(x, y, z); parent.add(k); return k }
    box(1.6, 0.9, 1.05, wood, 0, 0.45, 0)
    for (const x of [-0.62, 0, 0.62]) box(0.1, 0.94, 1.09, gold, x, 0.45, 0)
    box(1.64, 0.07, 1.09, gold, 0, 0.9, 0)
    const lid = new THREE.Group(); lid.position.set(0, 0.92, -0.525); chest.add(lid)
    box(1.6, 0.34, 1.05, wood, 0, 0.17, 0.525, lid)
    for (const x of [-0.62, 0, 0.62]) box(0.1, 0.38, 1.09, gold, x, 0.17, 0.525, lid)
    box(0.22, 0.26, 0.06, gold, 0, 0.02, 1.07, lid)
    box(1.5, 0.02, 0.95, dark, 0, 0.9, 0)
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), glowMat); orb.position.set(0, 1.05, 0); chest.add(orb)
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.35, 14, 20, 1, true), glowMat.clone()); ray.position.set(0, 7.9, 0); ray.material.side = THREE.DoubleSide; chest.add(ray)
    chest.userData = { lid, orb, ray }
    chest.position.set(18.28, GROUND + 1.6, -30.79)                 // 大道尽头，悬在街心
    chest.rotation.y = Math.atan2(0.615, -0.789) + Math.PI          // 正面朝着飞过来的镜头
    chest.scale.setScalar(1.5); chest.visible = false
    scene.add(chest)
  }

  // ── 地球：从城市拉远，看到整颗星球，六座已经开放的城市在上面亮着；最后它退回星空里 ──
  const globe = new THREE.Group(), globeTilt = new THREE.Group(), globeSpin = new THREE.Group()
  const globeU = { tNight: { value: null }, tDay: { value: null }, uK: { value: 0 }, uTime: timeU }
  {
    const tl = new THREE.TextureLoader()
    let asked = false
    globe.userData.load = () => {
      if (asked) return; asked = true
      tl.load('/assets/nasa-night-lights-2012.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; globeU.tNight.value = t })
      tl.load('/assets/nasa-blue-marble.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; globeU.tDay.value = t })
    }
    globeSpin.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
      uniforms: globeU,
      vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform sampler2D tNight, tDay; uniform float uK; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          vec3 night = texture2D(tNight, vUv).rgb, day = texture2D(tDay, vUv).rgb;
          float l = dot(day, vec3(0.3, 0.6, 0.1));
          vec3 c = vec3(l) * vec3(0.055, 0.07, 0.10) + pow(night, vec3(0.8)) * vec3(1.0, 0.82, 0.58) * 1.5;     // 夜里的地球：陆地一点点轮廓 + 城市的灯
          float rim = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 3.0);
          c += vec3(0.35, 0.55, 0.9) * rim * 0.55;                                                                 // 大气的一圈光
          gl_FragColor = vec4(c * uK, 1.0);
        }`,
    })))
    const at = (lon, lat, r = 1) => { const ph = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180; return new THREE.Vector3(-r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)) }
    const CITIES = [[121.47, 31.23], [120.16, 30.27], [118.8, 32.06], [117.2, 39.13], [108.94, 34.34], [118.09, 24.48], [114.16, 22.28], [114.06, 22.54]]   // 上海 杭州 南京 天津 西安 厦门 香港 深圳
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xff5a36, transparent: true }), ringMat = new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    const rings = []
    CITIES.forEach(([lon, lat], i) => {
      const p = at(lon, lat, 1.004)
      const d = new THREE.Mesh(new THREE.SphereGeometry(i ? 0.008 : 0.012, 10, 8), dotMat); d.position.copy(p); globeSpin.add(d)
      const r = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.022, 32), ringMat.clone()); r.position.copy(p); r.lookAt(p.clone().multiplyScalar(2)); globeSpin.add(r); rings.push(r)
      if (i) {                                                            // 从上海连到每一座城市的弧线
        const a = at(CITIES[0][0], CITIES[0][1]), mid = a.clone().add(p).multiplyScalar(0.5).normalize().multiplyScalar(1 + a.distanceTo(p) * 0.35)
        const pts = new THREE.QuadraticBezierCurve3(a.multiplyScalar(1.004), mid, p).getPoints(28)
        globeSpin.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.75 })))
      }
    })
    const c0 = at(114, 31)                                                // 把华东转到正对镜头
    globeSpin.rotation.y = -Math.atan2(c0.x, c0.z)
    globeTilt.rotation.x = 0.5
    globeTilt.add(globeSpin); globe.add(globeTilt)
    globe.userData.rings = rings; globe.userData.mats = [dotMat]
    globe.visible = false
    scene.add(globe)
  }

  // ── 浮岛：每座城市一小块真实的街区，悬在地球旁边，轻轻地浮、慢慢地转（楼的轮廓和高度来自 OpenStreetMap，
  //    由 scripts/maps/build-islands.py 生成）。每座岛用一根细线连着地球上它自己的那个点。──────────────────
  const isles = { list: [], loading: false }
  const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3()
  // 每座岛在画面里的位置：横向（0 中间 … 1 右边缘）、纵向（-1 下 … 1 上）、离镜头多远、大小、歪多少
  const ISLE_LAY = [[0.3, 0.26, 6.2, 1.5, 0.1], [0.56, -0.52, 6.8, 1.2, -0.22], [0.46, 0.74, 7.6, 1.2, 0.26], [0.8, 0.58, 8.0, 1.3, -0.14], [0.24, -0.66, 7.6, 1.15, 0.3], [0.92, -0.26, 7.2, 1.1, -0.3], [0.74, -0.8, 8.2, 1.3, 0.18], [0.98, 0.2, 8.6, 1.1, 0.24]]
  {
    // 光影是 Blender 烘好的（每座岛一张光照贴图：偏冷的月光 + 很暗的天光，楼之间有软阴影）；这里只管颜色、亮着的窗和轮廓上的暖光
    const isleMat = (tLight) => new THREE.ShaderMaterial({
      uniforms: { uK: { value: 0 }, uHot: { value: 0 }, tLight: { value: tLight } },
      vertexShader: `attribute vec2 aUv; attribute vec2 aLm; attribute vec2 aKs; varying vec3 vN; varying vec3 vP; varying vec2 vU; varying vec2 vLm; varying float vKind; varying float vSeed;
        void main(){ vN = normalize(normalMatrix * normal); vP = position; vU = aUv; vLm = aLm; vKind = aKs.x; vSeed = aKs.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uK, uHot; uniform sampler2D tLight; varying vec3 vN; varying vec3 vP; varying vec2 vU; varying vec2 vLm; varying float vKind; varying float vSeed;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec3 n = normalize(vN);
          vec3 lm = texture2D(tLight, vLm).rgb * 0.9 + vec3(0.012, 0.014, 0.02);            // 烘好的光
          vec3 c;
          if (vKind < 0.5) {                                                  // 墙：一格一格的窗，有的亮着
            vec2 g = vU / vec2(3.4, 3.3), cell = floor(g), f = fract(g);
            float lit = step(0.6 - 0.28 * uHot, h(cell + vSeed * 0.37));
            float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.3, f.y) * step(f.y, 0.8);
            vec3 glow = mix(vec3(1.0, 0.76, 0.4), vec3(1.0, 0.92, 0.74), step(0.8, h(cell + 3.1)));
            vec3 tint = mix(vec3(0.30, 0.285, 0.265), vec3(0.36, 0.30, 0.25), step(0.5, fract(vSeed * 0.123)));   // 楼和楼的墙色不完全一样
            vec3 fine = tint * lm * (1.0 - 0.55 * win) + win * lit * glow * (0.7 + 0.6 * h(cell + 9.7)) + win * (1.0 - lit) * vec3(0.01, 0.014, 0.02);
            // 岛离得远、一扇窗还不到一个像素的时候，不再一格一格地画（会闪、会发紫），改成整面墙泛一点暖光
            float far = clamp(max(fwidth(g.x), fwidth(g.y)) * 1.3 - 0.15, 0.0, 1.0);
            vec3 coarse = tint * lm * 0.85 + glow * (0.07 + 0.1 * uHot) * (0.5 + h(floor(g * 0.2) + vSeed * 0.37));
            c = mix(fine, coarse, far);
          } else if (vKind < 1.5) { c = vec3(0.4, 0.385, 0.36) * lm; }                             // 屋顶
          else if (vKind < 2.5) {                                              // 岛底下的岩体：贴近地面的一圈带一点暖光
            float d = clamp(-vP.y / 150.0, 0.0, 1.0);
            c = mix(vec3(0.32, 0.25, 0.19), vec3(0.16, 0.14, 0.13), d) * (lm + vec3(0.03)) + vec3(1.0, 0.5, 0.18) * 0.1 * pow(1.0 - d, 3.0);
          } else { c = vec3(0.2, 0.195, 0.185) * lm + vec3(1.0, 0.72, 0.4) * 0.012; }               // 地面
          c += vec3(1.0, 0.78, 0.5) * 0.06 * pow(1.0 - abs(n.z), 2.5);                              // 轮廓上一圈暖光
          gl_FragColor = vec4(c * uK * (1.0 + 0.45 * uHot), 1.0);
        }`,
    })
    const at = (lon, lat, r = 1.004) => { const ph = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180; return new THREE.Vector3(-r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)) }
    isles.load = () => {
      if (isles.loading) return
      isles.loading = true
      fetch('/assets/islands/islands.bin').then((r) => r.arrayBuffer()).then((buf) => {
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
          g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2))
          g.setAttribute('aLm', new THREE.BufferAttribute(lm, 2))
          g.setAttribute('aKs', new THREE.BufferAttribute(new Float32Array(new Uint8Array(buf.slice(o + v * 17, o + v * 19))), 2))
          const tex = new THREE.TextureLoader().load(c.light); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4
          const mesh = new THREE.Mesh(g, isleMat(tex)); mesh.frustumCulled = false; mesh.scale.setScalar(1 / 430)
          const holder = new THREE.Group(); holder.add(mesh); holder.visible = false; scene.add(holder)
          const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0, depthWrite: false }))
          line.frustumCulled = false; line.visible = false; scene.add(line)
          isles.list.push({ zh: c.zh, mesh, holder, line, mark: at(c.lon, c.lat), hot: 0, dim: 1 })
        })
      }).catch(() => { /* 没有浮岛也不影响这一屏 */ })
    }
  }

  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.28, 0.88)
  composer.addPass(bloom)
  const finish = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, tFlow: { value: null }, uTime: { value: 0 }, uGlitch: { value: 0 }, uDim: { value: 0 }, uScrim: { value: 0 }, uPulse: { value: 0 }, uGrain: { value: 0.05 }, uSeam: { value: 0 }, uSeamK: { value: 0 }, uAspect: { value: 1.6 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse; uniform sampler2D tFlow; uniform float uTime; uniform float uGlitch; uniform float uDim; uniform float uScrim; uniform float uPulse; uniform float uGrain; uniform float uSeam; uniform float uSeamK; uniform float uAspect;
      varying vec2 vUv;
      ${HASH_GLSL}
      vec4 hexT(vec2 p){ const vec2 s = vec2(1.0, 1.7320508); vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5; vec4 h = vec4(p - c.xy * s, p - (c.zw + 0.5) * s); return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, c.xy) : vec4(h.zw, c.zw + 0.5); }
      float hexD(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
      void main(){
        vec2 fl = texture2D(tFlow, vUv).xy;
        vec2 uv = vUv - fl * 0.055;
        // 幕与幕之间：一条斜着的缝扫过画面，缝上的画面像隔着一排会反光的六边形小片，被折开、闪一下。
        // （做法学自 Active Theory 的滚动转场：一条斜线 + 沿线的一带折射；他们用一张重复的法线贴图，这里的六边形是算出来的）
        float sd = vUv.y + (vUv.x - 0.5) * 0.24 - mix(-0.3, 1.3, uSeam);
        float seam = uSeamK * smoothstep(0.24, 0.0, abs(sd)); vec4 hx = vec4(0.0); float hr = 0.0;
        if (seam > 0.002) {
          hx = hexT(vUv * vec2(uAspect, 1.0) * 34.0); hr = hash(hx.zw);
          vec2 tilt = (vec2(hr, hash(hx.zw + 7.3)) - 0.5) * 2.0 + hx.xy * 1.4;       // 每一片各自歪一点，片内再像小透镜那样弯一下
          uv += tilt * 0.04 * seam * vec2(1.0 / uAspect, 1.0);
        }
        float band = floor(uv.y * 70.0);
        float n = hash(vec2(band, floor(uTime * 14.0)));
        uv.x += (n - 0.5) * 0.07 * uGlitch * step(0.62, n);
        vec2 d = uv - 0.5; float r2 = dot(d, d);
        vec2 off = d * (0.0035 * r2 + 0.02 * uGlitch) + fl * 0.012;   // 色差收小：红蓝错位叠在一起会泛紫
        vec3 col = vec3(texture2D(tDiffuse, uv + off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - off).b);
        col += uGlitch * 0.05 * step(0.5, fract(uv.y * 240.0 + uTime * 6.0));
        if (seam > 0.002) { col *= 1.0 - seam * 0.55 * (1.0 - smoothstep(0.5, 0.43, hexD(hx.xy))); col += vec3(1.0, 0.86, 0.6) * seam * 0.5 * pow(hr, 7.0) * (0.6 + 0.4 * sin(uTime * 9.0 + hr * 40.0)); }
        col *= 1.0 - smoothstep(0.12, 0.62, r2) * 0.62;
        col = max(col - 0.0028, 0.0);
        col *= 1.0 - uDim;
        col *= 1.0 - uScrim * smoothstep(0.7, 0.4, vUv.x) * 0.94;
        col += uPulse * vec3(1.0, 0.78, 0.5) * 0.3 * (1.0 - smoothstep(0.0, 0.5, r2));
        float l0 = dot(col, vec3(0.3, 0.6, 0.1));
        col = mix(col * vec3(0.97, 0.99, 1.03), col, smoothstep(0.0, 0.06, l0));      // 暗部偏冷
        col = mix(col, col * vec3(1.05, 1.0, 0.96), smoothstep(0.25, 0.9, l0));      // 高光偏暖
        float lum = dot(col, vec3(0.3, 0.6, 0.1));
        float gn = hash(gl_FragCoord.xy * 0.37 + fract(uTime * 3.1) * 91.0) - 0.5;
        col += gn * uGrain * (0.006 + lum * 0.9);
        gl_FragColor = vec4(max(col, 0.0) + vec3(0.0016, 0.0018, 0.0022), 1.0);
      }`,
  })
  composer.addPass(finish)
  composer.addPass(new OutputPass())
  composer.addPass(new FXAAPass())

  // ── 镜头路线 ──────────────────────────────────────────
  const keyT = KEYS.map((k) => k[0])
  const posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(k[1], k[2], k[3])))
  const lookCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(k[4], k[5], k[6])))
  const curveU = (T) => {
    const last = keyT.length - 1
    if (T <= keyT[0]) return 0
    if (T >= keyT[last]) return 1
    let i = 0
    while (i < last - 1 && T > keyT[i + 1]) i++
    return (i + (T - keyT[i]) / (keyT[i + 1] - keyT[i])) / last
  }

  // ── 状态 ──────────────────────────────────────────
  let W = 1, H = 1, portrait = false
  let t = state.T, time = 0, last = performance.now()
  let angle = -0.35, vel = 0, intro = 1, introAt = -1
  let px = 0, py = 0, pulse = 0, drawn = 0
  let hovered = -1, running = false
  let lastPx = 0, lastPy = 0
  const lightTarget = new THREE.Vector3(stops[0].x, GROUND, stops[0].z)
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const vPos = new THREE.Vector3(), vLook = new THREE.Vector3(), vRight = new THREE.Vector3(), vUp = new THREE.Vector3()
  const nrm = new THREE.Vector3(), nm = new THREE.Matrix3(), dummy = new THREE.Object3D()

  function resize() {
    W = canvas.clientWidth || window.innerWidth
    H = canvas.clientHeight || window.innerHeight
    portrait = H > W * 1.05
    const pr = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 1.4)     // 画得小一些换流畅（原来最高 1.75 倍）
    renderer.setPixelRatio(pr)
    renderer.setSize(W, H, false)
    composer.setPixelRatio(pr)
    composer.setSize(W, H)
    bloom.resolution.set(W / 2, H / 2)
    dustMat.uniforms.uPx.value = pr
    dustMat.uniforms.uAspect.value = W / H
    flowMat.uniforms.uAspect.value = W / H
    cityU.uPx.value = pr
    camera.aspect = W / H
    camera.fov = portrait ? 50 : 38
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
  resize()

  function frame(now) {
    if (!running) return
    requestAnimationFrame(frame)
    if (state.hideWorld) { last = now; return }          // 这一段由下面的城市来画：这里整帧都不算、不画，把显卡让给它
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize()
    time += dt
    timeU.value = time
    const calm = state.reduced
    if (!cityAsked && !state.noCity && state.T > 0.08 && !state.saveData) askCity()

    t = calm ? state.T : t + (state.T - t) * (1 - Math.exp(-dt * 4.5))
    px += (state.px - px) * (1 - Math.exp(-dt * 3))
    py += (state.py - py) * (1 - Math.exp(-dt * 3))

    // 开场：碎片合拢成圆环
    if (introAt >= 0) {
      const k = clamp01((time - introAt) / 2.6)
      intro = calm ? 0 : Math.pow(1 - k, 4)
    }
    const eScroll = smooth(0.3, 1.5, t) * (1 - smooth(5.6, 6.4, t))
    const e = Math.max(eScroll, intro)

    // 圆环
    const auto = calm ? 0 : 0.055
    angle += (auto * (1 - eScroll) + vel) * dt
    vel *= Math.exp(-dt * 2.4)
    spinner.rotation.y = angle + t * 0.5
    ring.rotation.x = 0.16 + py * 0.09
    ring.visible = t < 1.75 || t > 5.5                 // 中间几屏不留飘着的故事卡片（原来会有一两张虚着从画面里穿过去）
    ring.rotation.z = -0.09 + px * 0.055
    for (const p of panels) {
      const ei = smooth(0, 1, e * 1.3 - p.delay * 0.3)
      const bob = calm ? 0 : Math.sin(time * 0.5 + p.phase) * (0.07 + ei * 0.7)
      p.hover += ((p.mesh.userData.index === hovered ? 1 : 0) - p.hover) * (1 - Math.exp(-dt * 9))
      p.mesh.position.set(p.dx * ei, p.dy * ei + bob, RING_R + p.dz * ei + p.hover * 0.35)
      p.mesh.rotation.set(p.rx * ei, p.ry * ei, p.rz * ei)
      p.mat.uniforms.uHover.value = p.hover
    }

    glow.material.uniforms.uK.value = (1 - eScroll) * 0.28   // 首屏更暗：只留一点点底光
    {
      const sk = Math.max(1 - smooth(0.7, 1.6, t), smooth(4.55, 4.85, t)) * (introAt >= 0 ? Math.min(1, (time - introAt) / 0.6) : 0)   // 开头在太空里；看完城市，最后又回到太空
      space.visible = sk > 0.003
      if (space.visible) {
        spaceU.uK.value = sk; spaceU.uPx.value = Math.min(window.devicePixelRatio || 1, 2)
        spaceU.uBurst.value = calm ? 1 : Math.min(1, Math.max(0, (time - introAt) / 2.6))
        space.position.copy(camera.position).multiplyScalar(0.92)          // 基本跟着镜头，只留一点点相对运动
        for (const m of space.children) { m.rotation.y = time * 0.004 * (1 + m.userData.par) + px * 0.05 * m.userData.par; m.rotation.x = -py * 0.035 * m.userData.par }
      }
    }

    // 碎片
    for (let i = 0; i < SCRAPS; i++) {
      const s = scraps[i]
      const k = calm ? 0 : 1
      dummy.position.set(s.x + Math.sin(time * 0.13 + s.ph) * 0.8 * k, s.y + Math.cos(time * 0.11 + s.ph * 1.7) * 0.9 * k, s.z + Math.sin(time * 0.09 + s.ph * 0.6) * 0.8 * k)
      dummy.rotation.set(s.rx + time * s.vx * k, s.ry + time * s.vy * k, 0)
      dummy.scale.setScalar(s.s)
      dummy.updateMatrix()
      scrapMesh.setMatrixAt(i, dummy.matrix)
    }
    scrapMesh.instanceMatrix.needsUpdate = true

    // 城市
    cityU.uReveal.value = smooth(0.95, 2.2, t)
    const target = state.locked ? 1 : clamp01((t - 1.9) / 1.15) * 0.78
    drawn += (target - drawn) * (1 - Math.exp(-dt * (state.locked ? 1.2 : 6)))
    routeU.uDraw.value = drawn
    for (let i = 0; i < FLIES; i++) {
      const f = flySeeds[i]
      f.u = (f.u + f.v * dt) % 1
      const p = routeCurve.getPoint(f.u * drawn)
      flyPos[i * 3] = p.x + f.ox; flyPos[i * 3 + 1] = p.y + f.oy + Math.sin(time * 1.3 + i) * 0.15; flyPos[i * 3 + 2] = p.z + f.oz
    }
    flyGeo.attributes.position.needsUpdate = true
    flies.visible = drawn > 0.01
    beacons.forEach((b, i) => {
      const on = drawn >= b.at - 0.015 ? 1 : 0
      b.on += (on - b.on) * (1 - Math.exp(-dt * 5))
      const boost = i === 2 ? 1 + pulse * 1.5 + (state.locked ? 0.5 : 0) : 1
      b.u.uOn.value = b.on * boost
      const ph = (time * 0.42 + i * 0.33) % 1
      b.ripple.scale.setScalar(1 + ph * 7)
      b.ripple.material.opacity = 0
    })
    for (const m of minor) m.u.uOn.value = cityU.uReveal.value * m.k
    sky.material.uniforms.uK.value = cityU.uReveal.value
    if (real) {
      // 换画法：先暗下去，换好再亮起来
      if (pendingStyle >= 0) { styleFade -= dt * 5; if (styleFade <= 0) { styleFade = 0; real.setStyle(pendingStyle); pendingStyle = -1 } }
      else styleFade = Math.min(1, styleFade + dt * 3)
      real.k = cityU.uReveal.value * styleFade * (1 - smooth(4.35, 4.6, t))
      bloom.strength += ((real.style > 0 && t > 1.3 && t < 4.3 ? 0.05 : 0.42) - bloom.strength) * (1 - Math.exp(-dt * 4))   // 白天的画法不要泛光
      real.draw = smooth(2.3, 3.55, t)
      real.group.visible = t > 0.8 && t < 4.65
      real.tap(tapX, tapZ, tapAt < 0 || time - tapAt > 3 ? -1 : time - tapAt)
    }
    if (carMesh && t > 0.9 && t < 6.2) {
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i]
        c.u += c.v * c.dir * dt * (calm ? 0 : 1)
        if (c.u > 0.99) c.u = 0.01; else if (c.u < 0.01) c.u = 0.99
        const p = routeCurve.getPoint(c.u), tan = routeCurve.getTangent(c.u)
        dummy.position.set(p.x - tan.z * c.lane, GROUND + 0.03, p.z + tan.x * c.lane)
        dummy.rotation.set(0, Math.atan2(tan.x * c.dir, tan.z * c.dir), 0)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        carMesh.setMatrixAt(i, dummy.matrix)
      }
      carMesh.instanceMatrix.needsUpdate = true
      for (let i = 0; i < ppl.length; i++) {
        const c = ppl[i]
        c.u += c.v * dt * (calm ? 0 : 1)
        if (c.u > 0.985) c.u = 0.015; else if (c.u < 0.015) c.u = 0.985
        const p = routeCurve.getPoint(c.u), tan = routeCurve.getTangent(c.u)
        dummy.position.set(p.x - tan.z * c.off, GROUND + 0.03, p.z + tan.x * c.off)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, 0.85 + (i % 5) * 0.06, 1)
        dummy.updateMatrix()
        pplMesh.setMatrixAt(i, dummy.matrix)
      }
      pplMesh.instanceMatrix.needsUpdate = true
    }
    if (refl) {
      refl.visible = t > 1.7 && t < 4.5
      refl.material.uniforms.uK.value = cityU.uReveal.value
    }
    for (const f of flags) { f.material.opacity = smooth(0.5, 0.9, cityU.uReveal.value); f.position.y += 0 }

    // 镜头
    const u = curveU(t)
    posCurve.getPoint(u, vPos)
    lookCurve.getPoint(u, vLook)
    const heroK = 1 - smooth(0, 1, t)
    if (portrait) vPos.z += 7 * heroK
    if (!calm) vPos.y += Math.sin(time * 0.35) * 0.12
    // 越接近垂直俯拍，画面的“上”越朝着大街前进的方向
    const down = smooth(0.55, 0.92, Math.abs(vLook.y - vPos.y) / Math.max(0.001, vPos.distanceTo(vLook)))
    camera.up.set(0.615 * down, 1 - down, -0.789 * down).normalize()
    // 在真实的楼群里飞：前面有比镜头高的楼，就提前拉高越过去，像无人机贴着楼顶走
    if (false && real && t > 1.7 && t < 4.4) {   // 镜头已经在街道中线上，不需要再避让楼顶
      const dx = vLook.x - vPos.x, dz = vLook.z - vPos.z, dl = Math.hypot(dx, dz) || 1
      let need = 0
      for (let k = 0; k <= 6; k++) need = Math.max(need, real.roofAt(vPos.x + dx / dl * k * 1.4, vPos.z + dz / dl * k * 1.4) * (1 - k * 0.06))
      const want = Math.max(0, GROUND + need + 1.1 - vPos.y)
      camLift += (want - camLift) * (1 - Math.exp(-dt * (want > camLift ? 3.2 : 1.1)))
    } else camLift *= Math.exp(-dt * 2)
    vPos.y += camLift; vLook.y += camLift * 0.75
    camera.position.copy(vPos)
    camera.lookAt(vLook)
    if (!calm) {
      vRight.setFromMatrixColumn(camera.matrix, 0)
      vUp.setFromMatrixColumn(camera.matrix, 1)
      const sway = 1 - 0.97 * smooth(1.4, 2.0, t) * (1 - smooth(4.0, 4.6, t))   // 在楼群里飞的时候几乎不晃，免得蹭到墙
      camera.position.addScaledVector(vRight, px * 0.55 * sway).addScaledVector(vUp, py * 0.3 * sway)
      camera.lookAt(vLook)
    }
    // 首屏把圆环让到标题旁边
    const cityK = state.backdrop ? 0 : smooth(1.8, 2.15, t) * (1 - smooth(3.75, 4.2, t))
    if (portrait) {
      if (heroK > 0.001) camera.setViewOffset(W, H, -W * 0.2 * heroK, -H * 0.06 * heroK, W, H)
      else if (camera.view && camera.view.enabled) camera.clearViewOffset()
    } else if (heroK > 0.001 || cityK > 0.001) {
      camera.setViewOffset(W, H, -W * (0.17 * heroK + 0.2 * cityK), H * 0.015 * heroK, W, H)
    } else if (camera.view && camera.view.enabled) camera.clearViewOffset()

    camera.updateMatrixWorld()

    // 鼠标在城里是一支手电：照到哪里，哪里的墙亮起来、窗户里有人开灯
    const cityOn = smooth(1.35, 2.0, t) * (1 - smooth(5.0, 5.6, t))
    if (cityOn > 0.01 && state.lightOn) {
      ndc.set(state.px, state.py)
      raycaster.setFromCamera(ndc, camera)
      const o = raycaster.ray.origin, dv = raycaster.ray.direction
      if (dv.y < -0.03) { const k = (GROUND - o.y) / dv.y; if (k < 170) lightTarget.set(o.x + dv.x * k, GROUND, o.z + dv.z * k) }
    }
    cityU.uLight.value.lerp(lightTarget, 1 - Math.exp(-dt * 7))
    cityU.uLightK.value += ((state.lightOn ? cityOn : 0) - cityU.uLightK.value) * (1 - Math.exp(-dt * 4))
    cityU.uPing.value.z += dt

    // 尘埃与水纹跟着鼠标
    const du = dustMat.uniforms
    du.uPointer.value.set(px, py)
    du.uPK.value += ((state.lightOn && !calm ? 1 : 0) - du.uPK.value) * (1 - Math.exp(-dt * 3))
    if (!calm && !coarse) {
      let vx = (state.px - lastPx) * 3.2, vy = (state.py - lastPy) * 3.2
      const vl = Math.hypot(vx, vy)
      if (vl > 0.7) { vx *= 0.7 / vl; vy *= 0.7 / vl }
      flowMat.uniforms.tPrev.value = flowA.texture
      flowMat.uniforms.uPointer.value.set((state.px + 1) / 2, (state.py + 1) / 2)
      flowMat.uniforms.uVel.value.set(vx, vy)
      renderer.setRenderTarget(flowB)
      renderer.render(flowScene, flowCam)
      renderer.setRenderTarget(null)
      const sw = flowA; flowA = flowB; flowB = sw
      finish.uniforms.tFlow.value = flowA.texture
    }
    lastPx = state.px; lastPy = state.py

    // 悬停
    if (t < 0.45 && intro < 0.05 && !state.dragging && state.pointerIn) {
      ndc.set(state.px, state.py)
      raycaster.setFromCamera(ndc, camera)
      const hit = raycaster.intersectObjects(panels.map((p) => p.mesh), false)[0]
      let idx = -1
      if (hit && hit.face) {
        nm.getNormalMatrix(hit.object.matrixWorld)
        nrm.copy(hit.face.normal).applyMatrix3(nm).normalize()
        if (nrm.dot(raycaster.ray.direction) < 0) idx = hit.object.userData.index
      }
      hovered = idx
    } else hovered = -1

    // 后期
    pulse *= Math.exp(-dt * 2.2)
    const fu = finish.uniforms
    fu.uTime.value = calm ? 0 : time
    fu.uGlitch.value += ((calm ? 0 : state.tune) - fu.uGlitch.value) * (1 - Math.exp(-dt * 8))
    // 故事列表那一屏把画面压暗（字在上面）；到了城市一屏只压一点点，浮岛和地球要亮
    const listK = Math.max(smooth(3.9, 4.3, t) * (1 - smooth(4.55, 4.85, t)), 0.22 * smooth(4.55, 4.85, t) * (1 - smooth(5.9, 6.4, t)))
    fu.uDim.value = state.backdrop ? 0.68 : Math.max(listK * 0.6, portrait ? cityK * 0.66 : 0)
    fu.uScrim.value = portrait || state.backdrop ? 0 : Math.max(cityK, smooth(0.9, 1.2, t) * (1 - smooth(1.8, 2.1, t)) * 0.6)
    fu.uPulse.value = pulse
    { const near = Math.round(t), fr = t - near, on = near >= 1 && near <= 6 && !calm ? smooth(0.2, 0.1, Math.abs(fr)) : 0; fu.uSeam.value = clamp01((fr + 0.2) / 0.4); fu.uSeamK.value = 0 * on;   /* 幕与幕之间的六边形折射也先停掉 */ fu.uAspect.value = W / Math.max(1, H) }
    fu.uGrain.value = calm ? 0 : 0.05

    // 影片：T 2.0–3.6 对应整段镜头；两头淡入淡出，中间把实时城市关掉
    if (film) {
      const fk = smooth(1.75, 2.0, t) * (1 - smooth(3.6, 4.1, t))
      filmQuad.visible = fk > 0.002
      const showCity = fk < 0.995
      if (showCity !== cityShown) { cityShown = showCity; for (const c of filmHide) c.visible = showCity }
      if (filmQuad.visible) {
        const f = film.at(THREE.MathUtils.clamp((t - 2.0) / 1.6, 0, 1))
        if (f && f.index !== filmIndex) { filmIndex = f.index; filmTex.image = f.image; filmTex.needsUpdate = true }
        if (f) {
          const ia = f.image.naturalWidth / f.image.naturalHeight, va = W / H
          filmMat.uniforms.uFit.value.set(Math.min(1, va / ia), Math.min(1, ia / va))   // 铺满，不变形
        }
        filmMat.uniforms.uK.value = fk
        filmMat.uniforms.uAspect.value = W / H
        filmMat.uniforms.uPtr.value.set(state.px, state.py)
        filmMat.uniforms.uSpot.value += ((state.lightOn && state.pointerIn ? 1 : 0) - filmMat.uniforms.uSpot.value) * (1 - Math.exp(-dt * 4))
      }
    }
    if (geo.length) {
      const show = real && real.group.visible
      for (const g of geo) {
        let op = 0
        if (show && t > g.from && t < g.to) {
          real.group.localToWorld(geoV.copy(g.local)).project(camera)
          if (geoV.z < 1 && Math.abs(geoV.x) < 1.05 && Math.abs(geoV.y) < 1.05) {
            op = Math.min(1, (t - g.from) * 4, (g.to - t) * 4) * cityU.uReveal.value * styleFade
            g.el.style.transform = `translate3d(${((geoV.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((0.5 - geoV.y * 0.5) * H).toFixed(1)}px, 0) translate(-50%, -100%)`
          }
        }
        g.el.style.opacity = op.toFixed(2)
      }
    }
    // 宝箱
    {
      const ck = smooth(2.55, 2.75, t) * (1 - smooth(3.75, 3.95, t))
      chest.visible = ck > 0.01 && !!real
      if (chest.visible) {
        chestOpen += ((state.locked || t > 3.42 ? 1 : 0) - chestOpen) * (1 - Math.exp(-dt * 2.2))
        const { lid, orb, ray } = chest.userData
        lid.rotation.x = -1.9 * chestOpen
        orb.material.opacity = (0.12 + 0.3 * chestOpen) * ck; orb.scale.setScalar(0.5 + 0.5 * chestOpen)
        ray.material.opacity = 0.07 * chestOpen * ck
        chest.position.y = GROUND + 1.6 + Math.sin(time * 0.9) * 0.12
        chest.scale.setScalar(1.5 * ck)
      }
    }
    // 地球
    {
      const gk = smooth(4.6, 4.78, t) * (1 - smooth(6.15, 6.6, t))
      if (t > 4.2) globe.userData.load()
      globe.visible = gk > 0.004 && !!globeU.tNight.value
      if (globe.visible) {
        const sc = (2.5 + 6.5 * (1 - smooth(4.6, 4.95, t))) * (1 - 0.62 * smooth(5.7, 6.0, t))   // 到“进城”那一屏时，地球已经退成远处的一颗   // 先是贴得很近，拉远成一整颗；最后退远
        vRight.setFromMatrixColumn(camera.matrixWorld, 0); vUp.setFromMatrixColumn(camera.matrixWorld, 1)
        camera.getWorldDirection(geoV)
        globe.position.copy(camera.position).addScaledVector(geoV, 10).addScaledVector(vRight, portrait ? 0 : 2.3 + 1.6 * smooth(5.7, 6.0, t)).addScaledVector(vUp, portrait ? -1.0 : 0)
        globe.quaternion.copy(camera.quaternion)
        globe.scale.setScalar(sc)
        globeTilt.rotation.y = Math.sin(time * 0.12) * 0.07 + (t - 5.3) * 0.22 + px * 0.05
        globeU.uK.value = gk
        globe.userData.mats[0].opacity = gk
        globe.userData.rings.forEach((r, i) => { const ph = (time * 0.6 + i * 0.37) % 1; r.scale.setScalar(1 + ph * 3.2); r.material.opacity = (1 - ph) * gk })
      }
      // 浮岛
      // 地球旁边不放浮岛了（浮岛现在只用在合作页）
      if (isles.list.length) {
        const halfH = Math.tan((camera.fov * Math.PI) / 360), hotI = state.cityHover ? isles.list.findIndex((o) => o.zh === state.cityHover) : -1
        const ik = gk * (1 - smooth(5.55, 5.95, t))                              // 到“进城”那一屏之前，岛先沉下去
        isles.list.forEach((o, i) => {
          const e = smooth(0, 1, clamp01(ik * 1.7 - i * 0.08))                    // 一座一座浮上来
          o.holder.visible = o.line.visible = e > 0.004 && globe.visible
          if (!o.holder.visible) return
          const kk = 1 - Math.exp(-dt * 5)
          o.hot += ((i === hotI ? 1 : 0) - o.hot) * kk
          o.dim += ((hotI >= 0 && i !== hotI ? 0.45 : 1) - o.dim) * kk
          const Ly = ISLE_LAY[i % ISLE_LAY.length], d = Ly[2] * (1 - o.hot) + 5.6 * o.hot
          // 被指到的那一座飞到画面中间偏右的位置；别的岛留在原地
          const fx = (portrait ? (Ly[0] - 0.5) * 1.5 : Ly[0]) * (1 - o.hot) + (portrait ? 0 : 0.5) * o.hot, fy = (portrait ? 0.3 + Ly[1] * 0.4 : Ly[1]) * (1 - o.hot) + (portrait ? 0.35 : 0.02) * o.hot
          const bob = state.reduced ? 0 : Math.sin(time * 0.55 + i * 1.7) * 0.07 + Math.sin(time * 0.23 + i) * 0.04
          o.holder.position.copy(camera.position).addScaledVector(geoV, d)
            .addScaledVector(vRight, fx * halfH * camera.aspect * d * 0.92 + px * 0.1 * (1 + (i % 3)))
            .addScaledVector(vUp, fy * halfH * d * 0.8 + bob - (1 - e) * 1.1)
          // 朝镜头这边压下来一点（看得见屋顶），每座岛再各自歪一点；岛本身慢慢地转
          o.holder.quaternion.copy(camera.quaternion).multiply(tmpQ.setFromEuler(tmpE.set(0.52 + (state.reduced ? 0 : Math.sin(time * 0.31 + i) * 0.035), 0, Ly[4] * (1 - 0.7 * o.hot))))
          o.mesh.rotation.y = i * 1.3 + (state.reduced ? 0 : time * 0.07)
          o.holder.scale.setScalar(e * (Ly[3] * (1 - o.hot) + 1.9 * o.hot))
          o.mesh.material.uniforms.uK.value = ik * o.dim; o.mesh.material.uniforms.uHot.value = o.hot
          // 连到地球上那个点的线
          const a = o.line.geometry.attributes.position
          tmpV.copy(o.holder.position).addScaledVector(vUp, -0.33 * o.holder.scale.x)
          a.setXYZ(0, tmpV.x, tmpV.y, tmpV.z)
          tmpV.copy(o.mark); globeSpin.localToWorld(tmpV)
          a.setXYZ(1, tmpV.x, tmpV.y, tmpV.z); a.needsUpdate = true
          o.line.material.opacity = ik * e * (0.22 + 0.6 * o.hot) * o.dim
        })
      }
    }
    if (!state.hideWorld) composer.render()             // 城市那一段由下面的 iframe 来画，这里不必再画
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) running = false
    else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame) }
  })

  return {
    start() {
      introAt = time
      if (!running && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame) }
    },
    setCityStyle(i) { wantStyle = i; if (real && real.style !== i) pendingStyle = i },
    setFilm(f) { film = f; filmIndex = -1; filmHide = city.children.filter((c) => c !== flies && c.visible) },
    spin(rad) { angle += rad },
    fling(v) { vel = Math.max(-4, Math.min(4, v)) },
    pulse() { pulse = 1 },
    ping() { const l = cityU.uLight.value; cityU.uPing.value.set(l.x, l.z, 0); tapAt = time; tapX = l.x; tapZ = l.z; if (film) pulse = Math.max(pulse, 0.7) },
    get hovered() { return hovered >= 0 ? stories[hovered] : null },
  }
}
