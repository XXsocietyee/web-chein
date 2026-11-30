// 真实的城市模型：外滩—南京东路—陆家嘴一带，每栋楼都按 OpenStreetMap 里的真实轮廓和高度立起来。
// 数据由 scripts/maps/build-mesh.py 生成（单位米，x 向东、y 向北）。
// 四种画法，页面上可以切换（uStyle）：
//   0 夜景：暗色体块、亮着的窗、白色轮廓线
//   1 实景：白天，砖红 / 米黄 / 玻璃蓝的立面，太阳、天空、树、反光的江面
//   2 积木：明亮的玩具城，奶油色的楼、红蓝屋顶、绿地
//   3 漫画：纸白的楼、黑色线稿、网点阴影、远处收进雾里
// 点击时，落点附近的楼会往外散开一点、抬起来，再落回去。
import * as THREE from 'three'

// 镜头和路线沿着的那条街：南京东路，从西藏中路到外滩（米，原点在模型中心）
export const LINE = [[-1500, -244], [-200, 180]]
export const CITY_STYLES = [
  { id: 'night', zh: '夜景', en: 'Night' },
  { id: 'real', zh: '实景', en: 'Day' },
  { id: 'toy', zh: '积木', en: 'Toy' },
  { id: 'ink', zh: '漫画', en: 'Ink' },
]
//             雾色                 轮廓线(r,g,b,不透明度)        雾的浓淡
const LOOK = [
  { fog: [0.02, 0.023, 0.03], edge: [0.95, 0.93, 0.89, 0.07], fogK: 1.0 },   // 轮廓线只留一点点：太亮会像线框模型
  { fog: [0.37, 0.38, 0.39], edge: [0.06, 0.055, 0.05, 0.16], fogK: 0.55 },
  { fog: [0.37, 0.45, 0.49], edge: [0.14, 0.12, 0.11, 0.3], fogK: 0.4 },
  { fog: [0.40, 0.39, 0.365], edge: [0.02, 0.02, 0.02, 0.95], fogK: 1.15 },
]

const COMMON = `
  uniform float uK, uTime, uFog, uLightK, uStyle; uniform vec3 uFogCol, uLight;
  const vec3 SUN = vec3(-0.46, 0.62, 0.63);
  float rh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rh(i), rh(i + vec2(1, 0)), f.x), mix(rh(i + vec2(0, 1)), rh(i + vec2(1, 1)), f.x), f.y); }
  float dots(vec2 fc, float k){ vec2 g = fract(fc / 5.0) - 0.5; return step(length(g), 0.5 * sqrt(clamp(k, 0.0, 1.0))); }   // 网点
  vec3 finish(vec3 col, vec3 wp){
    float dist = distance(wp, cameraPosition);
    float spot = uLightK * exp(-dot(wp.xz - uLight.xz, wp.xz - uLight.xz) / 70.0);
    col *= 1.0 + spot * (uStyle < 0.5 ? 2.2 : 0.35);
    if (uStyle > 0.5) col *= 0.5;                             // 白天的三种画法整体压一档曝光，免得在深色页面里发白
    return mix(col, uFogCol, 1.0 - exp(-dist * uFog)) * uK;
  }`
// 点击的“散开再收拢”：uTap = (世界 x, 世界 z, 开始后的秒数)
const TAP = `
  uniform vec3 uTap;
  vec3 tapPush(vec3 wp, float lift){
    if (uTap.z < 0.0) return wp;
    vec2 d = wp.xz - uTap.xy; float r = length(d) + 1e-4;
    float t = uTap.z;
    float amp = sin(min(t / 1.1, 1.0) * 3.14159) * exp(-t * 0.9) * (1.0 + 0.25 * sin(t * 9.0) * exp(-t * 3.0));
    float fall = exp(-r * r / 60.0);
    wp.xz += d / r * amp * fall * 1.6;
    wp.y += amp * fall * lift;
    return wp;
  }`

