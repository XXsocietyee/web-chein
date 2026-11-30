// 城瘾 20 款 3D / VR / 手机扫码体感游戏引擎（支持双眼 VR 分屏渲染 + 手机陀螺仪头部追踪）
export const CITY_CLUES = [
  { city: '上海', title: '上海像一部旧电影', id: 990051, msg: '1933 老场坊的廊桥在黄昏时像胶片一样叠影。' },
  { city: '上海', title: '多伦夜稿', id: 9914101, msg: '1931 年窦乐安路的九页手稿，最后一行不是句号。' },
  { city: '杭州', title: '吴山藏画', id: 9914001, msg: '纸鸦每松开一道折痕，河坊街与古道便多出一段旧事。' },
  { city: '南京', title: '秦淮归名', id: 9913901, msg: '中华门下的空白值夜簿，正在等一个人念出名字。' },
  { city: '天津', title: '津门怪影 · 第七份证词', id: 9913701, msg: '北安桥畔的手记第七页，写着“它还在等”。' },
  { city: '西安', title: '今晚，轮到我们上场', id: 9914701, msg: '西影路 466 号旧水塔下，乐队歌单还空着最后一行。' },
  { city: '厦门', title: '毕业清仓，概不退货', id: 9914801, msg: '石鼓路 97 号的十倍报价只有一个条件：不许再撒谎。' },
];

