// 合作页的背景：悬在云海上的城。不是建模，是一张真实的夜景照片（香港中环，Alexkom000 摄，CC BY 4.0）：
// 照片先处理成“黑底上的光”（scripts/sky/cut-skyline.py），这里把它当成一座岛的上半截，
// 下面接一块程序生成的岩体，脚下是流动的云海；远处还有两座小一些的岛，用的是同一张照片的不同段落。
// 页面往下滚，镜头慢慢推近、岛和云错开；鼠标带一点视差。一个全屏三角形 + 一段片元着色器，不依赖 three。
const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`
const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes, uMouse;
uniform float uTime, uP, uDim, uShift, uTexH;      // uTexH：照片真实的高宽比（贴图被压成了 2:1）
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return v; }
float fbm3(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.1 + vec2(5.3, 1.7); a *= 0.5; } return v; }

// 一座岛。c：岛的基线中点；w：宽；u0–u1：用照片的哪一段；haze：0 近 1 远；seed：岩体的样子
// 返回：rgb 是它发的光，a 是它挡住背后多少
vec4 island(vec2 p, vec2 c, float w, float u0, float u1, float haze, float seed, out float glow) {
  vec2 q = (p - c) / w;
  float hc = uTexH * (u1 - u0);                     // 城的高度（以岛宽为 1）
  vec3 light = vec3(0.0); float solid = 0.0; glow = 0.0;
  float edge = smoothstep(0.5, 0.4, abs(q.x));      // 两头淡掉
  if (q.y >= 0.0 && q.y < hc && abs(q.x) < 0.5) {
    vec2 uv = vec2(u0 + (q.x + 0.5) * (u1 - u0), q.y / hc);
    vec3 t = texture2D(uTex, uv).rgb;
    vec3 soft = texture2D(uTex, uv, 5.0).rgb;       // 模糊的一份：楼群的大轮廓，用来挡住背后的星和云
    light = t * edge;
    // 挡住背后多少：看模糊后的亮度（楼群的大轮廓），靠近基线的地方更实；两头一样淡掉，不留方框
    float body = smoothstep(0.015, 0.11, dot(soft, vec3(0.4)));
    solid = max(body, smoothstep(0.3, 0.0, q.y / hc) * 0.92 * smoothstep(0.0, 0.05, dot(texture2D(uTex, vec2(uv.x, 0.06), 6.0).rgb, vec3(0.4)))) * edge;
  }
  // 岩体：从基线往下收窄成一个倒着的山；轮廓用噪声咬出缺口，两侧各挂一块小的；有几道细细的水雾往下落
  if (q.y < 0.0) {
    float d = -q.y, D = 0.25 + 0.07 * seed;
    float k = clamp(d / D, 0.0, 1.0);
    float n = fbm(vec2(q.x * 5.0 + seed * 31.0, d * 6.0));
    float n2 = fbm3(vec2(q.x * 19.0 + seed * 7.0, d * 21.0));
    float big = 0.47 * (1.0 - pow(k, 0.55)) * (0.72 + 0.56 * n);
    float lobeL = 0.13 * (1.0 - pow(clamp(d / (D * 0.5), 0.0, 1.0), 0.8)) * (0.7 + 0.6 * n);
    float lobeR = 0.16 * (1.0 - pow(clamp(d / (D * 0.62), 0.0, 1.0), 0.7)) * (0.7 + 0.6 * n);
    float skew = (noise(vec2(seed * 3.0, d * 5.0)) - 0.5) * 0.1 * k;
    float e = 0.003;
    float dist = min(min(abs(q.x - skew) - big, abs(q.x + 0.3) - lobeL), abs(q.x - 0.29) - lobeR) + (n2 - 0.5) * 0.03;   // 边缘毛糙
    float rock = smoothstep(e, -e, dist) * step(d, D);
    // 明暗：左上来的冷光照亮朝左的坡面和靠近边缘的地方；一道道岩层；顶上一圈被城里的灯染成暖色
    float slope = fbm(vec2(q.x * 5.0 + seed * 31.0 - 0.02, d * 6.0 + 0.02)) - n;
    float lit = clamp(0.5 + slope * 14.0, 0.0, 1.0);
    float strata = 0.5 + 0.5 * sin(d * 190.0 + n * 12.0 + n2 * 3.0);
    vec3 rc = mix(vec3(0.034, 0.044, 0.06), vec3(0.2, 0.26, 0.34), lit * (0.3 + 0.7 * n2)) * (0.7 + 0.4 * strata);
    rc *= 1.0 - 0.42 * smoothstep(0.0, 0.5, q.x + 0.1);                       // 背着月光的右半边暗一些
    rc += vec3(0.05, 0.075, 0.11) * smoothstep(-0.03, 0.0, dist) * step(0.0, q.x - skew);   // 暗的那一侧，轮廓上留一线反光
    rc += vec3(0.62, 0.4, 0.17) * exp(-d * 34.0) * (0.5 + 0.5 * n2);          // 城脚的暖光
    vec2 cell = floor(vec2(q.x * 64.0 + n * 3.0, d * 64.0)); float h = hash(cell + seed * 7.0);
    vec2 cf = fract(vec2(q.x * 64.0 + n * 3.0, d * 64.0)) - 0.5;
    float lamp = step(0.955, h) * smoothstep(0.24, 0.05, length(cf)) * smoothstep(D * 0.42, 0.0, d) * smoothstep(0.0, 0.006, d);
    rc += mix(vec3(1.0, 0.78, 0.34), vec3(1.0, 0.35, 0.21), step(0.72, hash(cell + 3.0))) * lamp * 1.5 * (0.55 + 0.45 * sin(uTime * (1.0 + h * 3.0) + h * 40.0));
    light = mix(light, rc, rock); solid = max(solid, rock);
    // 水雾：从岛沿上落下去，越往下越散
    for (int i = 0; i < 3; i++) {
      float fx = -0.36 + float(i) * 0.33 + 0.05 * sin(seed * 9.0 + float(i) * 2.1);
      float wdt = 0.003 + d * 0.07;
      float fall = smoothstep(wdt, 0.0, abs(q.x - fx + sin(d * 30.0 + float(i)) * 0.004)) * smoothstep(0.0, 0.02, d) * smoothstep(D * 1.5, D * 0.2, d);
      float flow = 0.55 + 0.45 * noise(vec2(q.x * 90.0, d * 26.0 - uTime * 1.6 + float(i) * 7.0));
      light += vec3(0.42, 0.5, 0.6) * fall * flow * 0.26 * (1.0 - rock * 0.8);
    }
  }
  // 远的岛：暗一些、偏蓝，像隔着空气
  float lum = dot(light, vec3(0.3, 0.5, 0.2));
  light = mix(light, vec3(0.45, 0.6, 0.8) * lum * 1.1, haze * 0.55) * (1.0 - haze * 0.42);
  // 城脚下一团光晕，照在云上
  vec2 g = (p - c) / w; glow = exp(-dot(g * vec2(2.2, 7.0), g * vec2(2.2, 7.0))) * (1.0 - haze * 0.6);
  return vec4(light, solid);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float wide = clamp(aspect / 1.55, 0.55, 1.25);                 // 窄屏：整幅画面缩一点，岛还在画面里
  p /= wide;
  float t = uTime;
  vec2 m = uMouse;
  float push = uP;                                               // 0–1：往下滚，镜头推近

  // 夜空：上面深，靠近地平线一带微微发亮；星星
  vec3 col = mix(vec3(0.014, 0.02, 0.034), vec3(0.045, 0.07, 0.115), smoothstep(0.55, -0.25, p.y));
  vec2 sp = (p + m * 0.01) * 90.0; vec2 si = floor(sp); float sh = hash(si);
  float star = step(0.985, sh) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5)) * (0.5 + 0.5 * sin(t * (0.6 + sh * 2.0) + sh * 60.0));
  col += vec3(0.8, 0.86, 1.0) * star * 0.5 * smoothstep(-0.1, 0.4, p.y);

  // 左上方一团很淡的月光，云朝着它的一面亮
  vec2 moon = vec2(-0.62, 0.52);
  col += vec3(0.06, 0.08, 0.12) * exp(-length(p - moon) * 2.6);
  // 远处的云带（在岛的后面）
  float farC = fbm(vec2(p.x * 1.4 + t * 0.006 + m.x * 0.02, p.y * 3.4 + 3.0));
  col += vec3(0.06, 0.085, 0.13) * smoothstep(0.42, 0.8, farC) * smoothstep(0.5, -0.15, p.y);

  float zoom = 1.0 + 0.22 * push;
  vec2 pz = p / zoom;
  float gl = 0.0, g1;
  // 两座远岛（先画，在主岛后面）
  vec2 cB = vec2(0.6 + uShift * 0.06, 0.3 - push * 0.05 + sin(t * 0.21 + 2.0) * 0.006) - m * 0.022;
  vec4 iB = island(pz, cB, 0.24, 0.03, 0.42, 0.7, 0.3, g1); col = col * (1.0 - iB.a) + iB.rgb; gl += g1 * 0.3;
  vec2 cA = vec2(-0.56 + uShift * 0.12, 0.2 - push * 0.09 + sin(t * 0.17 + 5.0) * 0.008) - m * 0.036;
  vec4 iA = island(pz, cA, 0.38, 0.55, 0.97, 0.5, 0.8, g1); col = col * (1.0 - iA.a) + iA.rgb; gl += g1 * 0.55;
  // 中间一层云，隔在远岛和主岛之间
  vec2 mp = vec2(p.x * 2.0 - t * 0.012 + m.x * 0.05, p.y * 4.5 - push * 0.6 + 7.0);
  float mid = fbm(mp), midL = clamp((mid - fbm(mp + vec2(0.16, -0.2))) * 4.0 + 0.4, 0.0, 1.0);
  float midK = smoothstep(0.55, 0.85, mid) * smoothstep(0.1, -0.3, p.y) * 0.6;
  col = mix(col, mix(vec3(0.05, 0.068, 0.1), vec3(0.26, 0.32, 0.4), midL), midK);
  // 主岛
  vec2 cM = vec2(0.08 + uShift * 0.2, 0.03 - push * 0.1 + sin(t * 0.13) * 0.007) - m * 0.06;
  vec4 iM = island(pz, cM, 1.02, 0.0, 1.0, 0.0, 0.55, g1); col = col * (1.0 - iM.a) + iM.rgb; gl += g1;

  // 云海：一团一团的，越往下越厚；朝月亮的一面亮，岛底下那一片被城里的灯染成暖色。两层，快慢不同
  vec2 cp = vec2(p.x + m.x * 0.09, p.y + push * 0.2 + m.y * 0.03);
  vec2 q1 = vec2(cp.x * 1.5 + t * 0.018, cp.y * 3.4 + 1.3), q2 = vec2(cp.x * 2.9 - t * 0.03 + 40.0, cp.y * 6.2);
  float c1 = fbm(q1), c2 = fbm(q2);
  float body = c1 * 0.7 + c2 * 0.38;
  float level = smoothstep(-0.26, -0.58, cp.y);
  float sea = smoothstep(0.5, 0.74, body + level * 0.7) * smoothstep(-0.16, -0.34, cp.y);
  float shade = clamp((body - (fbm(q1 + vec2(0.1, -0.17)) * 0.7 + fbm3(q2 + vec2(0.2, -0.34)) * 0.38)) * 5.0 + 0.45, 0.0, 1.0);
  vec3 seaCol = mix(vec3(0.04, 0.055, 0.085), vec3(0.42, 0.5, 0.62), shade * (0.45 + 0.55 * smoothstep(0.45, 0.9, body)));
  seaCol += vec3(0.5, 0.34, 0.16) * gl * (0.3 + 0.6 * c2);
  seaCol *= 1.0 - 0.5 * smoothstep(-0.3, -0.62, cp.y);                    // 最底下暗下去，文字和按钮压在上面
  col = mix(col, seaCol, sea);
  // 近处飘过去的几缕（在最前面）
  float wisp = fbm3(vec2(p.x * 1.1 + t * 0.045 + m.x * 0.16, p.y * 2.6 + 11.0 - push * 0.9));
  col = mix(col, vec3(0.13, 0.16, 0.21), smoothstep(0.55, 0.9, wisp) * 0.34 * smoothstep(0.4, -0.3, p.y));

  // 收尾：暗角、一点颗粒、按页面的需要压暗
  col *= 1.0 - 0.38 * dot(uv - 0.5, uv - 0.5) * 2.2;
  col += (hash(gl_FragCoord.xy + fract(t) * 91.0) - 0.5) * 0.012;
  col = mix(col, vec3(0.016, 0.022, 0.03), uDim * 0.82);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`

