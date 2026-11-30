// 内页的背景：一张真实的城市地图，按页面换一种“读法”。
// 地图是用公开数据预先画好的图片（scripts/maps/），页面上可以切换两种画法：
//   plan  平面图：黑白，建筑轮廓 + 道路，没有路名
//   earth 实景：彩色卫星影像，楼和山有真实的起伏（在着色器里按高度图立起来）
// 读法（mode）：0 城市定向（真实道路上的一条路线）1 自由探索（店铺一家家亮）2 城市大富翁（街区被两队占领）
//             3 迷雾探索（走过的地方才露出来）4 IP 入城（另一个世界从几个点渗进来）5 构建（街区一片一片建起来）6 合作（点与点连起来）
// 滚动推进 prog；鼠标是一束光，移动时留下水波，点击时从落点荡开一圈。

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`

const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D tA, tB, tEarthA, tEarthB, tHeight, tData, tBlocks;
uniform vec2 uRes, uCamA, uCamB;
uniform float uTime, uMix, uEarth, uRelief, uMode, uProg, uOvK, uTilt, uDim, uShift, uSpan;
uniform float uReadyA, uReadyB, uReadyEA, uReadyEB, uReadyH, uReadyD;
uniform int uOvLayer;
uniform vec3 uPtr, uClick;
uniform vec3 uTrail[8];
uniform vec2 uRoute[40]; uniform float uCum[40]; uniform int uRouteN; uniform float uRouteLen;
uniform float uStopAt[6]; uniform int uStopN;
uniform vec3 uPois[40]; uniform int uPoiN;
uniform vec4 uLinks[40]; uniform int uLinkN;
uniform vec2 uPortals[3];

const vec3 LAMP = vec3(1.0, 0.35, 0.21);     // 朱砂红
const vec3 AMBER = vec3(1.0, 0.78, 0.34);    // 灯黄
const vec3 JADE = vec3(0.31, 0.84, 0.66);    // 玉绿
const vec3 PAPER = vec3(0.95, 0.93, 0.89);
const float MAP_M = 6000.0;                  // 一张地图的边长（米）
const float EXAG = 1.6;                      // 起伏夸张一点，斜着看才读得出来

float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
float ring(float d, float r, float w){ return 1. - smoothstep(0., w, abs(d - r)); }

// 镜头：tilt 0 正俯视，1 斜着看向远处。目标点在原点
void cam(vec2 uv, out vec3 ro, out vec3 rd){
  float phi = mix(1.5708, 0.62, uTilt);
  float s = sin(phi), c = cos(phi), D = mix(11.5, 7.5, uTilt);
  ro = vec3(0., D * s, -D * c);
  vec3 fw = vec3(0., -s, c), up = vec3(0., c, s);
  rd = normalize(fw * 1.6 + vec3(uv.x, 0., 0.) + up * uv.y);
}
vec2 toMap(vec2 xz){ return vec2(xz.x, -xz.y) * (uSpan / 7.19); }   // 正俯视时一屏高 = uSpan 张地图
float inside(vec2 m){ vec2 e = min(m, 1. - m); return smoothstep(0., 0.02, min(e.x, e.y)); }
vec3 gTap = vec3(0.);   // 点击落点（地图坐标）和当前的“散开”幅度
// 高度图 → 世界单位的高度。R 地形（每级 2 米），G 楼高（米）
float heightAt(vec2 m){
  vec2 h = texture(tHeight, m).rg;
  if (uMode > 4.5 && uMode < 5.5) {                       // 构建：街区“建”到了，楼才立起来
    vec3 b = texture(tBlocks, m).rgb;
    h.g *= mix(1., smoothstep(b.r, b.r + 0.06, uProg * 1.12 + 0.03), step(0.5, b.b));
  }
  h.g *= 1. + gTap.z * 1.3 * exp(-dot(m - gTap.xy, m - gTap.xy) / 0.0012);
  return (h.r * 510. + h.g * 255.) * (7.19 / (uSpan * MAP_M)) * EXAG * uRelief * inside(m);
}

// 到路线的距离，和该处沿路线走了多远
vec2 route(vec2 m){
  float dmin = 1e9, at = 0.;
  for (int i = 0; i < 39; i++){
    if (i >= uRouteN - 1) break;
    vec2 a = uRoute[i], b = uRoute[i + 1], pa = m - a, ba = b - a;
    float L2 = max(dot(ba, ba), 1e-9), h = clamp(dot(pa, ba) / L2, 0., 1.), d = length(pa - ba * h);
    if (d < dmin){ dmin = d; at = uCum[i] + h * (uCum[i + 1] - uCum[i]); }
  }
  return vec2(dmin, at);
}
vec2 routeAt(float len){
  for (int i = 0; i < 39; i++){
    if (i >= uRouteN - 1) break;
    if (len <= uCum[i + 1]) return mix(uRoute[i], uRoute[i + 1], (len - uCum[i]) / max(uCum[i + 1] - uCum[i], 1e-9));
  }
  return uRoute[uRouteN - 1];
}

void overlay(inout vec3 col, vec2 m, float px, float spot, float base){
  float k = uOvK;
  if (k < 0.002) return;
  if (uMode < 0.5) {
    // 城市定向：沿真实的街道，一站一站点亮
    vec2 r = route(m);
    float walked = uProg * uRouteLen;
    float done = step(r.y, walked);
    float core = 1. - smoothstep(0.0011, 0.0019 + px, r.x);
    col = mix(col, LAMP * 1.2, k * core * done * 0.9);
    col += k * LAMP * exp(-r.x * 420.) * 0.45 * done;
    col += k * PAPER * core * 0.42 * step(0.5, fract(r.y * 190.)) * (1. - done);
    float hd = length(m - routeAt(walked));
    col += k * vec3(1.0, 0.86, 0.78) * (exp(-hd * hd * 90000.) * 2.2 + exp(-hd * 130.) * 0.35);
    for (int i = 0; i < 6; i++){
      if (i >= uStopN) break;
      float d = length(m - routeAt(uStopAt[i]));
      float lit = step(uStopAt[i], walked + 1e-4);
      float pulse = 0.5 + 0.5 * sin(uTime * 2.4 - float(i));
      col += k * mix(PAPER * 0.55, LAMP * 1.7, lit) * ring(d, 0.0075, 0.0012 + px);
      col += k * LAMP * lit * (exp(-d * d * 60000.) * 1.6 + ring(d, 0.012 + 0.004 * pulse, 0.0009 + px) * 0.5);
    }
  } else if (uMode < 1.5) {
    // 自由探索：没有路线，店一家一家亮起来
    for (int i = 0; i < 40; i++){
      if (i >= uPoiN) break;
      vec3 p = uPois[i];
      float d = length(m - p.xy);
      if (d > 0.03) continue;
      float kk = clamp((uProg * 1.08 + spot * 0.9 - p.z) / 0.07, 0., 1.);
      float lit = step(0.001, kk);
      col += k * mix(PAPER * 0.5 * ring(d, 0.0034, 0.0009 + px), AMBER * ((1. - smoothstep(0.0028, 0.004 + px, d)) * 1.7 + exp(-d * 260.) * 0.55), lit);
      col += k * AMBER * ring(d, 0.004 + 0.016 * kk, 0.0012 + px) * (1. - kk) * lit * 1.2;
    }
  } else if (uMode < 2.5) {
    // 城市大富翁：两支队伍从各自的据点往外，一个街区一个街区地占
    vec3 b = texture(tBlocks, m).rgb;
    float lim = uProg * 1.05 + 0.04;
    float owned = step(b.r, lim) * step(0.5, b.b) * uReadyD;
    vec3 tc = mix(LAMP, JADE, step(0.5, b.g));
    float fresh = 1. - clamp((lim - b.r) / 0.07, 0., 1.);
    col = mix(col, col * 0.55 + tc * (0.16 + base * 1.1 + 0.3 * fresh * (0.6 + 0.4 * sin(uTime * 3.))), owned * k);
  } else if (uMode < 3.5) {
    // 迷雾探索：地图盖着雾，走过的地方才露出来
    vec2 r = route(m);
    float walked = uProg * uRouteLen;
    float dr = mix(9., r.x, step(r.y, walked));
    dr = min(dr, length(m - routeAt(walked)));
    float n = fbm(m * 26. + vec2(uTime * 0.03, -uTime * 0.02));
    float clearK = 1. - smoothstep(0.02, 0.075, dr + (n - 0.5) * 0.05);
    clearK = max(clearK, smoothstep(0.25, 0.9, spot));
    float fog = fbm(m * 44. + vec2(-uTime * 0.05, uTime * 0.03) + n);
    vec3 fogCol = mix(vec3(0.060, 0.064, 0.068), vec3(0.30, 0.32, 0.33), uEarth) * (0.35 + fog);
    col = mix(col, mix(fogCol, col * 1.2, clearK), k);
    col += k * PAPER * clearK * (1. - clearK) * 0.5;
    float hd = length(m - routeAt(walked));
    col += k * PAPER * (exp(-hd * hd * 90000.) * 2. + ring(hd, 0.012 + 0.003 * sin(uTime * 2.), 0.0009 + px) * 0.6);
  } else if (uMode < 4.5) {
    // IP 入城：另一个世界从三个点渗进街道——圈里的地图整张反过来
    float inK = 0., rimK = 0.;
    for (int i = 0; i < 3; i++){
      float rad = clamp(uProg * 1.5 - float(i) * 0.22, 0., 1.) * 0.105 + 0.012;
      float d = length(m - uPortals[i]) + (vn(m * 90. + uTime * 0.12) - 0.5) * 0.012;
      inK = max(inK, 1. - smoothstep(rad - 0.002, rad, d));
      rimK = max(rimK, ring(d, rad, 0.0016 + px));
    }
    vec3 other = mix(vec3(0.93, 0.91, 0.86), LAMP, 0.16) * (1. - base * 0.92);
    col = mix(col, other, inK * k * 0.92);
    col += k * rimK * vec3(1.0, 0.8, 0.72) * 1.3;
  } else if (uMode < 5.5) {
    // 构建：一开始只有图纸上的线；街区从两个起点往外，一片一片“建”出来（没有横穿画面的线）
    vec3 d = texture(tData, m).rgb * uReadyD;
    vec3 b = texture(tBlocks, m).rgb;
    float lim = uProg * 1.12 + 0.03;
    float valid = step(0.5, b.b);
    float built = mix(1., smoothstep(b.r, b.r + 0.04, lim), valid);              // 路和水一直在；街区按先后出现
    vec2 gg = abs(fract(m * 120.) - 0.5);
    float grid = 1. - smoothstep(0.0, 0.04 + px * 240., min(gg.x, gg.y));
    vec3 draft = vec3(texture(tA, m).r) * 0.34 + PAPER * grid * 0.025;            // 还没建的地方：一张压暗的黑白图纸
    col = mix(col, mix(draft, col * 1.1, built), k);
    float fresh = valid * (1. - clamp(abs(lim - b.r) / 0.035, 0., 1.));
    col += k * PAPER * fresh * (0.10 + d.g * 0.5);                               // 刚建好的一片亮一下
  } else {
    // 合作：真实的店铺是节点，一条条连起来
    for (int i = 0; i < 40; i++){
      if (i >= uLinkN) break;
      vec4 L = uLinks[i];
      vec2 pa = m - L.xy, ba = L.zw - L.xy;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0., 1.), d = length(pa - ba * h);
      if (d > 0.02) continue;
      float on = step(float(i) / float(uLinkN), uProg * 1.15);
      vec3 lc = mix(LAMP, AMBER, h);
      float pulse = exp(-pow(abs(fract(h - uTime * 0.35 - float(i) * 0.37) - 0.5), 2.) * 90.);
      col += k * on * lc * ((1. - smoothstep(0.0007, 0.0015 + px, d)) * (0.55 + 1.6 * pulse) + exp(-d * 420.) * 0.14);
    }
    for (int i = 0; i < 30; i++){
      if (i >= uPoiN) break;
      float d = length(m - uPois[i].xy);
      if (d > 0.02) continue;
      float on = step(uPois[i].z, uProg * 1.3 + 0.12);
      vec3 nc = mix(LAMP, AMBER, step(0.5, fract(float(i) * 0.618)));
      col += k * mix(PAPER * 0.4 * ring(d, 0.0036, 0.0009 + px), nc * ((1. - smoothstep(0.0034, 0.0044 + px, d)) * 1.6 + ring(d, 0.009, 0.0009 + px) * 0.7 + exp(-d * 200.) * 0.3), on);
    }
  }
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec2 suv = uv;
  // 鼠标划过留下的水波：把画面往外推一点
  for (int i = 0; i < 8; i++){
    vec3 tr = uTrail[i];
    if (tr.z < 0.) continue;
    vec2 d = uv - tr.xy; float r = length(d) + 1e-4;
    float w = sin(r * 46. - tr.z * 10.) * exp(-r * 6.5) * exp(-tr.z * 2.4) * smoothstep(0., 0.12, tr.z);
    uv += d / r * w * 0.011;
  }
  // 点击：从落点荡开的一圈，把画面顶一下
  if (uClick.z >= 0.) {
    // 落点周围的地图往外散开一点，再收拢回来（带一点回弹）
    vec2 d = suv - uClick.xy; float r = length(d);
    float ct = uClick.z;
    float amp = sin(min(ct / 1.1, 1.) * 3.14159) * exp(-ct * 0.9) * (1. + 0.25 * sin(ct * 9.) * exp(-ct * 3.));
    uv -= d * amp * exp(-r * r / 0.06) * 0.2;
    vec3 cro, crd; cam(vec2(uClick.x - uShift, uClick.y), cro, crd);
    if (crd.y < -0.015) gTap = vec3(uCamA + toMap((cro + crd * (cro.y / -crd.y)).xz), amp);   // 实景里：落点附近的楼跟着长高一下再落回去
  }
  uv.x -= uShift;

  vec3 ro, rd; cam(uv, ro, rd);
  vec3 col = vec3(0.);
  if (rd.y < -0.015) {
    float tG = ro.y / -rd.y;                               // 落到平地的位置
    vec3 pg = ro + rd * tG;
    vec2 camOv = uOvLayer == 0 ? uCamA : uCamB;
    vec2 mFlatA = uCamA + toMap(pg.xz), mB = uCamB + toMap(pg.xz);
    vec2 mA = mFlatA;
    float wallK = 0., shade = 1., dist = tG;

    // 实景：沿视线一步一步找到楼和山的表面
    if (uEarth > 0.01 && uReadyH > 0.5 && uRelief > 0.01) {
      float hmax = 420. * (7.19 / (uSpan * MAP_M)) * EXAG * uRelief;
      float t0 = max(0., (ro.y - hmax) / -rd.y);
      float dt = (tG - t0) / 44.;
      float t = t0 + dt * 0.6 * h21(gl_FragCoord.xy), tp = t0;      // 起点错开一点，把一层层的台阶打散
      bool hit = false;
      for (int i = 0; i < 44; i++){
        vec3 p = ro + rd * t;
        if (p.y < heightAt(uCamA + toMap(p.xz))) { hit = true; break; }
        tp = t; t += dt;
      }
      if (hit) {
        for (int i = 0; i < 6; i++){
          float tm = 0.5 * (tp + t); vec3 p = ro + rd * tm;
          if (p.y < heightAt(uCamA + toMap(p.xz))) t = tm; else tp = tm;
        }
        vec3 p = ro + rd * t;
        mA = uCamA + toMap(p.xz); dist = t;
        // 楼的侧面：楼高在这里陡变
        float e = 1.5 / 2048.;
        vec2 gb = vec2(texture(tHeight, mA + vec2(e, 0.)).g - texture(tHeight, mA - vec2(e, 0.)).g, texture(tHeight, mA + vec2(0., e)).g - texture(tHeight, mA - vec2(0., e)).g);
        wallK = smoothstep(0.02, 0.09, length(gb));
        float facing = dot(normalize(gb + 1e-5), normalize(vec2(-0.7, -0.7)));   // 太阳在西北
        shade = mix(1., 0.62 + 0.3 * facing, wallK);
        float floors = step(0.45, fract(p.y / (3.4 * (7.19 / (uSpan * MAP_M)) * EXAG)));
        shade *= mix(1., 0.88 + 0.12 * floors, wallK);
      }
      // 山的明暗
      float e2 = 3. / 2048.;
      vec2 gt = vec2(texture(tHeight, mA + vec2(e2, 0.)).r - texture(tHeight, mA - vec2(e2, 0.)).r, texture(tHeight, mA + vec2(0., e2)).r - texture(tHeight, mA - vec2(0., e2)).r);
      shade *= clamp(1. + dot(gt, vec2(0.7, 0.7)) * 9., 0.62, 1.3);
    }

    float plan = texture(tA, mA).r * inside(mA) * uReadyA;
    vec3 colA = vec3(plan) * 0.8;
    if (uEarth > 0.01) colA = mix(colA, texture(tEarthA, mA).rgb * shade * 1.12 * inside(mA) * uReadyEA, uEarth);
    vec3 colB = vec3(0.);
    if (uMix > 0.001) {
      colB = vec3(texture(tB, mB).r * uReadyB) * 0.8;
      if (uEarth > 0.01) colB = mix(colB, texture(tEarthB, mB).rgb * 1.12 * uReadyEB, uEarth);
      colB *= inside(mB);
    }
    col = mix(colA, colB, uMix);
    float base = mix(plan, dot(col, vec3(0.33)), uEarth);

    vec2 m = uOvLayer == 0 ? mA : mB;
    float px = fwidth(mFlatA.x) + fwidth(mFlatA.y);
    vec3 pro, prd; cam(vec2(uPtr.x - uShift, uPtr.y), pro, prd);
    vec2 pm = camOv + toMap((pro + prd * (pro.y / max(-prd.y, 1e-3))).xz);
    float spot = uPtr.z * step(prd.y, -0.015) * exp(-dot(m - pm, m - pm) / 0.0028);
    col *= 1. + spot * mix(1.1, 0.45, uEarth);
    overlay(col, m, px, spot, base);

    // 点击落在地上的那一圈
    if (uClick.z >= 0.) {
      vec3 cro, crd; cam(vec2(uClick.x - uShift, uClick.y), cro, crd);
      if (crd.y < -0.015) {
        vec2 cm = camOv + toMap((cro + crd * (cro.y / -crd.y)).xz);
        float cd = length(m - cm), cr = uClick.z * 0.085, fade = exp(-uClick.z * 2.4);
        col += PAPER * ring(cd, cr, 0.0022 + px) * fade * 0.5;
        col *= 1. + 0.9 * exp(-cd * cd / (0.0004 + cr * cr * 0.6)) * fade;
      }
    }
    float haze = 1. - exp(-max(dist - 5., 0.) * mix(0.0, 0.16, uTilt));
    col = mix(col, mix(vec3(0.012), vec3(0.05, 0.055, 0.06), uEarth), haze);
  }

  col *= mix(1., 0.42, uDim) * mix(1., mix(0.7, 0.9, uEarth), uTilt);
  float vig = smoothstep(1.25, 0.25, length(suv * vec2(0.8, 1.)));
  col *= 0.4 + 0.6 * vig;
  float gr = h21(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5;
  col += gr * (0.012 + 0.04 * dot(col, vec3(0.33)));
  outColor = vec4(max(col, 0.), 1.);
}`

