// Chein's additions to the embedded city (only with ?embed): night haze, aviation beacons on the tall roofs,
// and an "AI layer" on one block of 6th Avenue — navigation chevrons on the pavement, a second route that
// forks off (the story branching), a hologram shopkeeper at a shop door, and weather (rain, snow, fog).
// The host page drives it through window.__embed: { ai: 0..1, focus: 'npc'|'guide'|'weather'|'script',
// weather: 'clear'|'rain'|'snow'|'fog' } and reads back window.__embed.out (screen positions for its labels).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { env } from './shaders.js';

// 6th Avenue as a ruler: s metres along it (north), d metres to the right of the line the camera flies down.
const TH = 0.5026548245743668, FX = Math.sin(TH), FZ = -Math.cos(TH), RX = Math.cos(TH), RZ = Math.sin(TH), PX = -30.2, PZ = 210.6;
export const ave = (s, d, y = 0, out = new THREE.Vector3()) => out.set(PX + FX * s + RX * d, y, PZ + FZ * s + RZ * d);

const AMBER = new THREE.Color(0xffc857), LAMP = new THREE.Color(0xff5a36), JADE = new THREE.Color(0x4fd6a8);
const HAZE = { density: 0.00045, col: new THREE.Vector3(0.1, 0.085, 0.09) };
const WEATHER = {
  clear: { density: HAZE.density, col: HAZE.col, rain: 0, snow: 0 },
  rain: { density: 0.0052, col: new THREE.Vector3(0.075, 0.09, 0.115), rain: 1, snow: 0 },
  snow: { density: 0.0068, col: new THREE.Vector3(0.2, 0.21, 0.24), rain: 0, snow: 1 },
  fog: { density: 0.02, col: new THREE.Vector3(0.2, 0.19, 0.185), rain: 0, snow: 0 },
};

