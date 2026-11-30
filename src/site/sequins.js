// 六边形亮片：一整面会反光的六边形小片，像一块布那样起伏，每一片随着起伏翻动、闪一下。
// 和我们的标志是同一种形状（六边形）。用在两处：
//   · 首页开场：亮片一片片翻亮，拼出标志（代替原来的百分比数字），然后一圈波从中间推出去，把页面露出来
//   · 小游戏页的背景（代替地图）
// 一段片元着色器，整屏一个矩形，很轻。createSequins(canvas, { logo, cells }) → { set({ form, out, dim }), start(), stop() }
const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'
const FRAG = `precision highp float;
uniform vec2 uRes, uPtr; uniform float uTime, uForm, uOut, uDim, uCells, uHasLogo, uHasNrm, uTrailOn; uniform sampler2D uLogo, uNrm; uniform vec3 uTrail[12];
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// 六边形铺满平面：返回（片内坐标, 这一片的编号）
vec4 hex(vec2 p){ const vec2 s = vec2(1.0, 1.7320508); vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5; vec4 h = vec4(p - c.xy * s, p - (c.zw + 0.5) * s); return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, c.xy) : vec4(h.zw, c.zw + 0.5); }
float hd(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
// 这块“布”的高度：几道方向不同的波，加上跟着鼠标的一圈
float H(vec2 c, vec2 m){ return sin(c.x * 0.33 + uTime * 0.9) * 0.5 + sin(dot(c, vec2(0.19, 0.31)) - uTime * 0.7) * 0.6 + sin(dot(c, vec2(-0.27, 0.12)) + uTime * 0.5) * 0.4 + sin(length(c - m) * 0.55 - uTime * 1.8) * 0.5 * exp(-length(c - m) * 0.06); }
void main(){
  float k = uCells / uRes.x;                                    // 一片有多大
  vec2 q = (gl_FragCoord.xy - 0.5 * uRes) * k, m = (uPtr - 0.5 * uRes) * k;
  vec4 hx = hex(q); vec2 c = hx.zw * vec2(1.0, 1.7320508), l = hx.xy; float r = hash(hx.zw);
  // 这一片的朝向：跟着布面的坡度歪
  vec2 g = vec2(H(c + vec2(0.4, 0.0), m) - H(c - vec2(0.4, 0.0), m), H(c + vec2(0.0, 0.4), m) - H(c - vec2(0.0, 0.4), m)) * 1.5;
  vec3 n = normalize(vec3(-g, 1.0));
  // 每一片自己的形状（一圈倒角、各自歪一点）来自 Blender 渲染的法线贴图（scripts/blender/sequins.py）；再叠上布面的起伏
  float gap = 0.0;
  if (uHasNrm > 0.5) { vec3 tn = texture2D(uNrm, fract(q / vec2(8.0, 6.9282032))).rgb; gap = 1.0 - smoothstep(0.2, 0.5, tn.b); vec3 nb = tn * 2.0 - 1.0; n = normalize(vec3(nb.xy * 1.3 - g * 0.8, max(nb.z, 0.05))); }
  // 两盏灯：一盏白的，一盏琥珀色的。正好朝着灯的那几片会亮一下
  float a = pow(max(dot(n, normalize(vec3(0.38, 0.52, 1.0))), 0.0), 26.0), b = pow(max(dot(n, normalize(vec3(-0.5, -0.3, 1.0))), 0.0), 34.0);
  vec3 col = vec3(0.022 + 0.03 * r) + vec3(0.95, 0.96, 1.0) * a * (0.55 + 0.45 * r) + vec3(1.0, 0.72, 0.3) * b * 0.8;
  if (uHasNrm < 0.5) col *= 1.0 + dot(n.xy, l) * 1.6;           // 没有贴图时：片是平的、歪着的，一头亮一头暗
  else col += vec3(0.5, 0.56, 0.66) * 0.09 * pow(max(n.y * 0.5 + 0.5, 0.0), 2.0);   // 倒角朝上的那一圈映着一点天光
  // 标志：落在标志里的片一片片翻成亮的
  float lk = 0.0;
  if (uHasLogo > 0.5) {
    float sz = min(uRes.x, uRes.y) * 0.4 * k; vec2 uv = c / sz + 0.5;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    float mk = texture2D(uLogo, vec2(uv.x, 1.0 - uv.y)).r * inside;
    lk = step(0.5, mk) * smoothstep(r * 0.82, r * 0.82 + 0.12, uForm);
    col = mix(col * (1.0 - 0.55 * uForm), vec3(0.93, 0.92, 0.88) * (0.86 + 0.14 * sin(uTime * 2.4 + r * 6.3)) + vec3(1.0, 0.75, 0.35) * b, lk);
  }
  float edge = uHasNrm > 0.5 ? 1.0 - gap : smoothstep(0.5, 0.44, hd(l));   // 片和片之间留一道缝
  col *= edge * uDim;
  // 退场：一圈波从中间推出去，波到的地方亮片先闪一下，然后翻走
  float d = length(c), R = uOut * (length(uRes) * 0.5 * k + 6.0), al = 1.0;
  if (uOut > 0.0) { float t = d + r * 2.5 - R; al = smoothstep(-0.5, 0.5, t); col += vec3(1.0, 0.86, 0.6) * smoothstep(3.0, 0.0, abs(t)) * edge * 0.9; }
  if (uTrailOn > 0.5) {
    // 鼠标效果：只有鼠标经过的地方才有亮片——它们被“拨”起来、翻一下、反一下光，然后落回去。
    // 这一层是透明的，盖在页面上面：缝里压暗一点，朝着光的那几片亮，其余的几乎看不见。
    float mk = 0.0;
    for (int i = 0; i < 12; i++) { vec2 dd = (gl_FragCoord.xy - uTrail[i].xy) * k; mk += uTrail[i].z * exp(-dot(dd, dd) / 14.0); }
    mk = clamp(mk, 0.0, 1.0);
    float flip = sin(mk * 6.2831 + r * 6.2831) * mk;                                       // 被拨到的片多翻一下
    vec3 n2 = normalize(n + vec3(cos(r * 6.2831), sin(r * 6.2831), 0.0) * flip * 0.9);
    float g1 = pow(max(dot(n2, normalize(vec3(0.38, 0.52, 1.0))), 0.0), 18.0), g2 = pow(max(dot(n2, normalize(vec3(-0.5, -0.3, 1.0))), 0.0), 22.0);
    vec3 glint = vec3(0.95, 0.96, 1.0) * g1 + vec3(1.0, 0.72, 0.3) * g2;
    float dark = (1.0 - edge) * 0.55 + 0.1;
    gl_FragColor = vec4(glint * mk * edge * 0.85, dark * mk * smoothstep(0.0, 0.35, mk));
    return;
  }
  gl_FragColor = vec4(col * al, al);
}`
export function createSequins(canvas, { logo = null, cells = 60, dim = 1, trail = false } = {}) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' })
  if (!gl) return null
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s }
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const U = Object.fromEntries(['uRes', 'uPtr', 'uTime', 'uForm', 'uOut', 'uDim', 'uCells', 'uHasLogo', 'uLogo', 'uHasNrm', 'uNrm', 'uTrailOn', 'uTrail'].map((n) => [n, gl.getUniformLocation(prog, n)]))
  let hasLogo = 0, hasNrm = 0
  const tex = (unit, src, flip, done) => { const t = gl.createTexture(), img = new Image(); img.onload = () => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); done() }; img.src = src }
  tex(1, '/assets/fx/hex-normal.png', true, () => { hasNrm = 1 })
  if (logo) tex(0, logo, false, () => { hasLogo = 1 })
  const st = { form: 0, out: 0, dim }, ptr = [-9999, -9999]
  let pr = 1, running = false, t0 = performance.now()
  // 鼠标走过的痕迹：最近的 12 个点，各自慢慢淡掉；移动得越快，痕迹越强
  const tr = new Float32Array(36); let ti = 0, lx = 0, ly = 0, energy = 0
  window.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(); ptr[0] = (e.clientX - r.left) * pr; ptr[1] = (r.height - (e.clientY - r.top)) * pr
    if (!trail || e.pointerType === 'touch') return
    const d = Math.hypot(e.clientX - lx, e.clientY - ly)
    if (d > 26) { lx = e.clientX; ly = e.clientY; tr.set([ptr[0], ptr[1], Math.min(1, 0.35 + d / 160)], ti * 3); ti = (ti + 1) % 12; energy = 1; if (!running && !api.dead) api.start() }
  }, { passive: true })
  function frame(now) {
    if (!running) return
    requestAnimationFrame(frame)
    pr = Math.min(window.devicePixelRatio || 1, 1.5)
    const w = Math.round(canvas.clientWidth * pr), h = Math.round(canvas.clientHeight * pr)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h) }
    gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uPtr, ptr[0], ptr[1]); gl.uniform1f(U.uTime, (now - t0) / 1000)
    gl.uniform1f(U.uForm, st.form); gl.uniform1f(U.uOut, st.out); gl.uniform1f(U.uDim, st.dim); gl.uniform1f(U.uHasLogo, hasLogo); gl.uniform1i(U.uLogo, 0); gl.uniform1f(U.uHasNrm, hasNrm); gl.uniform1i(U.uNrm, 1)
    gl.uniform1f(U.uCells, w < 900 * pr ? cells * 0.6 : cells)       // 窄屏上片大一些
    gl.uniform1f(U.uTrailOn, trail ? 1 : 0)
    if (trail) { energy = 0; for (let i = 0; i < 12; i++) { tr[i * 3 + 2] *= 0.955; energy = Math.max(energy, tr[i * 3 + 2]) } gl.uniform3fv(U.uTrail, tr); if (energy < 0.02) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); running = false; return } }   // 没有痕迹了就停下，不白画
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  const api = { set(v) { Object.assign(st, v) }, start() { if (!running) { running = true; requestAnimationFrame(frame) } }, stop() { running = false } }
  if (!trail) api.start()
  document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else if (!api.dead) api.start() })
  return api
}

// 全站的鼠标效果：一层透明的画布盖在页面最上面，鼠标经过的地方翻起一片六边形亮片。只在有鼠标的设备上开。
export function initSequinTrail() {
  if (matchMedia('(pointer: coarse)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches || document.getElementById('seqtrail')) return
  const cv = document.createElement('canvas'); cv.id = 'seqtrail'; cv.setAttribute('aria-hidden', 'true')
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:60;pointer-events:none'
  document.body.appendChild(cv)
  try { if (!createSequins(cv, { cells: 54, trail: true })) cv.remove() } catch (e) { cv.remove() }
}