export function createLabsEngine(THREE, ctx) {
  const { stage, canvas, renderer, pointer, gyro, postFx, getVrStereo, hudExpTag, hudTelemetry, hudTitle, hudDesc, hudControls, scrambleText } = ctx;

  // 统一渲染器：真实 HDR UnrealBloomPass 光学辉光后处理 + 双眼 VR 分屏 + 命中微震
  const stereoLeft = new THREE.PerspectiveCamera();
  const stereoRight = new THREE.PerspectiveCamera();
  let shakeTrauma = 0;
  let composer = null;
  let renderPass = null;
  let bloomPass = null;
  if (postFx && postFx.EffectComposer) {
    composer = new postFx.EffectComposer(renderer);
    renderPass = new postFx.RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    bloomPass = new postFx.UnrealBloomPass(
      new THREE.Vector2(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight),
      0.78, // strength: 电影级光学泛光
      0.52, // radius
      0.32, // threshold
    );
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
  }

  // 程序化摩天楼夜景发光窗户贴图（彻底告别空白灰方块！）
  const windowTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#090b10'; g.fillRect(0, 0, 256, 512);
    for (let y = 10; y < 502; y += 16) {
      const floorLit = Math.random() > 0.28;
      for (let x = 10; x < 246; x += 22) {
        const r = Math.random();
        if (floorLit && r > 0.56) {
          g.fillStyle = r > 0.88 ? '#ffe2b0' : (r > 0.72 ? '#d89b56' : '#89a4c4');
          g.fillRect(x, y, 13, 7);
        } else {
          g.fillStyle = '#141822';
          g.fillRect(x, y, 13, 7);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  })();

  // 程序化地球夜景灯火贴图
  const earthNightTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#090e18'; g.fillRect(0, 0, 512, 256);
    // 抽象大陆轮廓 + 城市群暖金灯火
    for (let k = 0; k < 26; k++) {
      const cx = Math.random() * 512, cy = 40 + Math.random() * 176;
      const rad = 18 + Math.random() * 42;
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grad.addColorStop(0, 'rgba(38,48,66,0.9)');
      grad.addColorStop(1, 'rgba(9,14,24,0)');
      g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
      for (let s = 0; s < 16; s++) {
        const a = Math.random() * Math.PI * 2, d = Math.random() * rad * 0.7;
        g.fillStyle = Math.random() > 0.3 ? 'rgba(255,214,148,0.95)' : 'rgba(255,245,225,0.85)';
        g.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.8, 1.8);
      }
    }
    return new THREE.CanvasTexture(c);
  })();

  function addShake(amt = 0.22) {
    shakeTrauma = Math.min(0.65, shakeTrauma + amt);
  }

  // 电影级科幻美术工具包：GLSL 大气穹顶 / 菲涅尔行星光晕 / 柔焦圆形散景贴图 / 程序化清水混凝土纹理
  const bokehTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(245,235,220,0.75)');
    grad.addColorStop(0.65, 'rgba(180,200,225,0.18)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  const concreteTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#181b22'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      const v = 18 + Math.floor(Math.random() * 24);
      g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    return tex;
  })();

  function createSkyDome(topHex = 0x05080f, midHex = 0x101826, botHex = 0x1d1610) {
    return new THREE.Mesh(
      new THREE.SphereGeometry(48, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: new THREE.Color(topHex) },
          uMid: { value: new THREE.Color(midHex) },
          uBot: { value: new THREE.Color(botHex) },
        },
        vertexShader: 'varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBot; varying vec3 vPos; void main(){ float h = vPos.y * 0.5 + 0.5; vec3 col = mix(uBot, uMid, smoothstep(0.18, 0.55, h)); col = mix(col, uTop, smoothstep(0.55, 0.92, h)); gl_FragColor = vec4(col, 1.0); }',
      }),
    );
  }

  function createFresnelAura(radius, colorHex = 0x9ec5e8, power = 3.2) {
    return new THREE.Mesh(
      new THREE.SphereGeometry(radius, 40, 40),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        uniforms: { uCol: { value: new THREE.Color(colorHex) }, uPow: { value: power } },
        vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform vec3 uCol; uniform float uPow; varying vec3 vN; varying vec3 vV; void main(){ float rim = clamp(dot(-vN, vV), 0.0, 1.0); float f = pow(rim, uPow) * 0.72; gl_FragColor = vec4(uCol, f); }',
      }),
    );
  }

  function addNeonEdges(mesh, color = 0xd8b482, opacity = 0.65) {
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
    );
    mesh.add(edges);
    return edges;
  }

  // 3D 柔焦散景爆炸火花池（告别方形像素点）
  function createBurstPool(scene) {
    const bursts = [];
    function spawn(pos, color = 0xe6c38f, count = 26) {
      const arr = new Float32Array(count * 3);
      const vels = [];
      for (let i = 0; i < count; i++) {
        arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y; arr[i * 3 + 2] = pos.z;
        const a = Math.random() * Math.PI * 2;
        const el = (Math.random() - 0.5) * Math.PI;
        const spd = 0.055 + Math.random() * 0.13;
        vels.push(Math.cos(a) * Math.cos(el) * spd, Math.sin(el) * spd, Math.sin(a) * Math.cos(el) * spd);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const mat = new THREE.PointsMaterial({ color, map: bokehTex, size: 0.24, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
      const pts = new THREE.Points(geo, mat);
      scene.add(pts);
      bursts.push({ pts, geo, mat, vels, life: 1 });
    }
    function update() {
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        const a = b.geo.attributes.position.array;
        for (let k = 0; k < b.vels.length; k += 3) {
          a[k] += b.vels[k]; a[k + 1] += b.vels[k + 1]; a[k + 2] += b.vels[k + 2];
          b.vels[k] *= 0.94; b.vels[k + 1] *= 0.94; b.vels[k + 2] *= 0.94;
        }
        b.geo.attributes.position.needsUpdate = true;
        b.life -= 0.028;
        b.mat.opacity = Math.max(0, b.life);
        if (b.life <= 0) {
          scene.remove(b.pts); b.geo.dispose(); b.mat.dispose();
          bursts.splice(i, 1);
        }
      }
    }
    return { spawn, update };
  }

  const COMBO_SCALE = [329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0, 880.0];
  function playCombo(combo = 1) {
    playNote(COMBO_SCALE[Math.min(COMBO_SCALE.length - 1, Math.max(0, combo - 1))]);
  }

  function renderFrame(scene, camera) {
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight;
    let ox = 0, oy = 0;
    if (shakeTrauma > 0.004) {
      const mag = shakeTrauma * shakeTrauma * 0.45;
      ox = (Math.random() - 0.5) * mag;
      oy = (Math.random() - 0.5) * mag;
      camera.position.x += ox;
      camera.position.y += oy;
      shakeTrauma *= 0.86;
    } else {
      shakeTrauma = 0;
    }
    if (!getVrStereo()) {
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, w, h);
      if (composer && renderPass) {
        renderPass.scene = scene;
        renderPass.camera = camera;
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      if (ox || oy) { camera.position.x -= ox; camera.position.y -= oy; }
      return;
    }
    const half = Math.floor(w / 2);
    const eyeSep = 0.064;
    stereoLeft.copy(camera);
    stereoRight.copy(camera);
    stereoLeft.aspect = half / h;
    stereoRight.aspect = half / h;
    stereoLeft.updateProjectionMatrix();
    stereoRight.updateProjectionMatrix();
    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(eyeSep);
    stereoLeft.position.sub(rightVec);
    stereoRight.position.add(rightVec);

    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, half, h);
    renderer.setViewport(0, 0, half, h);
    renderer.render(scene, stereoLeft);
    renderer.setScissor(half, 0, w - half, h);
    renderer.setViewport(half, 0, w - half, h);
    renderer.render(scene, stereoRight);
    renderer.setScissorTest(false);
    if (ox || oy) { camera.position.x -= ox; camera.position.y -= oy; }
  }

  function resizeCam(camera) {
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    if (composer) composer.setSize(w, h);
    if (bloomPass) bloomPass.setSize(w, h);
    if (camera) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  function makeStarfield(count = 420, spread = 28) {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < arr.length; i++) arr[i] = (Math.random() - 0.5) * spread;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xeae4d8, map: bokehTex, size: 0.14, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }));
  }

  function getInputXY() {
    if (gyro.active) return { x: gyro.nx, y: gyro.ny };
    return { x: pointer.nx, y: pointer.ny };
  }

  function playNote(freq = 440) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ac = new Ctx();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      gain.gain.setValueAtTime(0.06, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.35);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(); osc.stop(ac.currentTime + 0.36);
      setTimeout(() => ac.close().catch(() => {}), 420);
    } catch {}
  }

  /* 01 · 近地轨道纸飞机（星际穿越科幻电影美术：GLSL 大气菲涅尔光晕 + 太阳侧逆光地球 + 钛白折纸滑翔机） */
  function planes() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 100);
    camera.position.set(0, 0.35, 6.1);
    resizeCam(camera);
    const bursts = createBurstPool(scene);
    scene.add(createSkyDome(0x03050a, 0x09111f, 0x16120e), makeStarfield(520));

    // 星际穿越式单侧强太阳定向光 + 冰蓝地球反光
    const sun = new THREE.DirectionalLight(0xfff0d8, 3.2); sun.position.set(7, 4, 5); scene.add(sun);
    const rim = new THREE.DirectionalLight(0x7aa4cc, 1.1); rim.position.set(-6, -2, -4); scene.add(rim);
    scene.add(new THREE.AmbientLight(0x182030, 0.65));

    const globe = new THREE.Group();
    scene.add(globe);
    globe.add(
      new THREE.Mesh(new THREE.SphereGeometry(1.82, 48, 48), new THREE.MeshStandardMaterial({ color: 0x1a2232, map: earthNightTex, emissiveMap: earthNightTex, emissive: 0xffc87d, emissiveIntensity: 1.15, roughness: 0.65, metalness: 0.25 })),
      createFresnelAura(2.02, 0x8cb8e8, 3.6),
    );
    // 双轨道金属星环
    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.008, 8, 96), new THREE.MeshBasicMaterial({ color: 0xd8b482, transparent: true, opacity: 0.4 }));
    orbitRing.rotation.x = Math.PI / 2.4;
    globe.add(orbitRing);
    // 6 座城市暖金灯火信标
    for (let i = 0; i < 6; i++) {
      const phi = Math.acos(-1 + (2 * (i + 0.5)) / 6), theta = Math.sqrt(6 * Math.PI) * phi;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), new THREE.MeshBasicMaterial({ color: 0xe6b87a }));
      b.position.setFromSphericalCoords(1.86, phi, theta); globe.add(b);
    }

    const makePlane = (color = 0xf2eee6) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.25, -0.17, 0.02, -0.17, 0, -0.045, -0.1, 0, 0, 0.25, 0, -0.045, -0.1, 0.17, 0.02, -0.17]), 3));
      g.computeVertexNormals();
      return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide }));
    };
    const list = Array.from({ length: 18 }, (_, i) => {
      const mesh = makePlane(i % 4 === 0 ? 0xe6b87a : 0xf2eee6);
      scene.add(mesh);
      return { mesh, radius: 2.35 + (i % 5) * 0.25, speed: 0.28 + (i % 7) * 0.05, angle: (Math.PI * 2 * i) / 18, yOff: (Math.random() - 0.5) * 1.15 };
    });

    let launched = 18, userPlane = null;
    hudExpTag.textContent = '01 / ORBITAL PAPER · INTERSTELLAR';
    hudTelemetry.textContent = `ORBITAL SIGNALS: ${launched} · CLICK ANY GLIDER`;
    scrambleText(hudTitle, '城市信号纸飞机');
    hudDesc.textContent = '点击近地轨道中滑翔的折纸信标捕获跨城密信，或发射一枚带有城市邮戳的新信号。';
    hudControls.innerHTML = `
      <button id="ppThrowBtn" class="cy-btn cy-btn--primary cy-btn--sm" type="button">发射轨道纸飞机 ↗</button>
      <button id="ppCatchBtn" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">捕获最近信号</button>`;

    const catchClue = (pos) => {
      const c = CITY_CLUES[Math.floor(Math.random() * CITY_CLUES.length)];
      if (pos) bursts.spawn(pos, 0xe6b87a, 24);
      addShake(0.14);
      window.cyPlayTick?.('open');
      scrambleText(hudTitle, `捕获【${c.city}】轨道信号`);
      hudDesc.innerHTML = `${c.msg} <a class="cy-link" href="/topic.html?id=${c.id}">接入《${c.title}》→</a>`;
    };
    document.getElementById('ppThrowBtn').addEventListener('click', () => {
      const mesh = makePlane(0xe6b87a); mesh.position.set(0, -1.6, 4.4); scene.add(mesh);
      userPlane = { mesh, t: 0 }; launched++;
      hudTelemetry.textContent = `ORBITAL SIGNALS: ${launched} · LAUNCHED`;
      addShake(0.12); window.cyPlayTick?.('success');
    });
    document.getElementById('ppCatchBtn').addEventListener('click', () => catchClue(list[0].mesh.position));

    const ray = new THREE.Raycaster();
    const onClick = (e) => {
      if (e.target !== canvas) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)), camera);
      const hits = ray.intersectObjects(list.map((p) => p.mesh));
      if (hits.length) catchClue(hits[0].point);
    };
    canvas.addEventListener('click', onClick);

    let raf = 0; const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      bursts.update();
      const t = clock.getElapsedTime(), inp = getInputXY();
      globe.rotation.y = t * 0.1 + inp.x * 0.45; globe.rotation.x = inp.y * 0.22;
      list.forEach((p) => {
        const a = p.angle + t * p.speed;
        p.mesh.position.set(Math.cos(a) * p.radius, Math.sin(a * 1.3) * 0.65 + p.yOff * 0.35, Math.sin(a) * p.radius);
        p.mesh.lookAt(Math.cos(a + 0.1) * p.radius, Math.sin((a + 0.1) * 1.3) * 0.65 + p.yOff * 0.35, Math.sin(a + 0.1) * p.radius);
      });
      if (userPlane) {
        userPlane.t += 0.024; const u = userPlane.t;
        userPlane.mesh.position.set(Math.sin(u * 3) * u * 1.3, -1.6 + u * 2.8, 4.4 - u * 5.2);
        if (u > 1.3) { list.push({ mesh: userPlane.mesh, radius: 2.5, speed: 0.42, angle: t, yOff: 0.2 }); userPlane = null; }
      }
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('click', onClick); };
  }

  /* 02 · 2049 暖钨丝雨夜探照灯（银翼杀手 2049 美术：琥珀体积雾 + 真实软阴影粗野建筑 + 湿润反光柏油地面） */
  function spotlight() {
    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x120d09, 0.088);
    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 60);
    camera.position.set(0, 6.4, 7.6); camera.lookAt(0, 0, 0); resizeCam(camera);
    const bursts = createBurstPool(scene);
    scene.add(createSkyDome(0x090808, 0x1a120c, 0x2a1b10));

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), new THREE.MeshStandardMaterial({ color: 0x141518, map: concreteTex, roughness: 0.22, metalness: 0.45 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    const bMat = new THREE.MeshStandardMaterial({ color: 0x1c1e24, map: windowTex, emissiveMap: windowTex, emissive: 0xffd194, emissiveIntensity: 0.72, roughness: 0.55, metalness: 0.3 });
    for (let gx = -4; gx <= 4; gx++) for (let gz = -3; gz <= 2; gz++) {
      if (Math.abs(gx) <= 1 && gz === 0) continue;
      const h = 0.7 + ((Math.abs(gx * 7 + gz * 11) % 7) * 0.52);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, h, 0.76), bMat);
      box.position.set(gx * 1.18, h / 2, gz * 1.28);
      box.castShadow = true; box.receiveShadow = true;
      scene.add(box);
    }
    // 2049 动态雨幕
    const rainCount = 320;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 14;
      rainPos[i * 3 + 1] = Math.random() * 9;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainPts = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xd8ccb8, map: bokehTex, size: 0.08, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(rainPts);

    const anomalies = [{ x: -3.2, z: -1.6, l: '多伦路' }, { x: 2.9, z: -2.2, l: '老场坊' }, { x: -2, z: 1.5, l: '永嘉路' }, { x: 3.1, z: 1.2, l: '外滩源' }].map((a) => {
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0x7c6852, emissive: 0x6b431c, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.25 }));
      mesh.position.set(a.x, 0.72, a.z); mesh.castShadow = true; scene.add(mesh); return { ...a, mesh, found: false };
    });

    scene.add(new THREE.AmbientLight(0x3a2d22, 1.1));
    const spot = new THREE.SpotLight(0xffcf8b, 140, 26, Math.PI / 6.5, 0.6, 1.35);
    spot.position.set(0, 8.2, 4.8); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024);
    const spotTarget = new THREE.Object3D(); scene.add(spotTarget); spot.target = spotTarget; scene.add(spot);

    const beamGeo = new THREE.ConeGeometry(1.5, 9.8, 32, 1, true); beamGeo.translate(0, -4.9, 0); beamGeo.rotateX(-Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffc87d, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.position.copy(spot.position); scene.add(beam);

    let found = 0;
    hudExpTag.textContent = '02 / SOLARIS RAIN · BLADE RUNNER 2049';
    hudTelemetry.textContent = 'BEACONS LOCKED: 0 / 4';
    scrambleText(hudTitle, '街区探照灯解码器');
    hudDesc.textContent = '扫动暖琥珀色探照灯光柱穿过雨夜粗野建筑群，锁定全部 4 处隐藏信标。';
    hudControls.innerHTML = `<button id="spReset" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">重置街区</button>`;
    document.getElementById('spReset').addEventListener('click', () => { found = 0; anomalies.forEach((a) => { a.found = false; a.mesh.material.color.setHex(0x7c6852); a.mesh.material.emissive.setHex(0x6b431c); }); hudTelemetry.textContent = 'BEACONS LOCKED: 0 / 4'; });

    let raf = 0; const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      bursts.update();
      const t = clock.getElapsedTime(), inp = getInputXY();
      const rp = rainGeo.attributes.position.array;
      for (let i = 0; i < rainCount; i++) {
        rp[i * 3 + 1] -= 0.22;
        if (rp[i * 3 + 1] < 0) rp[i * 3 + 1] = 9;
      }
      rainGeo.attributes.position.needsUpdate = true;
      spotTarget.position.x += (inp.x * 4.8 - spotTarget.position.x) * 0.14;
      spotTarget.position.z += (-inp.y * 3.2 - spotTarget.position.z) * 0.14;
      beam.lookAt(spotTarget.position);
      anomalies.forEach((a) => {
        a.mesh.rotation.y = t * 1.2;
        if (!a.found && Math.hypot(spotTarget.position.x - a.x, spotTarget.position.z - a.z) < 0.98) {
          a.found = true; found++; a.mesh.material.color.setHex(0xfff4e0); a.mesh.material.emissive.setHex(0xe6a85c); a.mesh.material.emissiveIntensity = 2.0;
          bursts.spawn(a.mesh.position, 0xffcf8b, 28); addShake(0.18); playCombo(found);
          hudTelemetry.textContent = `LOCKED: ${found} / 4 · ${a.l}`;
        }
      });
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 03 · VR 360° 外滩时空穹顶 */
  function vrDome() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.1, 100);
    camera.position.set(0, 0, 0.01); resizeCam(camera);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(14, 32, 20), new THREE.MeshBasicMaterial({ color: 0x1c2238, wireframe: true, side: THREE.BackSide, transparent: true, opacity: 0.38 }));
    scene.add(dome, makeStarfield(700, 26));
    const windows = Array.from({ length: 5 }, (_, i) => {
      const ang = (i / 5) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ color: 0x3b4466, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
      m.position.set(Math.sin(ang) * 7.5, (i % 2 ? 1.1 : -0.4), Math.cos(ang) * 7.5);
      m.lookAt(0, 0, 0);
      scene.add(m);
      return { mesh: m, lit: false, label: CITY_CLUES[i % CITY_CLUES.length] };
    });

    let litCount = 0;
    hudExpTag.textContent = '03 / VR 360° BUND DOME · HEAD TRACKING';
    hudTelemetry.textContent = 'VR PANORAMA · WINDOWS LIT: 0 / 5';
    scrambleText(hudTitle, 'VR 360° 外滩时空穹顶');
    hudDesc.textContent = '转动手机（或鼠标环视 360° 穹顶），点击悬浮的 5 扇时空记忆窗，支持右上角切换双眼 VR 分屏。';
    hudControls.innerHTML = `<button id="vrLightAll" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">重置穹顶</button>`;
    document.getElementById('vrLightAll').addEventListener('click', () => { litCount = 0; windows.forEach((w) => { w.lit = false; w.mesh.material.color.setHex(0x3b4466); }); hudTelemetry.textContent = 'WINDOWS LIT: 0 / 5'; });

    const ray = new THREE.Raycaster();
    const onClick = (e) => {
      if (e.target !== canvas) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)), camera);
      const hits = ray.intersectObjects(windows.map((w) => w.mesh));
      if (hits.length) {
        const w = windows.find((it) => it.mesh === hits[0].object);
        if (w && !w.lit) {
          w.lit = true; litCount++; w.mesh.material.color.setHex(0xa281ff);
          hudTelemetry.textContent = `WINDOWS LIT: ${litCount} / 5 · ${w.label.city}`;
          scrambleText(hudTitle, `点亮【${w.label.city} · ${w.label.title}】`);
          window.cyPlayTick?.('success');
        }
      }
    };
    canvas.addEventListener('click', onClick);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const inp = getInputXY();
      camera.rotation.order = 'YXZ';
      camera.rotation.y += (-inp.x * Math.PI - camera.rotation.y) * 0.08;
      camera.rotation.x += (inp.y * 0.85 - camera.rotation.x) * 0.08;
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('click', onClick); };
  }

  /* 04 · VR 光速穿梭隧道（银翼/2001 曲率星门：冰银+暖琥珀六边形光环 + 软光晕星尘） */
  function vrTunnel() {
    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x07090e, 0.036);
    const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.1, 80);
    camera.position.set(0, 0, 2); resizeCam(camera);
    const bursts = createBurstPool(scene);
    scene.add(createSkyDome(0x04060a, 0x0d121c, 0x1a1410), makeStarfield(560, 32));

    const rings = Array.from({ length: 24 }, (_, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.028, 8, 6), new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xd8b482 : 0x3b485c }));
      m.position.z = -i * 2.3; scene.add(m); return m;
    });
    const gates = Array.from({ length: 6 }, (_, i) => {
      const isHazard = i % 3 === 2;
      const m = new THREE.Mesh(
        isHazard ? new THREE.OctahedronGeometry(0.52, 0) : new THREE.TorusGeometry(0.62, 0.055, 8, 28),
        new THREE.MeshBasicMaterial({ color: isHazard ? 0xd9483b : 0xe8edf5 }),
      );
      if (isHazard) addNeonEdges(m, 0xff9b8a, 0.9);
      m.position.set((Math.random() - 0.5) * 3.1, (Math.random() - 0.5) * 2.1, -14 - i * 8);
      scene.add(m);
      return { mesh: m, isHazard };
    });

    let score = 0, combo = 0, shield = 3, speed = 0.28, over = false;
    let best = Number(localStorage.getItem('chein_best_tunnel') || 0);
    hudExpTag.textContent = '04 / VR HYPER TUNNEL · ARCADE VR';
    hudTelemetry.textContent = `SCORE: 0 · SHIELD: ♥♥♥ · BEST: ${best}`;
    scrambleText(hudTitle, 'VR 光速穿梭隧道');
    hudDesc.textContent = '穿过蓝色全息环触发连击加速，闪避红色晶体光障！支持手机扫码倾斜与 VR 双眼分屏。';
    hudControls.innerHTML = `<button id="tunBoost" class="cy-btn cy-btn--primary cy-btn--sm" type="button">超光速 ⚡</button><button id="tunRetry" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">重新冲刺</button>`;
    document.getElementById('tunBoost').addEventListener('click', () => { speed = speed > 0.42 ? 0.28 : 0.52; addShake(0.18); window.cyPlayTick?.('open'); });
    document.getElementById('tunRetry').addEventListener('click', () => { score = 0; combo = 0; shield = 3; speed = 0.28; over = false; hudTelemetry.textContent = `SCORE: 0 · SHIELD: ♥♥♥ · BEST: ${best}`; });

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      bursts.update();
      const inp = getInputXY();
      camera.position.x += (inp.x * 1.75 - camera.position.x) * 0.12;
      camera.position.y += (inp.y * 1.25 - camera.position.y) * 0.12;
      camera.rotation.z = -camera.position.x * 0.14;
      if (!over) {
        rings.forEach((r) => { r.position.z += speed; r.rotation.z += 0.008; if (r.position.z > 3) r.position.z -= 24 * 2.3; });
        gates.forEach((g) => {
          g.mesh.position.z += speed; g.mesh.rotation.z += 0.04; g.mesh.rotation.y += 0.03;
          const hit = Math.abs(g.mesh.position.z - camera.position.z) < 0.72 && Math.hypot(g.mesh.position.x - camera.position.x, g.mesh.position.y - camera.position.y) < 1.05;
          if (hit) {
            if (g.isHazard) {
              shield--; combo = 0; addShake(0.45); bursts.spawn(g.mesh.position, 0xff4d6d, 30); playNote(110);
              if (shield <= 0) { over = true; scrambleText(hudTitle, `护盾耗尽 · 最终得分 ${score}`); }
            } else {
              combo++; score += 100 * Math.min(5, combo); speed = Math.min(0.58, speed + 0.012);
              if (score > best) { best = score; localStorage.setItem('chein_best_tunnel', String(best)); }
              addShake(0.18); bursts.spawn(g.mesh.position, 0x89d0ff, 26); playCombo(combo);
            }
            g.mesh.position.set((Math.random() - 0.5) * 3.1, (Math.random() - 0.5) * 2.1, -48);
            hudTelemetry.textContent = `SCORE: ${score} · ×${Math.max(1, combo)} · ${'♥'.repeat(Math.max(0, shield))} · BEST: ${best}`;
          } else if (g.mesh.position.z > 3.2) {
            g.mesh.position.set((Math.random() - 0.5) * 3.1, (Math.random() - 0.5) * 2.1, -48);
          }
        });
      }
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 05 · VR 黑洞吸积盘剧场（星际穿越 Gargantua：GLSL 旋转熔金吸积盘 + 引力透镜星环 + 失重浮石） */
  function vrZeroG() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 100);
    camera.position.set(0, 0.9, 6.8); resizeCam(camera);
    scene.add(createSkyDome(0x020306, 0x080a10, 0x16100a), makeStarfield(520));

    // 黑洞事件视界 + GLSL 旋转熔金吸积盘
    const horizon = new THREE.Mesh(new THREE.SphereGeometry(1.18, 48, 48), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    const bhAura = createFresnelAura(1.36, 0xffc878, 2.6);
    const diskUniforms = { uTime: { value: 0 } };
    const disk = new THREE.Mesh(
      new THREE.RingGeometry(1.32, 3.6, 96, 8),
      new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: diskUniforms,
        vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform float uTime; varying vec3 vP; void main(){ float r=length(vP.xy); float ang=atan(vP.y,vP.x); float swirl=sin(ang*4.0 - uTime*2.2 + r*3.5)*0.5+0.5; float bands=sin(r*9.0 - uTime*3.0)*0.5+0.5; float fade=smoothstep(1.32,1.65,r)*(1.0-smoothstep(2.5,3.6,r)); vec3 col=mix(vec3(1.0,0.88,0.68), vec3(0.85,0.42,0.14), smoothstep(1.5,3.2,r)); float alpha=fade*(0.45 + swirl*0.35 + bands*0.2); gl_FragColor=vec4(col*1.45, alpha); }',
      }),
    );
    disk.rotation.x = Math.PI / 2.25;
    const lensRing = disk.clone();
    lensRing.rotation.x = 0.08;
    lensRing.scale.setScalar(0.68);
    scene.add(horizon, bhAura, disk, lensRing);

    const objs = Array.from({ length: 12 }, (_, i) => {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.18 + (i % 3) * 0.08, 0), new THREE.MeshStandardMaterial({ color: 0x262932, emissive: 0xd89b52, emissiveIntensity: 0.45, metalness: 0.8, roughness: 0.2 }));
      scene.add(m);
      return { mesh: m, rad: 2.6 + (i % 5) * 0.42, ang: (i / 12) * Math.PI * 2, spd: 0.35 + (i % 4) * 0.12, y: (Math.random() - 0.5) * 1.4 };
    });

    let dirSign = 1;
    hudExpTag.textContent = '05 / GARGANTUA · INTERSTELLAR VR';
    hudTelemetry.textContent = 'ACCRETION ORBIT · 1.0X TIME DILATION';
    scrambleText(hudTitle, 'VR 零重力黑洞剧场');
    hudDesc.textContent = '移动视角环绕《星际穿越》卡冈图雅黑洞吸积盘，点击切换引力时间反演与轨道加速。';
    hudControls.innerHTML = `<button id="zgFlip" class="cy-btn cy-btn--primary cy-btn--sm" type="button">时间反演 ⟲</button>`;
    document.getElementById('zgFlip').addEventListener('click', () => { dirSign *= -1; addShake(0.2); hudTelemetry.textContent = dirSign > 0 ? 'TIME FLOW: FORWARD' : 'TIME FLOW: REVERSED'; window.cyPlayTick?.('open'); });

    let raf = 0; const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime() * dirSign, inp = getInputXY();
      diskUniforms.uTime.value = t;
      camera.position.x += (inp.x * 2.4 - camera.position.x) * 0.06;
      camera.position.y += ((0.9 + inp.y * 1.5) - camera.position.y) * 0.06;
      camera.lookAt(0, 0, 0);
      objs.forEach((o) => {
        const a = o.ang + t * o.spd;
        o.mesh.position.set(Math.cos(a) * o.rad, o.y + Math.sin(a * 2) * 0.25, Math.sin(a) * o.rad);
        o.mesh.rotation.y += 0.02;
      });
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 06 · 体感光剑切块 SABER SLASH（熔金钨丝光剑 + 玄武岩目标 + 散景火花 + 镜头微震） */
  function saber() {
    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x090808, 0.036);
    const camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 80);
    camera.position.set(0, 0.6, 5.5); resizeCam(camera);
    const bursts = createBurstPool(scene);
    scene.add(createSkyDome(0x06070b, 0x121010, 0x211710), new THREE.AmbientLight(0x52463a, 2.0));
    const dl = new THREE.DirectionalLight(0xffe4bc, 2.4); dl.position.set(4, 6, 5); scene.add(dl);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 48), new THREE.MeshStandardMaterial({ color: 0x121318, map: concreteTex, roughness: 0.25, metalness: 0.5 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; scene.add(floor);

    const bladeGroup = new THREE.Group();
    bladeGroup.add(
      new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 3.0, 12), new THREE.MeshBasicMaterial({ color: 0xfff8ec })),
      new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 3.1, 12), new THREE.MeshBasicMaterial({ color: 0xe6b472, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending })),
    );
    bladeGroup.position.set(0, -0.4, 3.2); scene.add(bladeGroup);

    const blocks = Array.from({ length: 8 }, (_, i) => {
      const isBomb = i % 4 === 3;
      const m = new THREE.Mesh(
        isBomb ? new THREE.OctahedronGeometry(0.46, 0) : new THREE.BoxGeometry(0.68, 0.68, 0.68),
        new THREE.MeshStandardMaterial({ color: isBomb ? 0x3b1212 : 0x1e2028, map: concreteTex, emissive: isBomb ? 0x9e2218 : 0x5c4224, emissiveIntensity: 0.65, roughness: 0.35, metalness: 0.6 }),
      );
      addNeonEdges(m, isBomb ? 0xe05242 : 0xe6c38f, 0.85);
      m.position.set((Math.random() - 0.5) * 4.0, (Math.random() - 0.5) * 2.2, -6 - i * 4.5);
      scene.add(m);
      return { mesh: m, isBomb };
    });

    let score = 0, combo = 0, speed = 0.17;
    let best = Number(localStorage.getItem('chein_best_saber') || 0);
    hudExpTag.textContent = '06 / SABER SLASH · RHYTHM COMBAT';
    hudTelemetry.textContent = `SCORE: 0 · COMBO ×0 · BEST: ${best}`;
    scrambleText(hudTitle, '体感光剑切块');
    hudDesc.textContent = '挥动鼠标或扫码手机操控双层霓虹光剑：斩碎紫色方块叠加连击，避开红色棱晶炸弹！';
    hudControls.innerHTML = `<button id="sbReset" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">重置战绩</button>`;
    document.getElementById('sbReset').addEventListener('click', () => { score = 0; combo = 0; speed = 0.17; hudTelemetry.textContent = `SCORE: 0 · COMBO ×0 · BEST: ${best}`; });

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      bursts.update();
      const inp = getInputXY();
      bladeGroup.position.x += (inp.x * 2.5 - bladeGroup.position.x) * 0.28;
      bladeGroup.position.y += (inp.y * 1.45 - bladeGroup.position.y) * 0.28;
      bladeGroup.rotation.z = -inp.x * 0.92;
      blocks.forEach((b) => {
        b.mesh.position.z += speed; b.mesh.rotation.x += 0.035; b.mesh.rotation.y += 0.025;
        if (Math.abs(b.mesh.position.z - bladeGroup.position.z) < 0.78 && Math.hypot(b.mesh.position.x - bladeGroup.position.x, b.mesh.position.y - bladeGroup.position.y) < 1.18) {
          if (b.isBomb) {
            combo = 0; speed = 0.17; addShake(0.42); bursts.spawn(b.mesh.position, 0xff4d6d, 34); playNote(98);
          } else {
            combo++; score += 50 * Math.min(6, combo); speed = Math.min(0.32, 0.17 + combo * 0.008);
            if (score > best) { best = score; localStorage.setItem('chein_best_saber', String(best)); }
            addShake(0.2); bursts.spawn(b.mesh.position, 0xa281ff, 28); playCombo(combo);
          }
          hudTelemetry.textContent = `SCORE: ${score} · COMBO ×${combo} · BEST: ${best}`;
          b.mesh.position.set((Math.random() - 0.5) * 4.0, (Math.random() - 0.5) * 2.2, -31);
        } else if (b.mesh.position.z > 6) {
          if (!b.isBomb && combo > 0) { combo = 0; hudTelemetry.textContent = `SCORE: ${score} · COMBO ×0 · BEST: ${best}`; }
          b.mesh.position.set((Math.random() - 0.5) * 4.0, (Math.random() - 0.5) * 2.2, -31);
        }
      });
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 07 · VR 暗夜无人机巡航（2049 发光窗户摩天楼 + 楼顶航空红灯 + 动态 FOV 曲率提速） */
  function vrDrone() {
    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x090b10, 0.044);
    const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 80);
    camera.position.set(0, 2.2, 5); resizeCam(camera);
    const bursts = createBurstPool(scene);
    scene.add(createSkyDome(0x04060a, 0x0d121c, 0x1e1610), new THREE.AmbientLight(0x3a322a, 1.4));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 90), new THREE.MeshStandardMaterial({ color: 0x0b0d12, map: concreteTex, roughness: 0.25, metalness: 0.5 }));
    ground.rotation.x = -Math.PI / 2; scene.add(ground);

    const bMat = new THREE.MeshStandardMaterial({ color: 0x12151e, map: windowTex, emissiveMap: windowTex, emissive: 0xffcf8b, emissiveIntensity: 0.95, roughness: 0.55 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xe64838 });
    const towers = Array.from({ length: 36 }, (_, i) => {
      const h = 2.2 + (i % 6) * 1.35;
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.25, h, 1.25), bMat);
      if (i % 3 === 0) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), beaconMat);
        dot.position.y = h / 2 + 0.12; m.add(dot);
      }
      m.position.set((i % 2 ? 1 : -1) * (2.8 + (i % 4) * 1.45), h / 2, -i * 2.2); scene.add(m); return m;
    });
    const orbs = Array.from({ length: 5 }, (_, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.055, 10, 28), new THREE.MeshBasicMaterial({ color: 0xffd194 }));
      m.position.set((Math.random() - 0.5) * 3.2, 1.6 + Math.random() * 1.6, -10 - i * 10); scene.add(m); return m;
    });

    let collected = 0;
    hudExpTag.textContent = '07 / VR DRONE RECON · 2049 SKYLINE';
    hudTelemetry.textContent = 'DATA RINGS: 0 · MACH 1.0';
    scrambleText(hudTitle, 'VR 暗夜无人机巡航');
    hudDesc.textContent = '第一人称驾驶无人机低空穿越灯火通明的暗夜摩天楼群，穿越金环触发 HDR 加速冲刺！';
    hudControls.innerHTML = `<span class="fs-mono">MOVE POINTER OR TILT PHONE TO FLY</span>`;

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      bursts.update();
      const inp = getInputXY();
      const spd = Math.min(0.48, 0.24 + collected * 0.014);
      const targetFov = 65 + (spd - 0.24) * 95;
      camera.fov += (targetFov - camera.fov) * 0.08;
      camera.updateProjectionMatrix();
      camera.position.x += (inp.x * 2.2 - camera.position.x) * 0.1;
      camera.position.y += ((2.2 + inp.y * 1.2) - camera.position.y) * 0.1;
      camera.rotation.z = -inp.x * 0.24;
      towers.forEach((tw) => { tw.position.z += spd; if (tw.position.z > 8) tw.position.z -= 36 * 2.2; });
      orbs.forEach((o) => {
        o.position.z += spd; o.rotation.z += 0.05;
        if (Math.abs(o.position.z - camera.position.z) < 0.78 && Math.hypot(o.position.x - camera.position.x, o.position.y - camera.position.y) < 1.05) {
          collected++; addShake(0.18); bursts.spawn(o.position, 0xffd194, 28); playCombo(collected);
          hudTelemetry.textContent = `DATA RINGS: ${collected} · MACH ${(1 + collected * 0.08).toFixed(2)}`;
          o.position.set((Math.random() - 0.5) * 3.2, 1.6 + Math.random() * 1.6, -42);
        } else if (o.position.z > 6) o.position.set((Math.random() - 0.5) * 3.2, 1.6 + Math.random() * 1.6, -42);
      });
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 08 · 体感重力迷宫球 */
  function tiltMaze() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 60);
    camera.position.set(0, 7.2, 5.2); camera.lookAt(0, 0, 0); resizeCam(camera);
    scene.add(new THREE.AmbientLight(0x525e8c, 2));
    const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(4, 8, 4); scene.add(dl);

    const board = new THREE.Group(); scene.add(board);
    board.add(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 5.6), new THREE.MeshStandardMaterial({ color: 0x161b2c, roughness: 0.6 })));
    const goal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 24), new THREE.MeshBasicMaterial({ color: 0xa281ff }));
    goal.position.set(1.8, 0.05, -1.8); board.add(goal);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 20), new THREE.MeshStandardMaterial({ color: 0x89d0ff, metalness: 0.6, roughness: 0.2 }));
    ball.position.set(-1.8, 0.38, 1.8); board.add(ball);

    let vx = 0, vz = 0, wins = 0;
    hudExpTag.textContent = '08 / TILT LABYRINTH · GRAVITY';
    hudTelemetry.textContent = 'GOALS REACHED: 0';
    scrambleText(hudTitle, '体感重力迷宫球');
    hudDesc.textContent = '移动鼠标或倾斜扫码手机控制 3D 石板倾角，引导发光金属球滚入紫色光门。';
    hudControls.innerHTML = `<button id="mzReset" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">重置球位</button>`;
    document.getElementById('mzReset').addEventListener('click', () => { ball.position.set(-1.8, 0.38, 1.8); vx = 0; vz = 0; });

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const inp = getInputXY();
      board.rotation.z += (-inp.x * 0.22 - board.rotation.z) * 0.12;
      board.rotation.x += (-inp.y * 0.22 - board.rotation.x) * 0.12;
      vx += -board.rotation.z * 0.03; vz += board.rotation.x * 0.03;
      vx *= 0.96; vz *= 0.96;
      ball.position.x = Math.max(-2.4, Math.min(2.4, ball.position.x + vx));
      ball.position.z = Math.max(-2.4, Math.min(2.4, ball.position.z + vz));
      if (Math.hypot(ball.position.x - goal.position.x, ball.position.z - goal.position.z) < 0.55) {
        wins++; hudTelemetry.textContent = `GOALS REACHED: ${wins}`; window.cyPlayTick?.('success');
        goal.position.set((Math.random() - 0.5) * 4, 0.05, (Math.random() - 0.5) * 4);
      }
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 09 · 预制人生 3D 记忆粒子舱 */
  function particles() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
    camera.position.set(0, 0, 5.4); resizeCam(camera);
    const COUNT = 3200;
    const cur = new Float32Array(COUNT * 3), cols = new Float32Array(COUNT * 3);
    const shapes = [new Float32Array(COUNT * 3), new Float32Array(COUNT * 3), new Float32Array(COUNT * 3)];
    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      shapes[0][i3] = ((i % 16) - 7.5) * 0.22; shapes[0][i3 + 1] = ((Math.floor(i / 16) % 16) - 7.5) * 0.22; shapes[0][i3 + 2] = (Math.floor(i / 256) - 6) * 0.28;
      shapes[1][i3] = (Math.floor(i / 180) - 8.5) * 0.42 + (Math.random() - 0.5) * 0.22; shapes[1][i3 + 1] = -1.6 + Math.random() * 3.4; shapes[1][i3 + 2] = (Math.random() - 0.5) * 1.4;
      const a = (i / COUNT) * Math.PI * 16, rad = 1.3 + (i % 7) * 0.22;
      shapes[2][i3] = Math.cos(a) * rad; shapes[2][i3 + 1] = Math.sin(a * 2) * 0.85; shapes[2][i3 + 2] = Math.sin(a) * rad;
      cur[i3] = shapes[0][i3]; cur[i3 + 1] = shapes[0][i3 + 1]; cur[i3 + 2] = shapes[0][i3 + 2];
      const mix = i % 5 === 0 ? 1 : 0; cols[i3] = mix ? 0.64 : 0.9; cols[i3 + 1] = mix ? 0.52 : 0.92; cols[i3 + 2] = 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(cur, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: bokehTex, size: 0.14, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(createSkyDome(0x05070c, 0x0d111a, 0x171411), pts);

    let ch = 0;
    hudExpTag.textContent = '09 / PREBUILT LIFE · 3200 PARTICLES';
    hudTelemetry.textContent = 'CHAPTER 01 / 通勤矩阵';
    scrambleText(hudTitle, '预制人生 · 记忆粒子舱');
    hudDesc.textContent = '移动鼠标扰动 3,200 颗粒子场，切换三个章节观察标准人生如何重构为自由星环。';
    hudControls.innerHTML = `<button class="cy-btn cy-btn--primary cy-btn--sm" data-c="0">01 矩阵</button><button class="cy-btn cy-btn--ghost cy-btn--sm" data-c="1">02 天际线</button><button class="cy-btn cy-btn--ghost cy-btn--sm" data-c="2">03 星环</button>`;
    hudControls.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => {
      ch = Number(b.dataset.c); hudTelemetry.textContent = `CHAPTER 0${ch + 1}`;
      hudControls.querySelectorAll('[data-c]').forEach((x) => { x.className = `cy-btn cy-btn--sm ${Number(x.dataset.c) === ch ? 'cy-btn--primary' : 'cy-btn--ghost'}`; });
    }));

    let raf = 0; const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime(), pos = geo.attributes.position.array, tgt = shapes[ch], inp = getInputXY();
      const px = inp.x * 2.5, py = inp.y * 1.8;
      for (let i = 0; i < COUNT; i++) {
        const i3 = i * 3; let tx = tgt[i3], ty = tgt[i3 + 1], tz = tgt[i3 + 2];
        const dx = pos[i3] - px, dy = pos[i3 + 1] - py, d2 = dx * dx + dy * dy;
        if (d2 < 1.2) { const p = (1.2 - d2) * 0.22; tx += dx * p; ty += dy * p; }
        pos[i3] += (tx - pos[i3]) * 0.065; pos[i3 + 1] += (ty - pos[i3 + 1]) * 0.065; pos[i3 + 2] += (tz - pos[i3 + 2]) * 0.065;
      }
      geo.attributes.position.needsUpdate = true;
      pts.rotation.y = t * 0.12 + inp.x * 0.3;
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 10 · 命运二十面骰 D20 */
  function d20() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
    camera.position.set(0, 0.2, 5.2); resizeCam(camera);
    const group = new THREE.Group(); scene.add(group);
    group.add(
      new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 0), new THREE.MeshStandardMaterial({ color: 0x161926, roughness: 0.22, metalness: 0.78 })),
      new THREE.Mesh(new THREE.IcosahedronGeometry(1.48, 0), new THREE.MeshBasicMaterial({ color: 0xa281ff, wireframe: true, transparent: true, opacity: 0.75 })),
    );
    scene.add(new THREE.AmbientLight(0x5b6491, 1.5));
    const p1 = new THREE.PointLight(0xa281ff, 35, 18); p1.position.set(3, 3, 4); scene.add(p1);
    let vx = 0.008, vy = 0.012, rolling = false;
    hudExpTag.textContent = '10 / D20 FATE · PROBABILITY';
    hudTelemetry.textContent = 'CLICK OR PRESS SPACE';
    scrambleText(hudTitle, '命运二十面骰 D20');
    hudDesc.textContent = '点击「掷出命运骰」或按空格键，让 3D 晶体二十面骰抽取你的下一场真实城市奇遇。';
    hudControls.innerHTML = `<button id="d20Btn" class="cy-btn cy-btn--primary cy-btn--sm" type="button">掷出命运骰 🎲</button><a class="cy-btn cy-btn--ghost cy-btn--sm" href="/d20.html">独立 D20 页 →</a>`;
    const roll = () => {
      if (rolling) return; rolling = true; vx = 0.35; vy = 0.42; window.cyPlayTick?.('open');
      setTimeout(() => {
        const val = 1 + Math.floor(Math.random() * 20), c = CITY_CLUES[val % CITY_CLUES.length];
        rolling = false; hudTelemetry.textContent = `RESULT: ${val} / 20 · ${c.city}`;
        scrambleText(hudTitle, `掷出 ${val} 点 · 【${c.city}】`);
        hudDesc.innerHTML = `${c.msg} <a class="cy-link" href="/topic.html?id=${c.id}">前往《${c.title}》→</a>`;
        window.cyPlayTick?.('success');
      }, 850);
    };
    document.getElementById('d20Btn').addEventListener('click', roll);
    const onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); roll(); } };
    window.addEventListener('keydown', onKey);
    let raf = 0;
    const animate = () => { raf = requestAnimationFrame(animate); group.rotation.x += vx; group.rotation.y += vy; vx += (0.006 - vx) * 0.04; vy += (0.01 - vy) * 0.04; renderFrame(scene, camera); };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); window.removeEventListener('keydown', onKey); };
  }

  /* 11 · 声纳雷达三角定位 */
  function sonar() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 100);
    camera.position.set(0, 6.8, 4.6); camera.lookAt(0, 0, 0); resizeCam(camera);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(3.6, 64), new THREE.MeshBasicMaterial({ color: 0x090d18 }));
    disc.rotation.x = -Math.PI / 2; scene.add(disc);
    for (let r = 0.9; r <= 3.6; r += 0.9) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.015, r, 64), new THREE.MeshBasicMaterial({ color: 0x2c3554, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; scene.add(ring);
    }
    const pivot = new THREE.Group();
    const sweep = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.04), new THREE.MeshBasicMaterial({ color: 0x89d0ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    sweep.rotation.x = -Math.PI / 2; sweep.position.set(1.8, 0.02, 0); pivot.add(sweep); scene.add(pivot);
    const target = new THREE.Vector3((Math.random() - 0.5) * 4.2, 0.06, (Math.random() - 0.5) * 4.2);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), new THREE.MeshBasicMaterial({ color: 0xa281ff, transparent: true, opacity: 0 }));
    beacon.position.copy(target); scene.add(beacon);

    const pulses = []; let pings = 0, found = false;
    hudExpTag.textContent = '11 / SONAR PULSE · RADAR';
    hudTelemetry.textContent = 'CLICK RADAR TO PING';
    scrambleText(hudTitle, '声纳雷达三角定位');
    hudDesc.textContent = '点击 3D 暗夜雷达盘发射声纳脉冲，根据距离回波精准定位隐藏城市据点。';
    hudControls.innerHTML = `<button id="snReset" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">重新隐藏</button>`;
    document.getElementById('snReset').addEventListener('click', () => { target.set((Math.random() - 0.5) * 4.2, 0.06, (Math.random() - 0.5) * 4.2); beacon.position.copy(target); beacon.material.opacity = 0; pings = 0; found = false; hudTelemetry.textContent = 'CLICK RADAR TO PING'; });

    const ray = new THREE.Raycaster();
    const onClick = (e) => {
      if (e.target !== canvas || found) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)), camera);
      const hits = ray.intersectObject(disc); if (!hits.length) return;
      const pt = hits[0].point; pings++;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.12, 32), new THREE.MeshBasicMaterial({ color: 0x89d0ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(pt.x, 0.03, pt.z); scene.add(ring); pulses.push({ mesh: ring, s: 1 });
      const dist = Math.hypot(pt.x - target.x, pt.z - target.z);
      if (dist < 0.72) { found = true; beacon.material.opacity = 1; hudTelemetry.textContent = `LOCKED IN ${pings} PINGS`; scrambleText(hudTitle, `据点已定位（${pings} 次声纳）`); window.cyPlayTick?.('success'); }
      else { hudTelemetry.textContent = `PING #${pings} · DIST: ${(dist * 120).toFixed(0)}m`; window.cyPlayTick?.('tap'); }
    };
    canvas.addEventListener('click', onClick);
    let raf = 0; const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate); pivot.rotation.y = -clock.getElapsedTime() * 1.1;
      for (let i = pulses.length - 1; i >= 0; i--) {
        pulses[i].s += 0.16; pulses[i].mesh.scale.setScalar(pulses[i].s); pulses[i].mesh.material.opacity *= 0.94;
        if (pulses[i].mesh.material.opacity < 0.02) { scene.remove(pulses[i].mesh); pulses.splice(i, 1); }
      }
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('click', onClick); };
  }

  /* 12 · 城市频率调谐器 */
  function tuner() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
    camera.position.set(0, 2.2, 6.2); camera.lookAt(0, 0, 0); resizeCam(camera);
    const N = 64;
    const tGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: N }, (_, i) => new THREE.Vector3((i / (N - 1) - 0.5) * 8, 0, -0.4)));
    const uGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: N }, (_, i) => new THREE.Vector3((i / (N - 1) - 0.5) * 8, 0, 0.4)));
    scene.add(new THREE.Line(tGeo, new THREE.LineBasicMaterial({ color: 0xa281ff })), new THREE.Line(uGeo, new THREE.LineBasicMaterial({ color: 0x89d0ff })));
    let uF = 1.4, uA = 0.6, synced = false;
    hudExpTag.textContent = '12 / SIGNAL TUNER · WAVEFORM';
    hudTelemetry.textContent = 'SYNC: 42%';
    scrambleText(hudTitle, '城市频率调谐器');
    hudDesc.textContent = '调整频率与振幅滑块，使青色波形与紫色加密电台频道重合（≥94% 解码）。';
    hudControls.innerHTML = `<label class="fs-slider-wrap">FREQ <input id="tf" type="range" min="1" max="4.5" step="0.1" value="1.4" /></label><label class="fs-slider-wrap">AMP <input id="ta" type="range" min="0.3" max="1.8" step="0.05" value="0.6" /></label>`;
    document.getElementById('tf').addEventListener('input', (e) => { uF = Number(e.target.value); });
    document.getElementById('ta').addEventListener('input', (e) => { uA = Number(e.target.value); });
    let raf = 0; const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime(), tp = tGeo.attributes.position.array, up = uGeo.attributes.position.array;
      for (let i = 0; i < N; i++) {
        const x = (i / (N - 1) - 0.5) * 8;
        tp[i * 3 + 1] = Math.sin(x * 2.6 + t * 2.2) * 1.15; up[i * 3 + 1] = Math.sin(x * uF + t * 2.2) * uA;
      }
      tGeo.attributes.position.needsUpdate = true; uGeo.attributes.position.needsUpdate = true;
      const acc = Math.max(0, Math.min(100, Math.round((1 - (Math.abs(uF - 2.6) * 0.45 + Math.abs(uA - 1.15) * 0.55)) * 100)));
      hudTelemetry.textContent = `SYNC: ${acc}%`;
      if (acc >= 94 && !synced) { synced = true; scrambleText(hudTitle, '频段已锁定 · 94.7MHz'); window.cyPlayTick?.('success'); }
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 13 · 光路建筑迷宫 */
  function monolith() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
    camera.position.set(0, 2.2, 7.2); camera.lookAt(0, 0, 0); resizeCam(camera);
    scene.add(new THREE.AmbientLight(0x455078, 1.8));
    const dl = new THREE.DirectionalLight(0xffffff, 2.4); dl.position.set(4, 6, 5); scene.add(dl);
    const pivot = new THREE.Group(); scene.add(pivot);
    const mat = new THREE.MeshStandardMaterial({ color: 0x1b2032, roughness: 0.35, metalness: 0.5 });
    const glow = new THREE.MeshBasicMaterial({ color: 0xa281ff });
    [-1.9, 0, 1.9].forEach((x, idx) => {
      const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.42), mat), new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 0.46), glow));
      g.position.set(x, (idx - 1) * 0.25, (idx - 1) * 1.1); pivot.add(g);
    });
    let rotY = 0.85, solved = false;
    hudExpTag.textContent = '13 / MONOLITH SHIFT · PERSPECTIVE';
    hudTelemetry.textContent = 'ALIGN ALL 3 LIGHT PATHS';
    scrambleText(hudTitle, '光路建筑迷宫');
    hudDesc.textContent = '拖动角度滑块，在 3D 视错觉角度下将 3 块浮石的紫色光路对齐为一条直线。';
    hudControls.innerHTML = `<label class="fs-slider-wrap">ANGLE <input id="ma" type="range" min="-1.5" max="1.5" step="0.02" value="0.85" /></label>`;
    document.getElementById('ma').addEventListener('input', (e) => { rotY = Number(e.target.value); });
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      pivot.rotation.y += (rotY - pivot.rotation.y) * 0.12;
      if (Math.abs(pivot.rotation.y) < 0.08 && !solved) { solved = true; glow.color.setHex(0x89d0ff); hudTelemetry.textContent = 'CONNECTED · 100%'; scrambleText(hudTitle, '建筑光路已连通'); window.cyPlayTick?.('success'); }
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 14 · 六城星轨连线 */
  function constellation() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 100);
    camera.position.set(0, 0, 7.2); resizeCam(camera);
    scene.add(makeStarfield(300));
    const defs = [{ n: '上海', p: [2.4, -0.4, 0.2] }, { n: '杭州', p: [1.6, -1.2, -0.3] }, { n: '南京', p: [1.2, 0.3, 0.5] }, { n: '天津', p: [1.3, 2, -0.2] }, { n: '西安', p: [-1.5, 0.7, 0.4] }, { n: '厦门', p: [1.1, -2.3, 0.1] }];
    const nodes = defs.map((d, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 20), new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffffff : 0x565f82 }));
      m.position.set(...d.p); scene.add(m); return { ...d, mesh: m };
    });
    let step = 0, lineObj = null; const pts = [];
    hudExpTag.textContent = '14 / CONSTELLATION · 6 CITIES';
    hudTelemetry.textContent = 'NEXT: 01 上海 (0 / 6)';
    scrambleText(hudTitle, '六城星轨连线');
    hudDesc.textContent = '按白色脉冲顺序依次点击 3D 空间中的 6 座城瘾开放城市节点，激活全域星轨。';
    hudControls.innerHTML = `<button id="cnR" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">重置星轨</button>`;
    document.getElementById('cnR').addEventListener('click', () => { step = 0; pts.length = 0; if (lineObj) { scene.remove(lineObj); lineObj = null; } nodes.forEach((n, i) => n.mesh.material.color.setHex(i === 0 ? 0xffffff : 0x565f82)); hudTelemetry.textContent = 'NEXT: 01 上海 (0 / 6)'; });
    const ray = new THREE.Raycaster();
    const onClick = (e) => {
      if (e.target !== canvas || step >= nodes.length) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)), camera);
      const hits = ray.intersectObjects(nodes.map((n) => n.mesh));
      if (hits.length && hits[0].object === nodes[step].mesh) {
        nodes[step].mesh.material.color.setHex(0x89d0ff); pts.push(nodes[step].mesh.position.clone());
        if (lineObj) scene.remove(lineObj);
        if (pts.length >= 2) { lineObj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xa281ff })); scene.add(lineObj); }
        step++; window.cyPlayTick?.('success');
        if (step < nodes.length) { nodes[step].mesh.material.color.setHex(0xffffff); hudTelemetry.textContent = `NEXT: 0${step + 1} ${nodes[step].n} (${step} / 6)`; }
        else { hudTelemetry.textContent = 'NETWORK ONLINE · 6 / 6'; scrambleText(hudTitle, '六城现实星轨已贯通'); }
      }
    };
    canvas.addEventListener('click', onClick);
    let raf = 0; const clock = new THREE.Clock();
    const animate = () => { raf = requestAnimationFrame(animate); const t = clock.getElapsedTime(); nodes.forEach((n, i) => n.mesh.scale.setScalar(i === step ? 1.25 + Math.sin(t * 5) * 0.16 : 1)); renderFrame(scene, camera); };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('click', onClick); };
  }

  /* 15 · 激光棱镜折射 PRISM LASER */
  function prismLaser() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 60);
    camera.position.set(0, 6.5, 4.2); camera.lookAt(0, 0, 0); resizeCam(camera);
    scene.add(new THREE.GridHelper(16, 16, 0x2a314d, 0x111524));
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.2, 3), new THREE.MeshBasicMaterial({ color: 0x89d0ff, wireframe: true }));
    scene.add(prism);
    const target = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), new THREE.MeshBasicMaterial({ color: 0xa281ff }));
    target.position.set(2.8, 0.4, -2.2); scene.add(target);
    const beamIn = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-4, 0.4, 0), new THREE.Vector3(0, 0.4, 0)]), new THREE.LineBasicMaterial({ color: 0xffffff }));
    const outGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.4, 0), new THREE.Vector3(3.5, 0.4, 2)]);
    const beamOut = new THREE.Line(outGeo, new THREE.LineBasicMaterial({ color: 0x89d0ff }));
    scene.add(beamIn, beamOut);

    let angle = 0.4, locked = false;
    hudExpTag.textContent = '15 / PRISM LASER · OPTICS';
    hudTelemetry.textContent = 'ROTATE PRISM TO HIT TARGET';
    scrambleText(hudTitle, '激光棱镜折射');
    hudDesc.textContent = '点击「旋转棱镜」或拖动角度滑块，将折射激光束精准命中右上方紫色接收核心。';
    hudControls.innerHTML = `<label class="fs-slider-wrap">PRISM <input id="prA" type="range" min="-3.14" max="3.14" step="0.03" value="0.4" /></label>`;
    document.getElementById('prA').addEventListener('input', (e) => { angle = Number(e.target.value); });
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      prism.rotation.y = angle;
      const dx = Math.cos(angle) * 4.5, dz = Math.sin(angle) * 4.5;
      const arr = outGeo.attributes.position.array; arr[3] = dx; arr[5] = dz; outGeo.attributes.position.needsUpdate = true;
      const targetAngle = Math.atan2(-2.2, 2.8);
      if (Math.abs(angle - targetAngle) < 0.12 && !locked) {
        locked = true; target.material.color.setHex(0xffffff); hudTelemetry.textContent = 'TARGET LOCKED · LASER SYNC'; scrambleText(hudTitle, '光学折射校准完成'); window.cyPlayTick?.('success');
      }
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 16 · 暗夜时钟校准 CHRONO DIAL */
  function chronoDial() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 60);
    camera.position.set(0, 0, 6.4); resizeCam(camera);
    const rings = [1.2, 1.85, 2.5].map((r, idx) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.RingGeometry(r - 0.04, r, 64), new THREE.MeshBasicMaterial({ color: 0x3b4466, side: THREE.DoubleSide })));
      const notch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.1), new THREE.MeshBasicMaterial({ color: 0xa281ff }));
      notch.position.y = r; g.add(notch); scene.add(g);
      return { g, notch, speed: (idx + 1) * 0.024 * (idx % 2 ? -1 : 1), locked: false };
    });
    const refMarker = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    refMarker.position.y = 2.9; scene.add(refMarker);

    let activeRing = 0;
    hudExpTag.textContent = '16 / CHRONO DIAL · TIMING LOCK';
    hudTelemetry.textContent = 'LOCK RINGS AT 12 O’CLOCK (0 / 3)';
    scrambleText(hudTitle, '暗夜时钟校准');
    hudDesc.textContent = '当紫色刻度转到正上方白色基准线时点击「锁定当前环」，依次锁停全部 3 层时钟光环。';
    hudControls.innerHTML = `<button id="cdLock" class="cy-btn cy-btn--primary cy-btn--sm" type="button">锁定当前环</button><button id="cdReset" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">重置</button>`;
    document.getElementById('cdLock').addEventListener('click', () => {
      if (activeRing >= 3) return;
      const r = rings[activeRing];
      const norm = Math.abs(((r.g.rotation.z % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      if (Math.abs(norm - Math.PI) < 0.45 || norm < 0.45) {
        r.locked = true; r.g.rotation.z = 0; r.notch.material.color.setHex(0x89d0ff); activeRing++;
        hudTelemetry.textContent = `RINGS LOCKED: ${activeRing} / 3`; window.cyPlayTick?.('success');
        if (activeRing === 3) scrambleText(hudTitle, '时间密门已校准开启');
      } else { window.cyPlayTick?.('error'); hudTelemetry.textContent = 'MISSED · TRY AGAIN'; }
    });
    document.getElementById('cdReset').addEventListener('click', () => { activeRing = 0; rings.forEach((r) => { r.locked = false; r.notch.material.color.setHex(0xa281ff); }); hudTelemetry.textContent = 'RINGS LOCKED: 0 / 3'; });
    let raf = 0;
    const animate = () => { raf = requestAnimationFrame(animate); rings.forEach((r) => { if (!r.locked) r.g.rotation.z += r.speed; }); renderFrame(scene, camera); };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 17 · 建筑声波矩阵 AUDIO MATRIX */
  function audioMatrix() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 60);
    camera.position.set(0, 6.2, 7.6); camera.lookAt(0, 0, 0); resizeCam(camera);
    scene.add(new THREE.AmbientLight(0x4b5685, 2));
    const dl = new THREE.DirectionalLight(0xa281ff, 2.5); dl.position.set(5, 8, 5); scene.add(dl);

    const bars = [];
    const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3];
    for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1, 0.52), new THREE.MeshStandardMaterial({ color: 0x262f4d, roughness: 0.4 }));
      m.position.set((x - 3.5) * 0.78, 0.5, (z - 3.5) * 0.78); scene.add(m);
      bars.push({ mesh: m, x, z, energy: 0 });
    }
    hudExpTag.textContent = '17 / AUDIO MATRIX · PENTATONIC 3D';
    hudTelemetry.textContent = 'CLICK ANY TOWER TO PLAY WAVE';
    scrambleText(hudTitle, '建筑声波矩阵');
    hudDesc.textContent = '点击 8×8 3D 城市楼柱演奏五声音阶，并向四周激起物理声波涟漪。';
    hudControls.innerHTML = `<button id="amPulse" class="cy-btn cy-btn--primary cy-btn--sm" type="button">触发全场脉冲</button>`;
    const triggerWave = (cx, cz) => {
      playNote(scale[Math.abs(cx + cz) % scale.length]);
      bars.forEach((b) => { const d = Math.hypot(b.x - cx, b.z - cz); setTimeout(() => { b.energy = 2.4 / (1 + d * 0.35); }, d * 45); });
    };
    document.getElementById('amPulse').addEventListener('click', () => triggerWave(3.5, 3.5));
    const ray = new THREE.Raycaster();
    const onClick = (e) => {
      if (e.target !== canvas) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)), camera);
      const hits = ray.intersectObjects(bars.map((b) => b.mesh));
      if (hits.length) { const b = bars.find((it) => it.mesh === hits[0].object); if (b) triggerWave(b.x, b.z); }
    };
    canvas.addEventListener('click', onClick);
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      bars.forEach((b) => {
        b.energy *= 0.92; const h = 0.35 + b.energy;
        b.mesh.scale.y = h; b.mesh.position.y = h / 2;
        b.mesh.material.color.setHex(b.energy > 0.6 ? 0xa281ff : 0x262f4d);
      });
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('click', onClick); };
  }

  /* 18 · 磁力粒子雕塑 MAGNETIC ORB */
  function magneticOrb() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 80);
    camera.position.set(0, 0, 5.6); resizeCam(camera);
    const N = 1800, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) pos[i] = (Math.random() - 0.5) * 4.5;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x89d0ff, size: 0.045, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }));
    scene.add(pts);
    let polarity = 1;
    hudExpTag.textContent = '18 / MAGNETIC ORB · 1800 PARTICLES';
    hudTelemetry.textContent = 'MODE: GRAVITY ATTRACT';
    scrambleText(hudTitle, '磁力粒子雕塑');
    hudDesc.textContent = '1,800 颗粒子受中心磁核支配，点击按钮切换「引力坍缩」与「超新星斥力爆发」。';
    hudControls.innerHTML = `<button id="mgToggle" class="cy-btn cy-btn--primary cy-btn--sm" type="button">切换磁极 ±</button>`;
    document.getElementById('mgToggle').addEventListener('click', () => { polarity *= -1; hudTelemetry.textContent = polarity > 0 ? 'MODE: ATTRACT' : 'MODE: SUPERNOVA REPEL'; window.cyPlayTick?.('open'); });
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const a = geo.attributes.position.array, inp = getInputXY();
      const cx = inp.x * 1.4, cy = inp.y * 1.1;
      for (let i = 0; i < N; i++) {
        const i3 = i * 3, dx = cx - a[i3], dy = cy - a[i3 + 1], dz = -a[i3 + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.18;
        const f = polarity * 0.0045 / d;
        vel[i3] = (vel[i3] + dx * f) * 0.96; vel[i3 + 1] = (vel[i3 + 1] + dy * f) * 0.96; vel[i3 + 2] = (vel[i3 + 2] + dz * f) * 0.96;
        a[i3] += vel[i3]; a[i3 + 1] += vel[i3 + 1]; a[i3 + 2] += vel[i3 + 2];
      }
      geo.attributes.position.needsUpdate = true;
      pts.rotation.y += 0.004;
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  /* 19 · 密码魔方阵列 CIPHER CUBE */
  function cipherCube() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 60);
    camera.position.set(3.2, 2.8, 5.2); camera.lookAt(0, 0, 0); resizeCam(camera);
    scene.add(new THREE.AmbientLight(0x525e8c, 2));
    const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(5, 6, 5); scene.add(dl);
    const root = new THREE.Group(); scene.add(root);
    const cubes = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.66), new THREE.MeshStandardMaterial({ color: 0x1b2135, roughness: 0.35, metalness: 0.5 }));
      m.position.set(x * 0.78, y * 0.78, z * 0.78); root.add(m); cubes.push({ mesh: m, on: false });
    }
    let lit = 0;
    hudExpTag.textContent = '19 / CIPHER CUBE · 3×3×3 MATRIX';
    hudTelemetry.textContent = 'CELLS ACTIVATED: 0 / 9';
    scrambleText(hudTitle, '密码魔方阵列');
    hudDesc.textContent = '点击 3×3×3 暗黑密码魔方任意单元点亮能量核心，点亮 9 块即可完成解码。';
    hudControls.innerHTML = `<button id="ccR" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">重置魔方</button>`;
    document.getElementById('ccR').addEventListener('click', () => { lit = 0; cubes.forEach((c) => { c.on = false; c.mesh.material.color.setHex(0x1b2135); }); hudTelemetry.textContent = 'CELLS ACTIVATED: 0 / 9'; });
    const ray = new THREE.Raycaster();
    const onClick = (e) => {
      if (e.target !== canvas) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)), camera);
      const hits = ray.intersectObjects(cubes.map((c) => c.mesh));
      if (hits.length) {
        const c = cubes.find((it) => it.mesh === hits[0].object);
        if (c && !c.on) { c.on = true; lit++; c.mesh.material.color.setHex(0xa281ff); hudTelemetry.textContent = `CELLS ACTIVATED: ${lit} / 9`; playNote(340 + lit * 45); if (lit >= 9) scrambleText(hudTitle, '密码魔方解码完成'); }
      }
    };
    canvas.addEventListener('click', onClick);
    let raf = 0;
    const animate = () => { raf = requestAnimationFrame(animate); const inp = getInputXY(); root.rotation.y += 0.006 + inp.x * 0.012; root.rotation.x += (inp.y * 0.4 - root.rotation.x) * 0.06; renderFrame(scene, camera); };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('click', onClick); };
  }

  /* 20 · 霓虹摩斯灯塔 MORSE BEACON */
  function morseBeacon() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 60);
    camera.position.set(0, 1.4, 6.4); camera.lookAt(0, 0.8, 0); resizeCam(camera);
    scene.add(makeStarfield(400), new THREE.GridHelper(24, 24, 0x262e49, 0x101322));
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 2.8, 8), new THREE.MeshBasicMaterial({ color: 0x232b45, wireframe: true }));
    tower.position.y = 1.4; scene.add(tower);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), new THREE.MeshBasicMaterial({ color: 0x3b4466 }));
    bulb.position.y = 2.95; scene.add(bulb);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.65, 36), new THREE.MeshBasicMaterial({ color: 0x89d0ff, transparent: true, opacity: 0.12, side: THREE.DoubleSide }));
    halo.position.y = 2.95; scene.add(halo);

    let signalOn = false, codeStr = '';
    hudExpTag.textContent = '20 / MORSE BEACON · LIGHT TELEGRAPH';
    hudTelemetry.textContent = 'CODE: READY';
    scrambleText(hudTitle, '霓虹摩斯灯塔');
    hudDesc.textContent = '点按发报按钮向城市夜空发送短/长摩斯光束，或一键播放「CHEIN SHANGHAI」电波。';
    hudControls.innerHTML = `<button id="msDot" class="cy-btn cy-btn--primary cy-btn--sm" type="button">短光 · (DOT)</button><button id="msDash" class="cy-btn cy-btn--ghost cy-btn--sm" type="button">长光 — (DASH)</button>`;
    const flash = (ms, ch) => {
      signalOn = true; codeStr = (codeStr + ch).slice(-16); hudTelemetry.textContent = `CODE: ${codeStr}`;
      playNote(ms > 200 ? 520 : 680);
      setTimeout(() => { signalOn = false; }, ms);
    };
    document.getElementById('msDot').addEventListener('click', () => flash(130, '·'));
    document.getElementById('msDash').addEventListener('click', () => flash(320, '—'));
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      bulb.material.color.setHex(signalOn ? 0xffffff : 0x3b4466);
      halo.scale.setScalar(signalOn ? 2.4 : 1.0);
      halo.material.opacity = signalOn ? 0.72 : 0.14;
      tower.rotation.y += 0.005;
      renderFrame(scene, camera);
    };
    const onResize = () => resizeCam(camera);
    window.addEventListener('resize', onResize); animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }

  return {
    planes, spotlight, 'vr-dome': vrDome, 'vr-tunnel': vrTunnel, 'vr-zerog': vrZeroG,
    saber, 'vr-drone': vrDrone, 'tilt-maze': tiltMaze, particles, d20,
    sonar, tuner, monolith, constellation, 'prism-laser': prismLaser,
    'chrono-dial': chronoDial, 'audio-matrix': audioMatrix, 'magnetic-orb': magneticOrb,
    'cipher-cube': cipherCube, 'morse-beacon': morseBeacon,
  };
}