export const MAP_STYLES = [
  { id: 'plan', zh: '平面', en: 'Plan' },
  { id: 'earth', zh: '实景', en: 'Earth' },
]
const BASE = '/assets/maps/'
const FALLBACK = 'shanghai'
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

export function createField(canvas, init = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const sh = (type, src) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, src); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null }
    return s
  }
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG)
  if (!vs || !fs) return null
  const prog = gl.createProgram()
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return null }
  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const ucache = {}
  const U = (n) => (n in ucache ? ucache[n] : (ucache[n] = gl.getUniformLocation(prog, n)))
  const UNITS = ['tA', 'tB', 'tEarthA', 'tEarthB', 'tHeight', 'tData', 'tBlocks']
  UNITS.forEach((n, i) => gl.uniform1i(U(n), i))

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const coarse = matchMedia('(pointer: coarse)').matches
  const small = Math.max(screen.width, screen.height) * Math.min(window.devicePixelRatio || 1, 2) < 1700 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')

  // ── 图片 → 贴图。kind：grey 单通道带多级 / color 彩色带多级 / data 线性不带多级 / exact 取最近点 ──
  const blank = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, blank)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
  function texture(url, kind) {
    const rec = { tex: blank, ready: false, at: 0 }
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      if (kind === 'grey') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img)
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, kind === 'exact' ? gl.NEAREST : gl.LINEAR)
      if (kind === 'grey' || kind === 'color') {
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
      } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, kind === 'exact' ? gl.NEAREST : gl.LINEAR)
      rec.tex = t; rec.ready = true; rec.at = performance.now()
    }
    img.src = url
    return rec
  }

  // ── 城市：地图、路线、店铺点。某座城市的数据还没有时，退回上海 ──
  const cities = {}
  let dirty = true
  function city(name) {
    if (cities[name]) return cities[name].alias || cities[name]
    const c = { name, meta: null, tex: {}, alias: null }
    cities[name] = c
    fetch(`${BASE}${name}/meta.json`).then((r) => { if (!r.ok) throw new Error('none'); return r.json() }).then((m) => {
      const cum = [0]
      for (let i = 1; i < m.route.length; i++) cum.push(cum[i - 1] + Math.hypot(m.route[i][0] - m.route[i - 1][0], m.route[i][1] - m.route[i - 1][1]))
      m.cum = cum; m.len = cum[cum.length - 1]
      c.meta = m; dirty = true
    }).catch(() => { if (name !== FALLBACK) { c.alias = city(FALLBACK); dirty = true } })
    return c
  }
  const FILES = {
    plan: [`plan${small ? '-2k' : ''}.webp`, 'grey'], earth: [`earth${small ? '-2k' : ''}.webp`, 'color'],
    height: ['height.png', 'data'], data: ['data.webp', 'data'], blocks: ['blocks.png', 'data'],
  }
  const tex = (c, k) => c.tex[k] || (c.tex[k] = texture(`${BASE}${c.name}/${FILES[k][0]}`, FILES[k][1]))
  const NONE = { tex: blank, ready: false, at: 0 }
  // 路线上走到 t（0…1）处的地图坐标
  function along(name, t) {
    const m = city(name).meta
    if (!m) return [0.5, 0.5]
    const want = clamp(t) * m.len
    for (let i = 1; i < m.route.length; i++) {
      if (want <= m.cum[i]) {
        const k = (want - m.cum[i - 1]) / Math.max(1e-9, m.cum[i] - m.cum[i - 1])
        return [m.route[i - 1][0] + (m.route[i][0] - m.route[i - 1][0]) * k, m.route[i - 1][1] + (m.route[i][1] - m.route[i - 1][1]) * k]
      }
    }
    return m.route[m.route.length - 1]
  }

  let style = 'plan'
  try { const s = localStorage.getItem('chein_map_style'); style = s === 'plan' || !s ? 'plan' : 'earth' } catch (e) { /* 忽略 */ }
  if (init.style) style = init.style   // 页面可以指定画法（登录页固定用实景）

  // 目标值由页面给，画面每帧往目标靠
  const target = { cityA: FALLBACK, cityB: FALLBACK, ax: 0.5, ay: 0.5, bx: 0.5, by: 0.5, mix: 0, mode: 0, prog: 0, ovLayer: 0, ovK: 1, tilt: 0, dim: 0, span: 0.26, shift: 0, ...init }
  const cur = { ...target, earth: style === 'earth' ? 1 : 0, relief: 0 }
  const LERP = ['ax', 'ay', 'bx', 'by', 'mix', 'prog', 'ovK', 'tilt', 'dim', 'span', 'shift']
  let ovCity = ''
  const ptr = { x: 0, y: 0, k: 0, tk: 0 }
  const click = { x: 0, y: 0, t: -1 }
  const trail = Array.from({ length: 8 }, () => ({ x: 0, y: 0, t: -1 }))
  let ti = 0, lastX = 9, lastY = 9
  const trailData = new Float32Array(24)

  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, cur.earth > 0.5 ? 1.25 : 1.5)   // 实景要逐像素找表面，分辨率放低一点
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    gl.viewport(0, 0, w, h)
  }
  const toUv = (e) => [(e.clientX - window.innerWidth / 2) / window.innerHeight, -(e.clientY - window.innerHeight / 2) / window.innerHeight]
  function onMove(e) {
    ;[ptr.x, ptr.y] = toUv(e); ptr.tk = 1
    if (reduced) return
    if (Math.hypot(ptr.x - lastX, ptr.y - lastY) > 0.045) {
      lastX = ptr.x; lastY = ptr.y
      trail[ti] = { x: ptr.x, y: ptr.y, t: performance.now() }
      ti = (ti + 1) % 8
    }
  }
  if (!coarse) {
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', () => { ptr.tk = 0 })
  }
  // 点击（或手指点一下）：背景从落点荡开一圈
  window.addEventListener('pointerdown', (e) => { ;[click.x, click.y] = toUv(e); click.t = performance.now() }, { passive: true })
  window.addEventListener('resize', size)

  // 路线、店铺、连线随“当前说话的那座城市”换
  function uploadOverlay(c) {
    const m = c.meta
    if (!m) return false
    const n = Math.min(40, m.route.length)
    const r = new Float32Array(80), cu = new Float32Array(40)
    for (let i = 0; i < n; i++) { r[i * 2] = m.route[i][0]; r[i * 2 + 1] = m.route[i][1]; cu[i] = m.cum[i] }
    gl.uniform2fv(U('uRoute[0]'), r); gl.uniform1fv(U('uCum[0]'), cu)
    gl.uniform1i(U('uRouteN'), n); gl.uniform1f(U('uRouteLen'), m.cum[n - 1])
    const st = new Float32Array(6)
    m.stops.slice(0, 6).forEach((s, i) => { st[i] = m.cum[Math.min(s, n - 1)] })
    gl.uniform1fv(U('uStopAt[0]'), st); gl.uniform1i(U('uStopN'), Math.min(6, m.stops.length))
    const pn = Math.min(40, m.pois.length), pp = new Float32Array(120)
    for (let i = 0; i < pn; i++) { pp[i * 3] = m.pois[i][0]; pp[i * 3 + 1] = m.pois[i][1]; pp[i * 3 + 2] = (i * 0.6180339) % 1 }
    gl.uniform3fv(U('uPois[0]'), pp); gl.uniform1i(U('uPoiN'), pn)
    const ln = Math.min(40, m.links.length), ll = new Float32Array(160)
    for (let i = 0; i < ln; i++) { const [a, b] = m.links[i]; ll.set([m.pois[a][0], m.pois[a][1], m.pois[b][0], m.pois[b][1]], i * 4) }
    gl.uniform4fv(U('uLinks[0]'), ll); gl.uniform1i(U('uLinkN'), Math.max(1, ln))
    const po = new Float32Array(6)
    m.portals.forEach((p, i) => { po[i * 2] = p[0]; po[i * 2 + 1] = p[1] })
    gl.uniform2fv(U('uPortals[0]'), po)
    return true
  }

  let raf = 0, running = true
  const t0 = performance.now()
  function frame(now) {
    raf = running ? requestAnimationFrame(frame) : 0
    size()
    const k = reduced ? 1 : 0.085
    for (const key of LERP) cur[key] += (target[key] - cur[key]) * k
    cur.earth += ((style === 'earth' ? 1 : 0) - cur.earth) * (reduced ? 1 : 0.07)
    cur.relief += (1 - cur.relief) * 0.05
    ptr.k += (ptr.tk - ptr.k) * 0.08
    const time = reduced ? 0 : (now - t0) / 1000
    for (let i = 0; i < 8; i++) {
      const tr = trail[i], age = tr.t < 0 ? -1 : (now - tr.t) / 1000
      trailData[i * 3] = tr.x; trailData[i * 3 + 1] = tr.y; trailData[i * 3 + 2] = age > 2.5 ? -1 : age
    }
    const A = city(target.cityA), B = city(target.cityB)
    const ov = target.ovLayer ? B : A
    if (dirty || ovCity !== ov.name) { if (uploadOverlay(ov)) { ovCity = ov.name; dirty = false } }
    const wantEarth = cur.earth > 0.005 || style === 'earth'
    const needBlocks = (target.mode > 1.5 && target.mode < 2.5) || (target.mode > 4.5 && target.mode < 5.5)
    const set = [tex(A, 'plan'), tex(B, 'plan'), wantEarth ? tex(A, 'earth') : NONE, wantEarth ? tex(B, 'earth') : NONE, wantEarth ? tex(A, 'height') : NONE, tex(ov, 'data'), needBlocks ? tex(ov, 'blocks') : NONE]
    const fade = (rec) => (rec.ready ? clamp((now - rec.at) / 600) : 0)
    set.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex) })
    gl.uniform2f(U('uRes'), canvas.width, canvas.height)
    gl.uniform1f(U('uTime'), time)
    gl.uniform2f(U('uCamA'), cur.ax, cur.ay); gl.uniform2f(U('uCamB'), cur.bx, cur.by)
    gl.uniform1f(U('uMix'), cur.mix)
    gl.uniform1f(U('uEarth'), set[2].ready ? cur.earth : 0)
    gl.uniform1f(U('uRelief'), cur.relief * (1 - cur.mix))
    gl.uniform1f(U('uMode'), target.mode); gl.uniform1f(U('uProg'), cur.prog); gl.uniform1f(U('uOvK'), ov.meta && ovCity === ov.name ? cur.ovK : 0)
    gl.uniform1i(U('uOvLayer'), target.ovLayer)
    gl.uniform1f(U('uTilt'), cur.tilt); gl.uniform1f(U('uDim'), cur.dim); gl.uniform1f(U('uShift'), cur.shift); gl.uniform1f(U('uSpan'), cur.span)
    gl.uniform1f(U('uReadyA'), fade(set[0])); gl.uniform1f(U('uReadyB'), fade(set[1]))
    gl.uniform1f(U('uReadyEA'), fade(set[2])); gl.uniform1f(U('uReadyEB'), fade(set[3])); gl.uniform1f(U('uReadyH'), set[4].ready ? 1 : 0)
    gl.uniform1f(U('uReadyD'), set[5].ready && (!needBlocks || set[6].ready) ? 1 : 0)
    gl.uniform3f(U('uPtr'), ptr.x, ptr.y, ptr.k)
    const ca = click.t < 0 ? -1 : (now - click.t) / 1000
    gl.uniform3f(U('uClick'), click.x, click.y, reduced || ca > 2.2 ? -1 : ca)
    gl.uniform3fv(U('uTrail[0]'), trailData)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden
    if (running && !raf) raf = requestAnimationFrame(frame)
  })
  raf = requestAnimationFrame(frame)

  return {
    set(v) { Object.assign(target, v) },
    snap(v) { Object.assign(target, v); for (const key of LERP) cur[key] = target[key]; cur.relief = 0 },
    along,
    preload(name) { city(name) },
    get style() { return style },
    setStyle(s) {
      if (s === style || !MAP_STYLES.some((x) => x.id === s)) return
      style = s
      try { localStorage.setItem('chein_map_style', s) } catch (e) { /* 忽略 */ }
    },
    get reduced() { return reduced },
  }
}