// ---------------------------------------------------------------- beacons
// A red lamp on every roof above 150 m, as the real ones carry; each blinks on its own beat.
function addBeacons(scene, buildings) {
  const pos = [], phase = [];
  for (const b of buildings) {
    if (b.h < 150 || b.lm != null) continue;
    const n = b.p.length / 2;
    let x = 0, z = 0;
    for (let i = 0; i < n; i++) { x += b.p[2 * i]; z += b.p[2 * i + 1]; }
    pos.push(x / n, (b.t || b.h) + 2.5, z / n);
    phase.push((b.s % 97) / 97);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: env.uTime, uNight: env.uNight },
    vertexShader: /* glsl */ `
      attribute float aPhase; uniform float uTime; varying float vOn;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float beat = fract(uTime * 0.55 + aPhase);
        vOn = 0.25 + 0.75 * smoothstep(0.0, 0.08, beat) * (1.0 - smoothstep(0.3, 0.55, beat));
        gl_PointSize = clamp(1500.0 / -mv.z, 1.6, 9.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight; varying float vOn;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = (1.0 - smoothstep(0.2, 1.0, d)) * vOn * uNight;
        gl_FragColor = vec4(vec3(2.6, 0.22, 0.12) * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  return pts;
}

// ---------------------------------------------------------------- routes drawn on the pavement
// A row of chevrons along a path of points; light runs along them the way the walker should go.
function chevrons(path, colour, { gap = 1.5, width = 0.95, y = 0.13 } = {}) {
  // one chevron: a V lying flat, pointing along +z of its own frame
  const w = width / 2, t = 0.22, l = 0.42;
  const shape = [-w, 0, 0, l, 0, l - t, -w, 0, 0, l - t, -w, -t, w, 0, 0, l, 0, l - t, w, 0, 0, l - t, w, -t];
  const pos = [], along = [];
  let run = 0, total = 0;
  for (let i = 1; i < path.length; i++) total += path[i].distanceTo(path[i - 1]);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], len = a.distanceTo(b), fx = (b.x - a.x) / len, fz = (b.z - a.z) / len;
    for (let d = (gap - (run % gap)) % gap; d < len; d += gap) {
      const cx = a.x + fx * d, cz = a.z + fz * d;
      for (let k = 0; k < shape.length; k += 2) {
        const sx = shape[k], sz = shape[k + 1];
        pos.push(cx + sx * fz + sz * fx, y, cz - sx * fx + sz * fz);
        along.push((run + d + sz) / total);
      }
    }
    run += len;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: env.uTime, uShow: { value: 0 }, uGrow: { value: 1 }, uCol: { value: colour.clone() }, uLen: { value: total } },
    vertexShader: /* glsl */ `
      attribute float aAlong; varying float vAlong; varying float vDist;
      void main() { vAlong = aAlong; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uShow, uGrow, uLen; uniform vec3 uCol; varying float vAlong; varying float vDist;
      void main() {
        float m = vAlong * uLen;
        float wave = 0.5 + 0.5 * sin(m * 0.9 - uTime * 5.2);            // light running forward
        float lit = 0.38 + 1.5 * pow(wave, 3.0);
        float grown = 1.0 - smoothstep(uGrow - 0.03, uGrow, vAlong);    // the route draws itself from its start
        float far = 1.0 - smoothstep(70.0, 120.0, vDist);
        float a = uShow * grown * far;
        gl_FragColor = vec4(uCol * lit * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 20;
  return mesh;
}
// a flat ring on the ground (where a stop is, or where someone stands)
function ring(colour, r0, r1) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: env.uTime, uShow: { value: 0 }, uCol: { value: colour.clone() } },
    vertexShader: /* glsl */ `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uShow; uniform vec3 uCol; varying vec2 vP;
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x);
        float band = smoothstep(${r0.toFixed(2)}, ${(r0 + 0.03).toFixed(2)}, r) * (1.0 - smoothstep(${(r1 - 0.03).toFixed(2)}, ${r1.toFixed(2)}, r));
        float dash = 0.55 + 0.45 * step(0.5, fract(a * 3.8197 + uTime * 0.25));
        float pulse = fract(uTime * 0.5), halo = (1.0 - smoothstep(0.0, 0.08, abs(r - ${r1.toFixed(2)} - pulse * 0.9))) * (1.0 - pulse);
        float v = (band * dash * 1.6 + halo * 0.7 + (1.0 - smoothstep(0.0, ${r0.toFixed(2)}, r)) * 0.12) * uShow;
        gl_FragColor = vec4(uCol * v, v);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), m);
  mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 21;
  return mesh;
}

// ---------------------------------------------------------------- the hologram
const holoMaterial = (colour) => new THREE.ShaderMaterial({
  uniforms: { uTime: env.uTime, uShow: { value: 0 }, uCol: { value: colour.clone() }, uTop: { value: 2 }, uFoot: { value: 0 } },
  vertexShader: /* glsl */ `
    #include <common>
    #include <skinning_pars_vertex>
    varying vec3 vN; varying vec3 vV; varying float vY;
    void main() {
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
      vN = normalize(normalMatrix * objectNormal);
      vV = normalize(-mv.xyz);
      vY = (modelMatrix * vec4(transformed, 1.0)).y;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime, uShow, uTop, uFoot; uniform vec3 uCol;
    varying vec3 vN; varying vec3 vV; varying float vY;
    void main() {
      float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
      float scan = 0.62 + 0.38 * step(0.5, fract(vY * 46.0 - uTime * 1.3));
      float sweep = 1.0 - smoothstep(0.0, 0.14, abs(fract(uTime * 0.22) * (uTop - uFoot + 0.6) + uFoot - 0.3 - vY));   // a bright line climbing the body
      float built = 1.0 - smoothstep(uShow * (uTop - uFoot + 0.3) + uFoot - 0.1, uShow * (uTop - uFoot + 0.3) + uFoot, vY);   // it assembles from the feet up
      float flick = 0.9 + 0.1 * sin(uTime * 37.0) * sin(uTime * 11.3);
      float v = (0.34 + 1.5 * rim + 1.6 * sweep) * scan * flick * built;
      vec3 col = mix(uCol, vec3(1.0), 0.35 * rim + 0.6 * sweep);
      // light that also covers a little of what is behind it, so the figure still reads against a lit shop window
      gl_FragColor = vec4(col * v, clamp(0.55 * built * (0.5 + rim), 0.0, 0.85));
    }`,
  transparent: true, depthWrite: false, side: THREE.FrontSide,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});

// ---------------------------------------------------------------- weather that falls
function precipitation(camera) {
  const BOX = new THREE.Vector3(30, 18, 30);
  const make = (count, lines) => {
    const pos = new Float32Array(count * (lines ? 6 : 3)), end = lines ? new Float32Array(count * 2) : null, seed = new Float32Array(count * (lines ? 2 : 1));
    for (let i = 0; i < count; i++) {
      const x = Math.random() * BOX.x, y = Math.random() * BOX.y, z = Math.random() * BOX.z, s = Math.random();
      if (lines) { pos.set([x, y, z, x, y, z], i * 6); end.set([0, 1], i * 2); seed.set([s, s], i * 2); } else { pos.set([x, y, z], i * 3); seed[i] = s; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    if (lines) g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    return g;
  };
  const uniforms = () => ({ uTime: env.uTime, uShow: { value: 0 }, uEye: { value: camera.position }, uBox: { value: BOX } });
  const WRAP = /* glsl */ `
    uniform float uTime, uShow; uniform vec3 uEye, uBox; attribute float aSeed; varying float vA;
    vec3 wrapped(vec3 p) { return uEye + mod(p - uEye + uBox * 0.5, uBox) - uBox * 0.5; }`;
  const rain = new THREE.LineSegments(make(5200, true), new THREE.ShaderMaterial({
    uniforms: uniforms(),
    vertexShader: WRAP + /* glsl */ `
      attribute float aEnd;
      void main() {
        vec3 p = position; float speed = 21.0 + 9.0 * aSeed;
        p.y -= uTime * speed; p.x += uTime * 2.2;
        p = wrapped(p);
        p.y += aEnd * (0.55 + 0.5 * aSeed); p.x -= aEnd * 0.06;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = uShow * (0.25 + 0.75 * aEnd) * (1.0 - smoothstep(9.0, 15.0, -mv.z)) * smoothstep(0.3, 1.6, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `varying float vA; void main() { gl_FragColor = vec4(vec3(0.62, 0.7, 0.82) * vA, vA); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  const snow = new THREE.Points(make(7000, false), new THREE.ShaderMaterial({
    uniforms: uniforms(),
    vertexShader: WRAP + /* glsl */ `
      void main() {
        vec3 p = position; float speed = 1.1 + 1.3 * aSeed;
        p.y -= uTime * speed;
        p.x += sin(uTime * (0.6 + aSeed) + aSeed * 40.0) * 0.7 + uTime * 0.5;
        p.z += cos(uTime * (0.5 + aSeed * 0.7) + aSeed * 23.0) * 0.6;
        p = wrapped(p);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = uShow * (1.0 - smoothstep(9.0, 15.0, -mv.z)) * smoothstep(0.3, 1.2, -mv.z);
        gl_PointSize = clamp((38.0 + 44.0 * aSeed) / -mv.z, 1.6, 8.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.3, 1.0, d)) * vA; gl_FragColor = vec4(vec3(0.95, 0.97, 1.0) * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  for (const o of [rain, snow]) { o.frustumCulled = false; o.renderOrder = 30; o.visible = false; }
  return { rain, snow };
}

// ---------------------------------------------------------------- everything together
export function initChein({ scene, camera, city }) {
  env.uFogDensity.value = HAZE.density;
  env.uFogCol.value.copy(HAZE.col);
  addBeacons(scene, city.buildings);

  // The block: the east pavement of 6th Avenue between 46th and 47th Street. The pavement's middle is 19.4 m
  // right of the ruler, the shop fronts 22.7 m; 47th Street crosses at s = 436.
  const WALK = 19.4, Y = 0.13;
  const main = chevrons([ave(352, WALK, Y), ave(429.5, WALK, Y), ave(429.5, 64, Y)], AMBER);
  const fork = chevrons([ave(391.5, WALK, Y), ave(394, WALK - 2.2, Y), ave(399, 11, Y), ave(431, 8.5, Y)], LAMP, { gap: 1.7 });
  const stop = ring(AMBER, 1.0, 1.25); stop.position.copy(ave(429.5, 47, Y + 0.02));
  const node = ring(LAMP, 0.5, 0.68); node.position.copy(ave(391.5, WALK, Y + 0.03));
  const here = ring(JADE, 0.62, 0.8);
  const NPC_AT = ave(390.5, 21.3, 0.02);
  here.position.copy(NPC_AT).y = Y + 0.02;
  scene.add(main, fork, stop, node, here);

  // the shopkeeper: a CC0 character (Quaternius) drawn as light
  const npc = new THREE.Group();
  npc.position.copy(NPC_AT);
  scene.add(npc);
  const holo = holoMaterial(JADE);
  let mixer = null, wave = null, idle = null, headBone = null;
  new GLTFLoader().load('../assets/chars/cyborg.glb', (gltf) => {
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root), h = box.max.y - box.min.y, k = 1.78 / h;
    root.scale.setScalar(k); root.position.y = -box.min.y * k;
    root.traverse((o) => {
      if (o.isMesh) { if (/^Blade/.test(o.material.name || '') || /Blade|Sword|Weapon/i.test(o.name)) o.visible = false; o.material = holo; o.frustumCulled = false; o.renderOrder = 25; }
      if (o.isBone && /head/i.test(o.name) && !headBone) headBone = o;
    });
    npc.add(root);
    holo.uniforms.uFoot.value = NPC_AT.y; holo.uniforms.uTop.value = NPC_AT.y + 1.78;
    mixer = new THREE.AnimationMixer(root);
    const clip = (n) => gltf.animations.find((a) => a.name === n);
    idle = clip('Idle_Neutral') && mixer.clipAction(clip('Idle_Neutral'));
    wave = clip('Wave') && mixer.clipAction(clip('Wave'));
    if (idle) idle.play();
    if (wave) { wave.setLoop(THREE.LoopOnce, 1); wave.clampWhenFinished = false; }
  }, undefined, (e) => console.warn('[chein] hologram model', e));
  // a faint column of light it stands in
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.6, 28, 1, true), new THREE.ShaderMaterial({
    uniforms: { uTime: env.uTime, uShow: { value: 0 }, uCol: { value: JADE.clone() } },
    vertexShader: /* glsl */ `varying float vH; void main() { vH = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uTime, uShow; uniform vec3 uCol; varying float vH; void main() { float v = pow(1.0 - vH, 2.2) * 0.34 * uShow * (0.8 + 0.2 * sin(uTime * 3.0 + vH * 30.0)); gl_FragColor = vec4(uCol * v, v); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  beam.position.copy(NPC_AT).y = 1.3; beam.renderOrder = 24;
  scene.add(beam);

  // the shop door behind it, marked the way a viewfinder marks a face: four corners and a slow scan line
  const door = (() => {
    const W = 1.7, H = 2.5, c = 0.34, pts = [];
    const corner = (x, y, sx, sy) => pts.push(x, y, 0, x + sx * c, y, 0, x, y, 0, x, y + sy * c, 0);
    corner(-W / 2, 0.05, 1, 1); corner(W / 2, 0.05, -1, 1); corner(-W / 2, H, 1, -1); corner(W / 2, H, -1, -1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: JADE.clone().multiplyScalar(2.2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    const scan = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.5), new THREE.ShaderMaterial({
      uniforms: { uShow: { value: 0 }, uCol: { value: JADE.clone() } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uShow; uniform vec3 uCol; varying vec2 vUv; void main() { float v = pow(vUv.y, 3.0) * 0.5 * uShow; gl_FragColor = vec4(uCol * v, v); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    const grp = new THREE.Group(); grp.add(lines, scan);
    grp.position.copy(ave(390.5, 22.52, 0.02));
    grp.rotation.y = Math.atan2(-RX, -RZ);                    // faces the street
    grp.renderOrder = 23;
    return { grp, lines, scan, H };
  })();
  scene.add(door.grp);

  const wx = precipitation(camera);
  scene.add(wx.rain, wx.snow);

  const st = { ai: 0, guide: 0, script: 0, npc: 0, rain: 0, snow: 0, focus: '', waved: 0 };
  const v = new THREE.Vector3(), fogCol = HAZE.col.clone();
  const project = (p, out) => {
    v.copy(p).project(camera);
    out[0] = v.x * 0.5 + 0.5; out[1] = 0.5 - v.y * 0.5; out[2] = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2 ? 1 : 0;
    return out;
  };
  const out = { npc: [0, 0, 0], stop: [0, 0, 0], node: [0, 0, 0], nav: [0, 0, 0] };
  const HEAD = NPC_AT.clone().setY(NPC_AT.y + 1.95), STOP = stop.position.clone().setY(2.4), NODE = node.position.clone().setY(1.2), NAV = ave(412, WALK, 0.4);

  return {
    out,
    update(dt, em) {
      const ease = (k) => 1 - Math.exp(-dt * k), ai = Math.max(0, Math.min(1, em.ai || 0));
      const focus = em.focus || 'npc';
      st.ai += (ai - st.ai) * ease(4);
      st.npc += (ai - st.npc) * ease(1.6);                                                     // the figure takes a moment to assemble
      st.guide += (ai * (focus === 'script' ? 0.45 : 1) - st.guide) * ease(3);
      st.script += ((ai > 0.5 && focus === 'script' ? 1 : 0) - st.script) * ease(focus === 'script' ? 1.1 : 3);
      const on = st.ai > 0.004;
      for (const o of [main, fork, stop, node, here, npc, beam, door.grp]) o.visible = on;
      // weather: the air thickens and changes colour, and rain or snow falls around the camera
      const w = WEATHER[ai > 0.02 ? em.weather || 'clear' : 'clear'] || WEATHER.clear;
      env.uFogDensity.value += (w.density - env.uFogDensity.value) * ease(1.4);
      fogCol.lerp(w.col, ease(1.4)); env.uFogCol.value.copy(fogCol);
      st.rain += (w.rain - st.rain) * ease(1.6); st.snow += (w.snow - st.snow) * ease(1.6);
      wx.rain.visible = st.rain > 0.01; wx.snow.visible = st.snow > 0.01;
      wx.rain.material.uniforms.uShow.value = st.rain * 0.8; wx.snow.material.uniforms.uShow.value = st.snow;
      if (!on) return;
      main.material.uniforms.uShow.value = st.guide * 1.15;
      stop.material.uniforms.uShow.value = st.guide;
      fork.material.uniforms.uShow.value = st.script * 1.2; fork.material.uniforms.uGrow.value = st.script * 1.06;
      node.material.uniforms.uShow.value = Math.max(st.script, st.ai * 0.35);
      here.material.uniforms.uShow.value = st.npc;
      holo.uniforms.uShow.value = st.npc; beam.material.uniforms.uShow.value = st.npc;
      door.lines.material.opacity = st.npc; door.scan.material.uniforms.uShow.value = st.npc;
      door.scan.position.y = 0.3 + (door.H - 0.6) * (0.5 + 0.5 * Math.sin(env.uTime.value * 0.9));
      // it turns to whoever walks up, and waves when it is the one being shown
      const want = Math.atan2(camera.position.x - npc.position.x, camera.position.z - npc.position.z);
      let turn = want - npc.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      npc.rotation.y += turn * ease(3);
      if (mixer) {
        mixer.update(dt);
        st.waved -= dt;
        if (wave && idle && focus === 'npc' && ai > 0.6 && st.waved <= 0 && (st.focus !== focus || st.waved < -5.5)) {
          wave.reset().fadeIn(0.25).play(); idle.fadeOut(0.25);
          st.waved = wave.getClip().duration;
          setTimeout(() => { idle.reset().fadeIn(0.3).play(); wave.fadeOut(0.3); }, Math.max(300, (st.waved - 0.3) * 1000));
        }
      }
      st.focus = focus;
      if (headBone) { headBone.getWorldPosition(HEAD); HEAD.y += 0.32; }
      project(HEAD, out.npc); project(STOP, out.stop); project(NODE, out.node); project(NAV, out.nav);
      out.npc[2] *= st.npc; out.stop[2] *= st.guide; out.node[2] *= st.script; out.nav[2] *= st.guide;
    },
  };
}

// The chest on the night street: a few metres past where the camera pauses for the signal, wherever the shot now ends.
export const CHEST_AT = ave(228, 4.6, 2.6);   // it hovers over the middle of the avenue, above the traffic
