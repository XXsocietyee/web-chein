// 首页开场：标志被“装”出来——一条条横向的切片从两边滑进来、对齐成标志，红和琥珀两层错位慢慢合拢，
// 一道扫描光扫过，标志的轮廓一圈圈往外放。加载到多少，切片就对齐到多少（不显示数字）。
// 好了以后镜头从标志的笔画里穿过去：画面被纸白色填满，一闪，露出后面的太空。
// createBoot(canvas, logoUrl) → { set({ form, out }), stop() }
const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'
const FRAG = `precision highp float;
uniform vec2 uRes; uniform float uTime, uForm, uOut, uHas; uniform sampler2D uLogo;
float hash(float n){ return fract(sin(n * 91.345) * 47453.5453); }
float raw(vec2 q){ vec2 t = q + 0.5; if (t.x < 0.0 || t.x > 1.0 || t.y < 0.0 || t.y > 1.0) return 0.0; return texture2D(uLogo, vec2(t.x, 1.0 - t.y)).r; }
float logo(vec2 q){ return smoothstep(0.42, 0.58, raw(q)); }
float outline(vec2 q){ float m = raw(q); return (1.0 - smoothstep(0.0, 0.16, abs(m - 0.5))) * step(0.02, m); }
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  const vec2 FOCUS = vec2(0.059, -0.102);                         // 笔画最厚的一点：退场时从这里穿过去
  float zoom = 1.0 + pow(uOut, 3.0) * 60.0;
  vec2 q = p / (0.3 * zoom) + FOCUS * (1.0 - 1.0 / zoom);
  // 横向切片：每一条有自己的到位时间，从左或从右滑进来
  float band = floor((q.y + 0.5) * 46.0), r = hash(band);
  float lock = smoothstep(r * 0.72, r * 0.72 + 0.28, uForm), e = 1.0 - lock;
  float dx = e * e * (r > 0.5 ? 1.0 : -1.0) * (0.5 + 1.6 * hash(band + 3.0));
  float split = 0.05 * (1.0 - smoothstep(0.55, 1.0, uForm)) + 0.003 * sin(uTime * 3.0 + band);
  float a = logo(q + vec2(dx, 0.0)), aR = logo(q + vec2(dx + split, 0.0)), aB = logo(q + vec2(dx - split, 0.0));
  vec3 paper = vec3(0.945, 0.93, 0.89);
  vec3 col = paper * a + vec3(1.0, 0.35, 0.21) * max(aR - a, 0.0) + vec3(1.0, 0.78, 0.34) * max(aB - a, 0.0);
  // 还没到位的切片上有细细的扫描纹
  col *= 1.0 - 0.35 * e * step(0.5, fract(gl_FragCoord.y * 0.5));
  // 轮廓一圈圈往外放（琥珀色），越往外越淡
  for (int i = 0; i < 4; i++) { float ph = fract(uTime * 0.22 + float(i) * 0.25), s = 1.0 + ph * 1.9; col += vec3(1.0, 0.78, 0.34) * outline(q / s) * (1.0 - ph) * (1.0 - ph) * 0.42 * uForm * (1.0 - uOut); }
  // 一道竖着的扫描光
  float sx = fract(uTime * 0.33) * 2.2 - 1.1; col += paper * a * exp(-pow((q.x - sx) * 16.0, 2.0)) * 0.5;
  // 标志下面一条细线：加载到多少就画多长
  float ln = step(abs(q.y + 0.72), 0.0022) * step(abs(q.x), 0.5 * uForm) * (1.0 - uOut); col += paper * ln * 0.9;
  col += vec3(1.0, 0.35, 0.21) * step(abs(q.y + 0.72), 0.006) * step(abs(abs(q.x) - 0.5 * uForm), 0.004) * (1.0 - uOut);
  if (uHas < 0.5) col = vec3(0.0);
  float al = 1.0 - smoothstep(0.6, 1.0, uOut);                    // 穿过去以后整层淡掉
  gl_FragColor = vec4(col * al, al);
}`
export function createBoot(canvas, logoUrl) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) return null
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s }
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const U = Object.fromEntries(['uRes', 'uTime', 'uForm', 'uOut', 'uHas', 'uLogo'].map((n) => [n, gl.getUniformLocation(prog, n)]))
  let has = 0
  const img = new Image()
  img.onload = () => { gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); has = 1 }
  img.src = logoUrl
  const st = { form: 0, out: 0 }
  let running = true
  const t0 = performance.now()
  function frame(now) {
    if (!running) return
    requestAnimationFrame(frame)
    const pr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * pr), h = Math.round(canvas.clientHeight * pr)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h) }
    gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uTime, (now - t0) / 1000); gl.uniform1f(U.uForm, st.form); gl.uniform1f(U.uOut, st.out); gl.uniform1f(U.uHas, has); gl.uniform1i(U.uLogo, 0)
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  requestAnimationFrame(frame)
  return { set(v) { Object.assign(st, v) }, stop() { running = false }, get ready() { return has === 1 } }
}