export async function createRealCity({ url, fogDensity, shared, lite, line = LINE, landmarks = true, official = null }) {
  const data = await (await fetch(url)).json()
  const group = new THREE.Group()
  const U = {
    uK: { value: 0 }, uTime: shared.uTime, uFog: { value: fogDensity }, uFogCol: { value: new THREE.Color() }, uStyle: { value: 0 },
    uLight: shared.uLight, uLightK: shared.uLightK, uTap: { value: new THREE.Vector3(0, 0, -1) }, uEdge: { value: new THREE.Vector4() },
    tCol: { value: null }, tEmi: { value: null }, uTex: { value: 0 },
  }
  // 立面用的是真实拍摄的建筑材质（ambientCG，CC0）：一张颜色图、一张“夜里哪些窗亮着”的发光图，各 8 种，4×2 拼在一起
  const loadArray = async (file, key) => {
    const img = await new THREE.ImageLoader().loadAsync(file)
    const T = img.width / 4, cv = document.createElement('canvas')
    cv.width = img.width; cv.height = img.height
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0)
    const buf = new Uint8Array(T * T * 4 * 8)
    for (let i = 0; i < 8; i++) buf.set(cx.getImageData((i % 4) * T, Math.floor(i / 4) * T, T, T).data, i * T * T * 4)
    const tex = new THREE.DataArrayTexture(buf, T, T, 8)
    tex.format = THREE.RGBAFormat; tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4
    tex.needsUpdate = true
    U[key].value = tex
  }
  Promise.all([loadArray('/assets/city3d/facades-color.webp', 'tCol'), loadArray('/assets/city3d/facades-emission.webp', 'tEmi')]).then(() => { U.uTex.value = 1 }).catch(() => {})
  let style = 0
  function applyStyle(i) {
    style = i
    const L = LOOK[i]
    U.uStyle.value = i
    U.uFogCol.value.setRGB(...L.fog)
    U.uFog.value = fogDensity * L.fogK
    U.uEdge.value.set(...L.edge)
  }
  applyStyle(0)

  // 每 24 米一格，记下这一格里最高的楼，给镜头“贴着楼顶飞”用
  const CELL = 24, GN = Math.ceil((data.r * 2) / CELL), grid = new Float32Array(GN * GN)
  const gi = (v) => Math.max(0, Math.min(GN - 1, Math.floor((v + data.r) / CELL)))
  for (const [h, flat] of data.b) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    for (let i = 0; i < flat.length; i += 2) { x0 = Math.min(x0, flat[i]); x1 = Math.max(x1, flat[i]); y0 = Math.min(y0, flat[i + 1]); y1 = Math.max(y1, flat[i + 1]) }
    for (let a = gi(x0); a <= gi(x1); a++) for (let b = gi(y0); b <= gi(y1); b++) grid[b * GN + a] = Math.max(grid[b * GN + a], h)
  }
  const tmp = new THREE.Vector3()

  // ── 天空（白天的三种画法才有）──
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4300, 32, 16), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,   // 不透明队列里最先画；设成透明的话会排到楼的后面画，把整座城盖住
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uK, uStyle, uTime; varying vec3 vD;
      const vec3 SUN = vec3(-0.46, 0.62, 0.63);
      float rh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rh(i), rh(i + vec2(1, 0)), f.x), mix(rh(i + vec2(0, 1)), rh(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        if (uStyle < 0.5) discard;
        vec3 d = normalize(vD); float e = max(d.y, 0.0);
        vec3 c;
        if (uStyle < 1.5) {
          c = mix(vec3(0.74, 0.76, 0.78), vec3(0.20, 0.38, 0.66), pow(e, 0.55));
          vec2 q = d.xz / (d.y + 0.25) * 1.6 + vec2(uTime * 0.004, 0.0);
          float cl = smoothstep(0.52, 0.8, vn(q) * 0.6 + vn(q * 2.3) * 0.3 + vn(q * 5.1) * 0.1);
          c = mix(c, vec3(0.86, 0.84, 0.80), cl * 0.8 * smoothstep(0.0, 0.2, d.y));
          float s = max(dot(d, normalize(SUN)), 0.0);
          c += vec3(1.0, 0.82, 0.55) * (pow(s, 600.0) * 3.0 + pow(s, 18.0) * 0.28);
        } else if (uStyle < 2.5) {
          c = mix(vec3(0.74, 0.90, 0.98), vec3(0.36, 0.66, 0.95), pow(e, 0.6));
          vec2 q = d.xz / (d.y + 0.3) * 1.2;
          c = mix(c, vec3(0.92), step(0.66, vn(q) * 0.7 + vn(q * 2.0) * 0.3) * smoothstep(0.02, 0.15, d.y));
        } else {
          c = mix(vec3(0.80, 0.78, 0.73), vec3(0.82, 0.80, 0.76), e);
        }
        gl_FragColor = vec4(c * 0.5 * uK, 1.0);
      }`,
  }))
  sky.renderOrder = -9; sky.frustumCulled = false
  group.add(sky)

  // ── 楼 ──
  const pos = [], nor = [], uv = [], seed = [], lines = []
  let seedN = 0
  for (const [h, flat] of data.b) {
    const n = flat.length / 2, s = (seedN++ * 0.61803) % 1
    const P = []
    for (let i = 0; i < n; i++) P.push(new THREE.Vector2(flat[i * 2], flat[i * 2 + 1]))
    let run = 0
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n], len = a.distanceTo(b)
      if (len < 0.3) continue
      const nx = (b.y - a.y) / len, nz = (b.x - a.x) / len        // 外法线（逆时针轮廓；z = -y）
      const ax = a.x, az = -a.y, bx = b.x, bz = -b.y
      pos.push(ax, 0, az, bx, 0, bz, bx, h, bz, ax, 0, az, bx, h, bz, ax, h, az)
      for (let k = 0; k < 6; k++) { nor.push(nx, 0, nz); seed.push(s, h) }
      uv.push(run, 0, run + len, 0, run + len, h, run, 0, run + len, h, run, h)
      run += len
      lines.push(ax, h, az, bx, h, bz)
      if (h > 14 && !lite) lines.push(ax, 0, az, ax, h, az)
    }
    for (const tri of THREE.ShapeUtils.triangulateShape(P, [])) {
      for (const i of tri) { pos.push(P[i].x, h, -P[i].y); nor.push(0, 1, 0); uv.push(P[i].x, P[i].y); seed.push(s, h) }
    }
  }
  const bg = new THREE.BufferGeometry()
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  bg.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2))
  bg.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 2))
  const VARY = `varying vec3 vWorld; varying vec3 vN; varying vec2 vUv; varying vec2 vSeed;`
  const buildings = new THREE.Mesh(bg, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      attribute vec2 aUv; attribute vec2 aSeed; ${VARY} ${TAP}
      void main(){
        vN = normalize(mat3(modelMatrix) * normal); vUv = aUv; vSeed = aSeed;
        vec3 wp = tapPush((modelMatrix * vec4(position, 1.0)).xyz, 1.4 * step(0.5, position.y));
        vWorld = wp; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: `
      precision highp sampler2DArray;
      uniform sampler2DArray tCol, tEmi; uniform float uTex;
      ${COMMON} ${VARY}
      void main(){
        float s = vSeed.x, h = vSeed.y;
        bool roof = vN.y > 0.5;
        // 这栋楼是什么材料：高楼多是玻璃，其余在砖、石、混凝土、白墙里挑
        float m = fract(s * 7.31);
        int mat = h > 110.0 ? 0 : (h > 45.0 && m < 0.45 ? 0 : (m < 0.3 ? 1 : (m < 0.56 ? 2 : (m < 0.8 ? 3 : 4))));
        vec3 base = mat == 0 ? vec3(0.30, 0.46, 0.58) : (mat == 1 ? vec3(0.50, 0.24, 0.17) : (mat == 2 ? vec3(0.70, 0.59, 0.44) : (mat == 3 ? vec3(0.52, 0.52, 0.50) : vec3(0.80, 0.78, 0.72))));
        base *= 0.85 + 0.3 * fract(s * 3.7);
        // 窗：3.2 米一开间，3.4 米一层
        vec2 w = vec2(vUv.x / 3.2, vUv.y / 3.4), c = floor(w), f = fract(w);
        float lod = smoothstep(0.35, 1.2, max(fwidth(w.x), fwidth(w.y)));
        float win = roof ? 0.0 : step(0.2, f.x) * step(f.x, 0.8) * step(0.28, f.y) * step(f.y, 0.82) * step(1.0, c.y);
        if (mat == 0 && !roof) win = step(0.06, f.x) * step(0.08, f.y);                    // 玻璃幕墙：整面都是玻璃，只留细窗框
        float r = rh(c + s * 57.0);
        float sunL = max(dot(vN, normalize(SUN)), 0.0);
        float face = 0.5 + 0.5 * dot(vN, normalize(vec3(-0.55, 0.0, 0.83)));
        float band = face > 0.66 ? 1.0 : (face > 0.33 ? 0.68 : 0.42);
        float ao = 0.62 + 0.38 * smoothstep(0.0, 26.0, vUv.y);
        vec3 col;
        if (uStyle < 0.5) {
          // 夜景
          if (roof) {
            vec2 g = floor(vUv / 7.0), rf = fract(vUv / 7.0);
            float unit = step(0.78, rh(g + s * 31.0)) * step(0.2, rf.x) * step(rf.x, 0.8) * step(0.2, rf.y) * step(rf.y, 0.8);
            col = mix(vec3(0.075), base * 0.16, 0.4) * (0.8 + 0.4 * s) * (0.8 + 0.4 * vn(vUv * 0.7)) * (1.0 - 0.4 * unit);
            col += vec3(1.0, 0.25, 0.12) * step(0.985, rh(g + s * 3.0)) * step(60.0, h) * (0.5 + 0.5 * sin(uTime * 2.0 + s * 30.0)) * step(length(rf - 0.5), 0.12);   // 高楼顶上的航空障碍灯
          } else {
            float spot = uLightK * exp(-dot(vWorld.xz - uLight.xz, vWorld.xz - uLight.xz) / 70.0);
            // 真实立面：矮楼用砖墙办公楼，中高层用夜里拍的写字楼，超高层用密窗的塔楼
            float pick = fract(s * 5.13);
            float layer = h > 120.0 ? 6.0 + floor(pick * 2.0) : (h > 38.0 ? 3.0 + floor(pick * 3.0) : floor(pick * 3.0));
            float sc = layer < 2.5 ? 13.0 : (layer < 5.5 ? 46.0 : 110.0);
            vec2 tuv = vec2(vUv.x / sc + s * 3.7, -vUv.y / sc + floor(s * 9.0) * 0.37);
            vec3 alb = texture(tCol, vec3(tuv, layer)).rgb;
            vec3 emi = texture(tEmi, vec3(tuv, layer)).rgb;
            float flick = 0.9 + 0.1 * sin(uTime * (0.3 + s * 1.3) + s * 40.0);
            float life = 0.55 + 1.1 * fract(s * 11.3);                                   // 有的楼灯火通明，有的只亮几扇
            col = alb * (0.07 + 0.13 * band) * ao * (layer < 2.5 ? 1.0 : 1.6);          // 城市的环境光把墙面照出一点颜色
            col += emi * life * flick * (layer < 2.5 ? 0.85 : 1.35) * (1.0 + spot * 1.5);
            col = mix(mix(vec3(0.15), base * 0.42, 0.55) * band * ao, col, uTex);       // 贴图还没到的那一瞬间，先用素色体块
            vec3 shop = 0.55 + 0.45 * cos(6.2831 * (rh(vec2(floor(vUv.x / 6.0), s * 9.0)) + vec3(0.0, 0.2, 0.45)));   // 底层店面的招牌，颜色各不相同
            col += shop * 0.5 * step(vUv.y, 4.4) * step(0.3, rh(vec2(floor(vUv.x / 6.0), s * 5.0)));
          }
        } else if (uStyle < 1.5) {
          // 实景（白天）
          vec3 amb = vec3(0.34, 0.40, 0.50), sun = vec3(1.0, 0.90, 0.74);
          if (roof) {
            vec3 rc = h < 16.0 && m > 0.4 ? vec3(0.50, 0.25, 0.18) : (m < 0.5 ? vec3(0.42, 0.42, 0.42) : vec3(0.60, 0.58, 0.54));   // 矮房子多是红瓦
            vec2 g = floor(vUv / 7.0), rf = fract(vUv / 7.0);
            float unit = step(0.8, rh(g + s * 31.0)) * step(0.2, rf.x) * step(rf.x, 0.8) * step(0.2, rf.y) * step(rf.y, 0.8);
            rc *= 0.9 + 0.2 * vn(vUv * 0.6);
            col = rc * (1.0 - 0.3 * unit) * (amb * 0.9 + sun * 0.78);
          } else {
            vec3 wall = base * (0.9 + 0.2 * vn(vec2(vUv.x * 0.4, vUv.y * 0.9) + s * 20.0));
            vec3 refl = mix(vec3(0.62, 0.72, 0.82), vec3(0.24, 0.36, 0.52), smoothstep(0.0, 1.0, f.y + 0.3 * sin(c.x * 1.7 + s * 9.0)));   // 玻璃里映的天
            vec3 glass = mat == 0 ? refl * (0.75 + 0.5 * r) : vec3(0.10, 0.14, 0.19) + refl * 0.25 * step(0.6, r);
            wall = mix(wall, glass, win * (1.0 - lod * 0.6));
            wall = mix(wall, vec3(0.16, 0.15, 0.14) + vec3(0.5, 0.36, 0.22) * step(0.5, rh(vec2(floor(vUv.x / 6.0), s * 9.0))), step(vUv.y, 4.2) * 0.7);   // 底层店面
            col = wall * (amb * ao + sun * sunL * 0.95);
          }
        } else if (uStyle < 2.5) {
          // 积木
          if (roof) {
            float k = fract(s * 13.7);
            col = k < 0.2 ? vec3(0.86, 0.22, 0.17) : (k < 0.36 ? vec3(0.16, 0.42, 0.80) : (k < 0.5 ? vec3(0.95, 0.72, 0.18) : (k < 0.75 ? vec3(0.62, 0.62, 0.64) : vec3(0.93, 0.91, 0.86))));
            if (h > 60.0) col = vec3(0.56, 0.70, 0.84);
          } else {
            vec3 wall = h > 60.0 ? vec3(0.62, 0.76, 0.88) : mix(vec3(0.93, 0.83, 0.62), vec3(0.86, 0.72, 0.52), step(0.5, fract(s * 5.3)));
            col = wall * (0.62 + 0.38 * band) * (0.86 + 0.14 * ao);
            col = mix(col, col * 0.62, win * (1.0 - lod) * step(0.35, r));
          }
        } else {
          // 漫画：纸白、三档调子，暗面用网点
          float k = roof ? 0.0 : (band > 0.9 ? 0.0 : (band > 0.6 ? 0.32 : 0.72));
          float ink = dots(gl_FragCoord.xy, k);
          col = mix(vec3(0.93, 0.92, 0.88), vec3(0.10), ink);
          col = mix(col, vec3(0.08), win * (1.0 - lod) * step(0.45, r) * 0.9);
          if (!roof) col = mix(col, vec3(0.08), (1.0 - step(0.06, f.y)) * (1.0 - lod) * 0.6 * step(1.0, c.y));   // 每层一道线
        }
        gl_FragColor = vec4(finish(col, vWorld), 1.0);
      }`,
  }))
  buildings.frustumCulled = false
  group.add(buildings)

  // ── 官方测绘的建筑模型（有真实的退台、裙房和屋顶形状）。格式见 scripts/maps/build-nyc-official.py ──
  if (official) {
    try {
      const buf = await (await fetch(official)).arrayBuffer()
      const hl = new DataView(buf).getUint32(0, true)
      const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)))
      let off = 4 + hl
      const P = new Int16Array(buf, off, head.verts * 3); off += head.verts * 6
      const ID = new Uint16Array(buf, off, head.verts); off += head.verts * 2; off += (4 - (off % 4)) % 4
      const IX = new Uint32Array(buf, off, head.indices)
      const posF = new Float32Array(head.verts * 3), sd = new Float32Array(head.verts * 2)
      for (let i = 0; i < head.verts; i++) {
        const x = P[i * 3] / 10, y = P[i * 3 + 1] / 10, z = P[i * 3 + 2] / 10
        posF[i * 3] = x; posF[i * 3 + 1] = y; posF[i * 3 + 2] = z
        sd[i * 2] = (ID[i] * 0.61803) % 1; sd[i * 2 + 1] = head.heights[ID[i]] || y
        const a = gi(x), b = gi(-z); if (y > grid[b * GN + a]) grid[b * GN + a] = y        // 镜头避让用的楼高
      }
      const og = new THREE.BufferGeometry()
      og.setAttribute('position', new THREE.BufferAttribute(posF, 3))
      og.setAttribute('aSeed', new THREE.BufferAttribute(sd, 2))
      og.setIndex(new THREE.BufferAttribute(IX, 1))
      // 这份网格没有法线和贴图坐标：在片元里用位置的变化率现算（墙面的横向距离、高度、朝向）
      const fs = buildings.material.fragmentShader
        .replace(VARY, 'varying vec3 vWorld; varying vec3 vLocal; varying vec2 vSeedIn;')
        .replace('void main(){', `void main(){
          vec3 vN = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
          vec3 nL = normalize(cross(dFdx(vLocal), dFdy(vLocal)));
          vec2 vSeed = vSeedIn;
          vec2 vUv = abs(nL.y) > 0.5 ? vec2(vLocal.x, -vLocal.z) : vec2(dot(vLocal.xz, normalize(vec2(-nL.z, nL.x) + 1e-5)), vLocal.y);`)
      const om = new THREE.Mesh(og, new THREE.ShaderMaterial({
        uniforms: U, side: THREE.DoubleSide,
        vertexShader: `attribute vec2 aSeed; varying vec3 vWorld; varying vec3 vLocal; varying vec2 vSeedIn; ${TAP}
          void main(){ vLocal = position; vSeedIn = aSeed; vec3 wp = tapPush((modelMatrix * vec4(position, 1.0)).xyz, 1.4 * step(0.5, position.y)); vWorld = wp; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`,
        fragmentShader: fs,
      }))
      om.frustumCulled = false
      group.add(om)
    } catch (e) { console.warn('[city] 官方建筑模型没有加载', e) }
  }

  // 轮廓线：屋檐一圈 + 高楼的竖线
  const lg = new THREE.BufferGeometry()
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3))
  const edges = new THREE.LineSegments(lg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vWorld; ${TAP} void main(){ vec3 wp = tapPush((modelMatrix * vec4(position, 1.0)).xyz, 1.4 * step(0.5, position.y)); vWorld = wp; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); gl_Position.z -= 0.0006 * gl_Position.w; }`,
    fragmentShader: `uniform float uK, uFog; uniform vec4 uEdge; varying vec3 vWorld; void main(){ float d = distance(vWorld, cameraPosition); gl_FragColor = vec4(uEdge.rgb * uK, uEdge.a * uK * exp(-d * uFog * 1.5)); }`,
  }))
  edges.frustumCulled = false
  group.add(edges)

  // ── 地面上的东西：地、绿地、水、路。都贴在同一个高度上，按顺序画，不写深度（避免贴在一起时闪烁）──
  const flatMat = (frag, order) => {
    const m = new THREE.ShaderMaterial({
      uniforms: U, depthWrite: false,
      vertexShader: `varying vec3 vWorld; varying vec2 vUv; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `${COMMON} varying vec3 vWorld; varying vec2 vUv;
        void main(){ vec3 col; vec2 P = vWorld.xz * 16.0; ${frag} gl_FragColor = vec4(finish(col, vWorld), 1.0); }`,
    })
    m.userData.order = order
    return m
  }
  const addFlat = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = mat.userData.order; m.frustumCulled = false; group.add(m); return m }
  const R = data.r + 900
  addFlat(new THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), flatMat(`
    float n = vn(P * 0.2);
    col = uStyle < 0.5 ? vec3(0.045, 0.046, 0.048) * (0.85 + 0.3 * n)
        : uStyle < 1.5 ? vec3(0.40, 0.39, 0.36) * (0.85 + 0.3 * n)
        : uStyle < 2.5 ? vec3(0.88, 0.78, 0.56)
        : vec3(0.90, 0.89, 0.85);`, -8))
  const ring = (flat) => { const P = []; for (let i = 0; i < flat.length; i += 2) P.push(new THREE.Vector2(flat[i], flat[i + 1])); return P }
  const polys = (list) => {
    const p = []
    for (const flat of list) { const P = ring(flat); for (const tri of THREE.ShapeUtils.triangulateShape(P, [])) for (const i of tri) p.push(P[i].x, 0, -P[i].y) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g
  }
  addFlat(polys(data.g), flatMat(`
    float n = vn(P * 0.55);
    col = uStyle < 0.5 ? vec3(0.035, 0.06, 0.042) * (0.7 + 0.6 * n)
        : uStyle < 1.5 ? vec3(0.20, 0.34, 0.13) * (0.75 + 0.5 * n)
        : uStyle < 2.5 ? vec3(0.42, 0.76, 0.28)
        : mix(vec3(0.90, 0.89, 0.85), vec3(0.12), dots(gl_FragCoord.xy, 0.22));`, -7))
  addFlat(polys(data.w), flatMat(`
    float wv = vn(P * vec2(0.075, 0.31) + vec2(uTime * 0.25, 0.0)) * 0.6 + vn(P * vec2(0.19, 0.69) - vec2(uTime * 0.4, 0.0)) * 0.4;
    float glint = smoothstep(0.62, 0.9, wv);
    col = uStyle < 0.5 ? vec3(0.012, 0.03, 0.045) + vec3(0.10, 0.13, 0.15) * glint
        : uStyle < 1.5 ? mix(vec3(0.20, 0.30, 0.33), vec3(0.42, 0.52, 0.56), wv) + vec3(1.0, 0.86, 0.6) * pow(glint, 2.0) * 0.5
        : uStyle < 2.5 ? mix(vec3(0.22, 0.60, 0.92), vec3(0.40, 0.74, 0.98), step(0.6, wv))
        : mix(vec3(0.90, 0.89, 0.85), vec3(0.10), step(0.93, fract(P.y / 14.0 + 0.04 * sin(P.x * 0.02 + uTime * 0.4))) * step(0.3, wv));`, -6))
  {
    const p = [], u = []
    for (const [w, flat] of data.rd) {
      let run = 0
      for (let i = 0; i + 3 < flat.length; i += 2) {
        const ax = flat[i], ay = flat[i + 1], bx = flat[i + 2], by = flat[i + 3]
        const len = Math.hypot(bx - ax, by - ay); if (len < 0.5) continue
        const nx = -(by - ay) / len * w / 2, ny = (bx - ax) / len * w / 2
        p.push(ax + nx, 0, -(ay + ny), ax - nx, 0, -(ay - ny), bx - nx, 0, -(by - ny), ax + nx, 0, -(ay + ny), bx - nx, 0, -(by - ny), bx + nx, 0, -(by + ny))
        u.push(run, 1, run, -1, run + len, -1, run, 1, run + len, -1, run + len, 1)
        run += len
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
    addFlat(g, flatMat(`
      float mid = step(abs(vUv.y), 0.05) * step(0.5, fract(vUv.x / 12.0));
      float car = step(0.9, rh(vec2(floor(vUv.x / 9.0 - sign(vUv.y) * uTime * 1.4), sign(vUv.y)))) * step(0.25, abs(vUv.y)) * step(abs(vUv.y), 0.6);
      float carHue = rh(vec2(floor(vUv.x / 9.0 - sign(vUv.y) * uTime * 1.4), 7.0));
      vec3 carCol = carHue < 0.3 ? vec3(0.9) : (carHue < 0.5 ? vec3(0.8, 0.12, 0.1) : (carHue < 0.7 ? vec3(0.12, 0.3, 0.7) : (carHue < 0.85 ? vec3(0.95, 0.75, 0.1) : vec3(0.12))));
      if (uStyle < 0.5) {
        col = vec3(0.085, 0.085, 0.088) + vec3(0.5) * mid * 0.35;
        float lampD = abs(fract(vUv.x / 34.0) - 0.5);
        col += vec3(1.0, 0.72, 0.42) * exp(-lampD * lampD * 260.0) * exp(-pow(abs(vUv.y) - 0.86, 2.0) * 18.0) * 0.55;   // 路灯：路两边一摊一摊柔和的光
        {
          float uu = vUv.x / 16.0 - sign(vUv.y) * uTime * 0.55;
          float idc = rh(vec2(floor(uu), sign(vUv.y) * 3.0));
          float fx = fract(uu) - 0.5, ln = abs(vUv.y) - 0.42;
          float dotL = exp(-fx * fx * 420.0) * exp(-ln * ln * 70.0) * step(0.6, idc);          // 一辆车 = 一小团光
          float trail = exp(-max(fx * sign(vUv.y), 0.0) * 14.0) * exp(-ln * ln * 90.0) * step(0.6, idc) * step(0.0, fx * sign(vUv.y)) * 0.35;
          col += mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.14, 0.07), step(0.0, vUv.y)) * (dotL * 1.8 + trail);
        }
      } else if (uStyle < 1.5) {
        col = vec3(0.22, 0.22, 0.23) * (0.9 + 0.2 * vn(P * 0.5)) + vec3(0.6) * mid * 0.6;
        col = mix(col, vec3(0.50, 0.49, 0.46), smoothstep(0.82, 0.9, abs(vUv.y)));     // 人行道
        col = mix(col, carCol * 0.75, car);
      } else if (uStyle < 2.5) {
        col = vec3(0.52, 0.53, 0.56) + vec3(0.4) * mid;
        col = mix(col, vec3(0.80, 0.80, 0.78), smoothstep(0.84, 0.9, abs(vUv.y)));
        col = mix(col, carCol, car);
      } else {
        col = vec3(0.96, 0.95, 0.92);
        col = mix(col, vec3(0.08), smoothstep(0.9, 0.96, abs(vUv.y)));                  // 路沿一条墨线
        col = mix(col, vec3(0.08), car * 0.9);
      }`, -5))
  }

  // ── 树：种在绿地里 ──
  {
    const pts = []
    const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i].y > y) !== (P[j].y > y) && x < ((P[j].x - P[i].x) * (y - P[i].y)) / (P[j].y - P[i].y) + P[i].x) c = !c } return c }
    let seedT = 1
    const rnd = () => { seedT = (seedT * 16807) % 2147483647; return seedT / 2147483647 }
    const MAX = lite ? 900 : 2600
    for (const flat of data.g) {
      const P = ring(flat)
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
      for (const q of P) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y) }
      const want = Math.min(220, Math.round(((x1 - x0) * (y1 - y0)) / 260))
      for (let k = 0; k < want && pts.length < MAX; k++) { const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0); if (Math.abs(x) < data.r && Math.abs(y) < data.r && inside(P, x, y)) pts.push([x, y, 2.6 + rnd() * 2.4]) }
    }
    const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: `varying vec3 vWorld; varying vec3 vN; varying float vS; void main(){ vec4 ip = instanceMatrix * vec4(position, 1.0); vec4 wp = modelMatrix * ip; vWorld = wp.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vS = fract(instanceMatrix[3].x * 0.37); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `${COMMON} varying vec3 vWorld; varying vec3 vN; varying float vS;
        void main(){
          float l = 0.45 + 0.55 * max(dot(normalize(vN), normalize(SUN)), 0.0);
          vec3 col = uStyle < 0.5 ? vec3(0.012, 0.026, 0.015) * (0.6 + l)
            : uStyle < 1.5 ? mix(vec3(0.12, 0.26, 0.08), vec3(0.24, 0.40, 0.12), vS) * (0.5 + l)
            : uStyle < 2.5 ? mix(vec3(0.22, 0.62, 0.22), vec3(0.36, 0.74, 0.26), vS) * (0.7 + 0.4 * l)
            : mix(vec3(0.93, 0.92, 0.88), vec3(0.10), dots(gl_FragCoord.xy, 0.25 + 0.5 * (1.0 - l)));
          gl_FragColor = vec4(finish(col, vWorld), 1.0);
        }`,
    }), pts.length)
    const mtx = new THREE.Matrix4()
    pts.forEach(([x, y, sz], i) => { mtx.makeScale(sz, sz * 1.25, sz); mtx.setPosition(x, sz * 1.1, -y); trees.setMatrixAt(i, mtx) })
    trees.frustumCulled = false
    group.add(trees)
  }

  // ── 地标：东方明珠（真实位置；地图数据里只有中间那根筒，球体和斜撑按实际尺寸补上）──
  if (landmarks) {
    const lm = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: `varying vec3 vWorld; varying vec3 vN; varying vec3 vL; void main(){ vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `${COMMON} varying vec3 vWorld; varying vec3 vN; varying vec3 vL;
        void main(){
          // 球面和筒身上一圈圈、一格格的灯
          float a = atan(vL.z, vL.x), g1 = abs(fract(a * 7.0) - 0.5), g2 = abs(fract(vL.y * 0.22) - 0.5);
          float lattice = smoothstep(0.42, 0.5, max(g1, g2));
          float pulse = 0.75 + 0.25 * sin(uTime * 0.8 + vL.y * 0.05);
          vec3 glow = mix(vec3(1.0, 0.36, 0.2), vec3(1.0, 0.84, 0.6), 0.5 + 0.5 * sin(uTime * 0.25 + vL.y * 0.02));
          float rim = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vWorld))), 2.0);
          vec3 col = uStyle < 0.5 ? vec3(0.08, 0.075, 0.08) + glow * (lattice * 0.9 + rim * 0.5) * pulse
            : vec3(0.72, 0.66, 0.66) * (0.5 + 0.5 * max(dot(normalize(vN), normalize(SUN)), 0.0)) * (1.0 - 0.25 * lattice);
          gl_FragColor = vec4(finish(col, vWorld), 1.0);
        }`,
    })
    const OX = 500, OZ = -211
    const add = (geo, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, lm); m.position.set(OX + x, y, OZ + z); m.rotation.set(rx, 0, rz); m.frustumCulled = false; group.add(m) }
    add(new THREE.SphereGeometry(25, 32, 20), 0, 93, 0)                      // 下球
    add(new THREE.SphereGeometry(22.5, 32, 20), 0, 272, 0)                   // 上球
    add(new THREE.SphereGeometry(8, 20, 12), 0, 342, 0)                      // 太空舱
    for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(6, 16, 10), 0, 140 + i * 24, 0)   // 中间的小球
    for (let i = 0; i < 3; i++) {                                            // 三根立柱
      const an = (i / 3) * Math.PI * 2
      add(new THREE.CylinderGeometry(4.5, 4.5, 280, 14), Math.cos(an) * 9, 140, Math.sin(an) * 9)
    }
    for (let i = 0; i < 3; i++) {                                            // 三根斜撑
      const an = (i / 3) * Math.PI * 2 + Math.PI / 3, L = 118, tilt = Math.PI / 3.4
      const m = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, L, 12), lm)
      m.position.set(OX + Math.cos(an) * Math.sin(tilt) * L / 2, Math.cos(tilt) * L / 2, OZ + Math.sin(an) * Math.sin(tilt) * L / 2)
      m.rotation.set(0, -an, 0); m.rotateZ(-tilt); m.frustumCulled = false
      group.add(m)
    }
    add(new THREE.CylinderGeometry(0.6, 2.4, 118, 8), 0, 409, 0)             // 天线，顶高 468 米
  }

  // ── 路线：贴着真实的南京东路的一条朱砂色光带 ──
  const routeU = { ...U, uDraw: { value: 0 }, uLen: { value: 1 } }
  {
    const [P0, P1] = line, L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), dx = (P1[0] - P0[0]) / L, dy = (P1[1] - P0[1]) / L
    const p = [], u = []
    for (const [, flat] of data.rd) {
      for (let i = 0; i + 3 < flat.length; i += 2) {
        const ax = flat[i], ay = flat[i + 1], bx = flat[i + 2], by = flat[i + 3]
        const len = Math.hypot(bx - ax, by - ay); if (len < 0.5) continue
        const mx = (ax + bx) / 2 - P0[0], my = (ay + by) / 2 - P0[1]
        const along = mx * dx + my * dy, off = Math.abs(mx * dy - my * dx)
        if (off > 30 || along < 0 || along > L || Math.abs(((bx - ax) * dx + (by - ay) * dy) / len) < 0.95) continue
        const ta = (ax - P0[0]) * dx + (ay - P0[1]) * dy, tb = (bx - P0[0]) * dx + (by - P0[1]) * dy
        const nx = -(by - ay) / len * 3.2, ny = (bx - ax) / len * 3.2
        p.push(ax + nx, 1.2, -(ay + ny), ax - nx, 1.2, -(ay - ny), bx - nx, 1.2, -(by - ny), ax + nx, 1.2, -(ay + ny), bx - nx, 1.2, -(by - ny), bx + nx, 1.2, -(by + ny))
        u.push(ta, 1, ta, -1, tb, -1, ta, 1, tb, -1, tb, 1)
      }
    }
    routeU.uLen.value = L
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: routeU, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform float uK, uTime, uFog, uDraw, uLen, uStyle; varying vec2 vUv; varying vec3 vWorld;
        void main(){
          float t = vUv.x / uLen, on = step(t, uDraw);
          float core = 1.0 - smoothstep(0.25, 1.0, abs(vUv.y));
          float flow = 0.6 + 0.4 * sin(vUv.x * 0.08 - uTime * 3.0);
          float head = exp(-pow((uDraw - t) * uLen / 40.0, 2.0)) * on;
          float a = core * on * uK * exp(-distance(vWorld, cameraPosition) * uFog * 0.6);
          vec3 c = vec3(1.0, 0.30, 0.16) * (uStyle < 0.5 ? (0.9 * flow + 2.2 * head) : (0.85 + 0.3 * head));
          gl_FragColor = vec4(c * (uStyle < 0.5 ? a : 1.0) * (uStyle < 0.5 ? 1.0 : uK), uStyle < 0.5 ? a : a * 0.95);
        }`,
    }))
    m.frustumCulled = false; m.renderOrder = 5
    group.add(m)
  }

  return {
    group, data, line,
    set k(v) { U.uK.value = v },
    set draw(v) { routeU.uDraw.value = v },
    get style() { return style },
    setStyle: applyStyle,
    tap(x, z, age) { U.uTap.value.set(x, z, age) },
    // 世界坐标 (x, z) 附近最高的楼有多高（场景单位）。镜头用它保持在楼顶之上
    roofAt(wx, wz) {
      group.worldToLocal(tmp.set(wx, group.position.y, wz))
      const a = gi(tmp.x), b = gi(-tmp.z)
      let h = 0
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const x = a + i, y = b + j; if (x >= 0 && y >= 0 && x < GN && y < GN) h = Math.max(h, grid[y * GN + x]) }
      return h * group.scale.x
    },
  }
}