export function createSkyFloat(canvas, { src = '/assets/sky/hk-central-night.webp', texH = 0.3877, reduced = false, onReady = () => {} } = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const sh = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[sky]', gl.getShaderInfoLog(s)); return null } return s }
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG)
  if (!vs || !fs) return null
  const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('[sky]', gl.getProgramInfoLog(prog)); return null }
  gl.useProgram(prog)
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const U = {}; for (const n of ['uTex', 'uRes', 'uMouse', 'uTime', 'uP', 'uDim', 'uShift', 'uTexH']) U[n] = gl.getUniformLocation(prog, n)
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
  let ready = false
  const img = new Image()
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
    let source = img
    if (img.width > max) { const c = document.createElement('canvas'); c.width = max; c.height = Math.round(max / 2); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); source = c }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4)
    ready = true; onReady()
  }
  img.src = src
  const st = { p: 0, pT: 0, dim: 0, dimT: 0, shift: 0, shiftT: 0, mx: 0, my: 0, mxT: 0, myT: 0 }
  window.addEventListener('pointermove', (e) => { st.mxT = e.clientX / window.innerWidth - 0.5; st.myT = 0.5 - e.clientY / window.innerHeight }, { passive: true })
  let on = true, t0 = performance.now(), time = 0, last = t0
  document.addEventListener('visibilitychange', () => { on = !document.hidden; last = performance.now() })
  function frame(now) {
    requestAnimationFrame(frame)
    if (!on || !ready) return
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    if (!reduced) time += dt
    const k = reduced ? 1 : 1 - Math.exp(-dt * 5)
    st.p += (st.pT - st.p) * k; st.dim += (st.dimT - st.dim) * k; st.shift += (st.shiftT - st.shift) * (reduced ? 1 : 1 - Math.exp(-dt * 2.2))
    st.mx += (st.mxT - st.mx) * (1 - Math.exp(-dt * 3)); st.my += (st.myT - st.my) * (1 - Math.exp(-dt * 3))
    const pr = Math.min(window.devicePixelRatio || 1, 1.5), w = Math.round(canvas.clientWidth * pr), h = Math.round(canvas.clientHeight * pr)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    gl.viewport(0, 0, w, h)
    gl.uniform1i(U.uTex, 0); gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uMouse, st.mx, st.my)
    gl.uniform1f(U.uTime, time + 20); gl.uniform1f(U.uP, st.p); gl.uniform1f(U.uDim, st.dim); gl.uniform1f(U.uShift, st.shift); gl.uniform1f(U.uTexH, texH)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  requestAnimationFrame(frame)
  return { set({ p = 0, dim = 0, shift = 0 }) { st.pT = p; st.dimT = dim; st.shiftT = shift } }
}