// 页面上的“地图画法”开关：平面 / 实景，外加数据来源的署名。
export function mountStyleSwitch(field, { en = false } = {}) {
  if (!field) return null
  const el = document.createElement('div')
  el.className = 'mapsw'
  el.setAttribute('role', 'group')
  el.setAttribute('aria-label', en ? 'Map style' : '地图画法')
  el.innerHTML = MAP_STYLES.map((s) => `<button type="button" data-style="${s.id}" aria-pressed="${s.id === field.style}">${en ? s.en : s.zh}</button>`).join('')
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b) return
    field.setStyle(b.dataset.style)
    el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'))
  })
  const credit = document.createElement('p')
  credit.className = 'mapcredit'
  credit.innerHTML = en
    ? 'Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · imagery Sentinel-2 cloudless by <a href="https://s2maps.eu" target="_blank" rel="noopener">EOX</a> and USGS'
    : '地图数据 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> 贡献者 · 影像 Sentinel-2 cloudless（<a href="https://s2maps.eu" target="_blank" rel="noopener">EOX</a>）与 USGS'
  // 宽屏放进顶栏，窄屏浮在右下角
  const side = document.querySelector('.hd__side')
  if (side && !matchMedia('(max-width: 860px)').matches) side.insertBefore(el, side.firstChild)
  else { el.classList.add('mapsw--float'); document.body.appendChild(el) }
  document.body.appendChild(credit)
  return el
}
