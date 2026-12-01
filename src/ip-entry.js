import './styles/ip-motion.css';
import { cubeCarouselStyles, cubeCarouselMarkup, bindCubeCarousel, readSavedCubeIndex } from './ip-cube-carousel.js';

const root = document.querySelector('#next-scene');
const params = new URLSearchParams(window.location.search);
const activeProjectId = params.get('project');
const detailMode = Boolean(activeProjectId);

const navItems = [
  ['about', 'about'],
  ['how to play', 'how-to-play'],
  ['features', 'features'],
  ['media', 'media'],
  ['archives', 'related-archives']
];

const ipStoryCopy = [
  '你可以在城瘾中创建或选择你喜欢的剧情，在路线的探索过程中，每一条街道 ，每一条路线，都是一次新的故事体验',
  '我们汇集了大量剧本杀，mmorpg的创作者，尽可能的创作出有趣的，完整的，可以交互的剧情，希望在相同的现实道路中有不同的故事体验，魔幻现实主义的，超现实主义的，侦探，恐怖，',
  '一条街道，留下了多少的故事，留下曾经的历史，鲁迅在这里书写，胡适在这里对话，在《暗长安》中 你可以和唐玄宗聊天，走过他走过的路，与杨贵妃聊天，也可以与唐僧聊聊，在去西天之前，还要准备什么。',
  '在《浮生若梦》这个主题中，我们尝试了一种新的玩法，将龙与地下城的随机属性加入到整个主题中，路线中有随机的各种故事情节和线上npc等待你解锁，多种开放性结局让你在同一条道路上可以有更加完整的体验，或许只有三周目之后，才完整的解锁故事的结局。',
  '我们也有简单并不复杂剧情的城市路线，《百年老店》主题串联城市多家老字号，探访老奶奶的非遗文化，《五十六分之一》串联城市多种民族文化店铺，《人间技艺课》可以带你免费体验多个技能，你可以和你的亲朋好友一起，在城市中发掘有趣的主题，让你上瘾！让城市上瘾！',
  '你现在可以选择城市定向主题：在规定的时间有俱乐部和你一起玩，也可以选择：自由探索主题，自己在规定时间内，任意自己探索或和朋友组队！'
];

const caseAssets = {
  street: '/assets/case-detective/shanghai-native-quarter.jpg',
  alley: '/assets/case-detective/longmen-cun.jpg',
  diary: '/assets/case-detective/detective-diary-page.jpg',
  noir: '/assets/case-detective/noir-figure.jpg',
  nanjingRoad: '/assets/case-citywalk/nanjing-road-pedestrians.jpg',
  nanjingSide: '/assets/case-citywalk/nanjing-side-street.jpg',
  nightStreet: '/assets/case-citywalk/shanghai-night-street.jpg',
  fuzhouRoad: '/assets/case-citywalk/fuzhou-henan-road.jpg',
  peoplesSquare: '/assets/case-citywalk/peoples-square-night.jpg',
  bund: '/assets/case-citywalk/bund-walk.jpg'
  ,
  crosswalkPeople: '/assets/case-citywalk/shanghai-crosswalk-people.jpg',
  nanjingEveningPeople: '/assets/case-citywalk/nanjing-pedestrian-evening.jpg',
  nanjingPeopleZone: '/assets/case-citywalk/nanjing-pedestrian-zone.jpg',
  gameLaneWalk: '/assets/case-game/chapter-01-lane-walk.jpg',
  gamePhotoCheck: '/assets/case-game/chapter-02-photo-check.jpg',
  gamePagerWalk: '/assets/case-game/chapter-03-pager-walk.jpg',
  gameBookshopClue: '/assets/case-game/chapter-04-bookshop-clue.jpg',
  gameBundFinal: '/assets/case-game/chapter-05-bund-final.jpg',
  xhsCover: '/assets/case-xhs/xhs-cover.jpg',
  xhsChapter01: '/assets/case-xhs/xhs-chapter-01.jpg',
  xhsChapter02: '/assets/case-xhs/xhs-chapter-02.jpg',
  xhsChapter03: '/assets/case-xhs/xhs-chapter-03.jpg',
  xhsChapter04: '/assets/case-xhs/xhs-chapter-04.jpg',
  xhsChapter05: '/assets/case-xhs/xhs-chapter-05.jpg',
  refStartPacket: '/assets/case-citywalk-ref/cropped/IMG_9542-crop.jpg',
  refNightPacket: '/assets/case-citywalk-ref/cropped/IMG_9543-crop.jpg',
  refNightStreet: '/assets/case-citywalk-ref/cropped/IMG_9544-crop.jpg',
  refDetectiveCard: '/assets/case-citywalk-ref/cropped/IMG_9545-crop.jpg',
  refWalkingBooklet: '/assets/case-citywalk-ref/cropped/IMG_9546-crop.jpg',
  refMapDocument: '/assets/case-citywalk-ref/cropped/IMG_9547-crop.jpg',
  refStreetEvidence: '/assets/case-citywalk-ref/cropped/IMG_9551-crop.jpg',
  refRouteMap: '/assets/case-citywalk-ref/cropped/IMG_9554-crop.jpg',
  refWalker: '/assets/case-citywalk-ref/cropped/IMG_9557-crop.jpg'
};

function metaStrip(meta) {
  if (!meta) return '';
  const cells = [
    ['TYPE', meta.type], ['STATUS', meta.status], ['PLAYERS', meta.players],
    ['DURATION', meta.duration], ['CITY', meta.city]
  ].filter(([, v]) => v);
  if (!cells.length) return '';
  return `<div class="ip-meta-strip">${cells.map(([k, v]) => `<div class="ip-meta-cell"><span class="ip-meta-k">${k}</span><span class="ip-meta-v">${v}</span></div>`).join('')}</div>`;
}

function renderArchiveCard(item) {
  const ph = `<div class="ip-arch-cover" data-glyph="${(item.title || '◇').slice(0, 1)}"></div>`;
  const body = `<span class="ip-arch-type">${item.type || ''}</span><strong class="ip-arch-title">${item.title}</strong><span class="ip-arch-status">${item.status || (item.href ? '打开 →' : '')}</span>`;
  return item.href && !item.status
    ? `<a class="ip-arch-card is-live" href="${item.href}">${ph}${body}</a>`
    : `<div class="ip-arch-card is-soon" role="group" aria-label="${item.title}（${item.status || '即将上线'}）">${ph}${body}</div>`;
}

// 横向档案 rail 交互(P2):左右按钮 / 鼠标拖拽 / 键盘 ← → / 序号计数。
// 触控交给原生横向滚动(不阻塞页面纵向滚动);鼠标才走拖拽。
function setupArchiveRail() {
  const rail = document.querySelector('[data-archive-rail]');
  if (!rail) return;
  const cards = Array.from(rail.children);
  if (!cards.length) return;
  const ctrl = document.querySelector('[data-rail-ctrl]');
  const prevBtn = document.querySelector('[data-rail-prev]');
  const nextBtn = document.querySelector('[data-rail-next]');
  const countEl = document.querySelector('[data-rail-count]');
  const total = cards.length;
  const pad = n => String(n).padStart(2, '0');

  function step() {
    const a = cards[0].getBoundingClientRect();
    const b = cards[1] ? cards[1].getBoundingClientRect() : null;
    return b ? (b.left - a.left) : (a.width + 16);
  }
  function currentIndex() {
    const railLeft = rail.getBoundingClientRect().left;
    let idx = 0, best = Infinity;
    cards.forEach((c, i) => {
      const d = Math.abs(c.getBoundingClientRect().left - railLeft);
      if (d < best) { best = d; idx = i; }
    });
    return idx;
  }
  function refresh() {
    const max = rail.scrollWidth - rail.clientWidth - 1;
    // 内容能放下时(无溢出)直接隐藏控件,避免出现一排禁用按钮
    if (ctrl) ctrl.hidden = total <= 1 || max <= 1;
    if (countEl) countEl.textContent = `${pad(currentIndex() + 1)} / ${pad(total)}`;
    if (prevBtn) prevBtn.disabled = rail.scrollLeft <= 1;
    if (nextBtn) nextBtn.disabled = rail.scrollLeft >= max;
  }
  function scrollByStep(dir) {
    rail.scrollBy({ left: dir * step(), behavior: 'smooth' });
  }

  prevBtn?.addEventListener('click', () => scrollByStep(-1));
  nextBtn?.addEventListener('click', () => scrollByStep(1));
  rail.addEventListener('scroll', () => requestAnimationFrame(refresh), { passive: true });
  window.addEventListener('resize', () => requestAnimationFrame(refresh), { passive: true });
  rail.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); scrollByStep(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); scrollByStep(-1); }
  });

  let dragging = false, startX = 0, startScroll = 0, moved = 0;
  rail.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    dragging = true; moved = 0; startX = e.clientX; startScroll = rail.scrollLeft;

  });
  rail.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    moved = Math.max(moved, Math.abs(dx));
    if (moved > 6) {
      rail.classList.add('is-dragging');
      if (!rail.hasPointerCapture(e.pointerId)) rail.setPointerCapture(e.pointerId);
    }
    rail.scrollLeft = startScroll - dx;
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    rail.classList.remove('is-dragging');
    try { rail.releasePointerCapture(e.pointerId); } catch (_) { /* noop */ }
  }
  rail.addEventListener('pointerup', endDrag);
  rail.addEventListener('pointercancel', endDrag);
  // 拖拽超过阈值时吞掉随后的点击,避免误触发卡片链接
  rail.addEventListener('click', (e) => {
    if (moved > 6) { e.preventDefault(); e.stopPropagation(); moved = 0; }
  }, true);

  refresh();
}

function renderStoryArchive() {
  return `<section class="article ip-story-archive" id="stories" aria-labelledby="story-archive-title">
    <div class="ip-rail-head"><h2 id="story-archive-title">城市剧情</h2>
      <div class="ip-rail-ctrl" data-rail-ctrl><button class="ip-rail-btn" data-rail-prev type="button" aria-label="上一个剧情">←</button><span class="ip-rail-count" data-rail-count></span><button class="ip-rail-btn" data-rail-next type="button" aria-label="下一个剧情">→</button></div>
    </div>
    <div class="ip-archive-rail" data-archive-rail tabindex="0" aria-label="城市剧情，左右滑动查看更多">
      <a class="ip-arch-card cy-story-square cy-story-square--life" href="/preset-life.html">
        <span class="cy-story-meta">SCRIPT CASE 01 / 09 SCENES</span>
        <div class="cy-life-mark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="cy-story-caption"><h3>预制人生</h3><p>是你选择了命运，还是命运选择了你？</p><span>打开剧本 ↗</span></div>
      </a>
      <a class="ip-arch-card cy-story-square cy-story-square--night" href="#about-copy">
        <img src="/assets/city-stories/night-walk.jpg" alt="上海夜色中穿行的行人，城市夜行剧情配图" loading="lazy" draggable="false"/>
        <span class="cy-story-meta">CITY STORY / 01</span><div class="cy-story-caption"><h3>那一夜，<br>我们一起当警察</h3><span>探索剧情 ↗</span></div>
      </a>
    </div>
  </section>`;
}

function renderProjectArticles(project) {
  return `
        <article class="article ip-copy ip-copy-intro" id="about-copy">
          ${ipStoryCopy.slice(0, 2).map(p => `<p>${p}</p>`).join('')}
        </article>
        <section class="article ip-image-run" id="media" aria-label="角色走进城市">
          <div class="ip-image-slot ip-image-slot--wide"></div>
          <div class="ip-image-slot ip-image-slot--illustration"><img class="" src="/assets/chengyin-illustrations/ip-shop-world.svg" width="1300" height="1244" alt="多样商店与地球组成的城市街区" loading="lazy" decoding="async" /></div>
        </section>
        <article class="article ip-copy" id="how-to-play">
          ${ipStoryCopy.slice(2, 4).map(p => `<p>${p}</p>`).join('')}
        </article>
        <section class="article ip-image-run ip-image-run--reverse" id="features" aria-label="角色与城市模组组合">
          <div class="ip-image-slot ip-image-slot--illustration ip-city-ensemble" role="group" aria-label="东方明珠、低层商铺与街角咖啡店组成的城市街区">
            <img class="ip-city-ensemble__landmarks" src="/assets/chengyin-illustrations/b08.webp" alt="东方明珠、低层建筑与城市电车" loading="lazy" decoding="async" />
            <img class="ip-city-ensemble__shop" src="/assets/chengyin-illustrations/b03.webp" alt="有招牌和遮阳棚的错层商铺" loading="lazy" decoding="async" />
            <img class="ip-city-ensemble__cafe" src="/assets/chengyin-illustrations/b10.webp" alt="街角圆形咖啡店与灯串" loading="lazy" decoding="async" />
          </div>
          <div class="ip-image-slot ip-image-slot--tall"></div>
        </section>
        <article class="article ip-copy ip-copy-final" id="related-archives">
          ${ipStoryCopy.slice(4).map(p => `<p>${p}</p>`).join('')}
        </article>
        ${project.id === 'nightwatch' ? renderStoryArchive() : ''}
  `;
}

const projects = [
  {
    id: 'nightwatch',
    title: '那一夜，我们一起当警察',
    short: 'CITY STORY',
    index: '001',
    year: '[2026 - LIVE]',
    date: '2000 WINTER',
    contract: 'CY-CASE-001',
    tag: 'UNSOLVED',
    tone: 'gold',
    meta: { type: '城市主题 · 实景叙事', status: 'LIVE / 47%', players: '1–6 人', duration: '约 3 小时', city: '上海 · 静安→外滩 6.2KM' },
    about: {
      headline: '一条 6.2 公里的上海夜行，把整座城市变成案发现场',
      body: [
        '你和朋友组成一支临时小队，沿南京西路一路走到外滩。线索藏在门牌、橱窗、路牌和传呼机代码里。',
        '走到哪、看见什么、怎么把时间重新排好，决定你们解开的是哪一个版本的结局。'
      ]
    },
    howToPlay: {
      title: '从组队到结案，一夜怎么玩',
      steps: [
        { title: '单人或组队', desc: '一个人也能加入，也可以邀请朋友拼一支 1–6 人的小队。' },
        { title: '领取身份', desc: '进入故事后各自拿到角色与任务，有人读线索，有人盯时间。' },
        { title: '跟着城市走', desc: 'App 用定位和时间逐站解锁剧情，从静安别墅一路推进到外滩。' },
        { title: '现场取证', desc: '扫码、拍照、答题、对暗号，把门牌、倒影、传呼代码变成线索。' },
        { title: '队友协作', desc: '进度实时共享，不同人看到不同信息，需要拼在一起才完整。' },
        { title: '结算', desc: '线索完整度与排时间的顺序，决定你们的结局、排名和成就。' }
      ]
    },
    features: {
      title: 'App 怎么撑起这场城市游戏',
      items: [
        { action: '找队友', capability: '邀请 · 匹配 · 队伍房间', desc: '从建队到全员准备，在一个房间里集合。' },
        { action: '到现场', capability: 'LBS · 地图 · 路线导航', desc: '任务点和距离实时变化，带你走到下一站。' },
        { action: '收线索', capability: '扫码 · 拍照 · 答题 · 口令', desc: '多种验证方式，只有到了现场才能触发。' },
        { action: '推剧情', capability: '任务状态 · 分支条件 · AI 角色', desc: '你的每个选择都在改变下一步走向。' },
        { action: '协作', capability: '队员状态 · 共享物品 · 分工任务', desc: '不同玩家看到不同信息，缺一不可。' },
        { action: '完成', capability: '结算 · 排行榜 · 成就 · 奖励', desc: '给出结果，也给出继续游玩的入口。' }
      ]
    },
    media: {
      title: '现场片段',
      items: [
        { label: '静安别墅 · 起点', note: '现场实拍 · 素材待定' },
        { label: '张园 · 最后目击', note: '现场实拍 · 素材待定' },
        { label: '南京西路 · 替身行走', note: '现场实拍 · 素材待定' },
        { label: '外滩 · 档案点', note: '现场实拍 · 素材待定' }
      ]
    },
    archives: [
      { title: '预制人生', type: 'READER', href: '/preset-life.html', status: '' },
      { title: '更多城市主题', type: 'THEME', href: '', status: '即将上线' }
    ]
  },
  {
    id: 'modes',
    title: '游戏模式',
    short: 'GAME MODES',
    index: '010',
    year: '[2026 - DROP]',
    date: 'APR. 24TH, 2026',
    contract: 'CY-APP-010',
    tag: 'TEMPLATE',
    tone: 'purple',
    meta: { type: '可复用玩法模板', status: 'TEMPLATE', players: '1 人起', duration: '30 分钟 – 3 小时', city: '任意城市' },
    about: {
      headline: '城瘾不止一个故事，而是一套能反复组合的城市玩法',
      body: [
        '同一座城市，可以是一个人的安静探索，也可以是几十人的阵营对抗。',
        '每一种模式都规定了人数、时长、目标和结算方式；换一个主题，就能复用同一套玩法。'
      ]
    },
    howToPlay: {
      title: '从选择模式到开始游戏',
      steps: [
        { title: '挑一个模式', desc: '按人数、时间和想要的节奏，选探索、竞速、对抗或寻宝。' },
        { title: '套上主题', desc: '同一套模式可以换不同城市主题，规则不变、故事换皮。' },
        { title: '开局', desc: '系统按模式分发目标、路线和角色，队伍即时成形。' },
        { title: '结算', desc: '按速度、线索完整度或团队表现排名，决定下一局怎么开。' }
      ]
    },
    features: {
      title: '七种可复用的游戏模式',
      items: [
        { action: '1 人 · 30–60min', capability: '单人探索', desc: '独自完成路线、线索与隐藏任务。' },
        { action: '2–6 人 · 1–2h', capability: '组队协作', desc: '队员分工、共享信息、共同解锁。' },
        { action: '多队 · 约 1h', capability: '限时竞速', desc: '多支队伍在时限内抢完成同一条任务链。' },
        { action: '2 阵营 · 1–2h', capability: '阵营对抗', desc: '争夺区域、资源或积分。' },
        { action: '1–6 人 · 1–3h', capability: '城市寻宝', desc: '靠地标、门店与实物线索一路推进。' },
        { action: '全员 · 任意', capability: 'D20 判定', desc: '用随机判定改变任务风险与剧情结果。', href: '/d20.html' },
        { action: '多队 · 赛季', capability: '排行榜挑战', desc: '按速度、线索完整度、团队表现结算。' }
      ]
    },
    media: {
      title: '模式预览',
      items: [
        { label: '单人探索', note: '模式主视觉 · 待定' },
        { label: '组队协作', note: '模式主视觉 · 待定' },
        { label: '阵营对抗', note: '模式主视觉 · 待定' },
        { label: 'D20 判定', note: '模式主视觉 · 待定' }
      ]
    },
    archives: [
      { title: 'D20 判定玩法', type: 'GAME', href: '/d20.html', status: '' },
      { title: '更多游戏模式', type: 'MODE', href: '', status: '即将上线' }
    ]
  },
  {
    id: 'ipcity',
    title: 'IP 入城',
    short: 'IP IN CITY',
    index: '011',
    year: '[2026 - OBJECT]',
    date: 'AUG. 30TH, 2026',
    contract: 'CY-APP-011',
    tag: 'CROSSOVER',
    tone: 'shoe',
    meta: { type: 'IP × 真实城市', status: 'OPEN', players: '按活动', duration: '限定 / 长期', city: '城市地标 · 商圈 · 门店' },
    about: {
      headline: '熟悉的影视、游戏、角色与品牌，走进真实城市变成可玩的体验',
      body: [
        '你认识的 IP 不再只在屏幕里。它变成城市里的一条路线、一个任务、一位会说话的角色。',
        '限定活动结束后，这些内容仍能作为城市档案长期保留，随时可以再玩一次。'
      ]
    },
    howToPlay: {
      title: '作为玩家，你会怎么遇见它',
      steps: [
        { title: '选一个 IP 事件', desc: '从正在进行的影视、游戏或品牌事件里挑一个进城。' },
        { title: '在城市里接任务', desc: '熟悉的剧情和角色变成你身边的路线与节点。' },
        { title: '与 IP 互动', desc: '和 AI 角色对话、完成限定任务、触发隐藏剧情。' },
        { title: '解锁限定与收藏', desc: '线上身份、成就或收藏，解锁线下专属内容。' }
      ]
    },
    features: {
      title: 'IP 如何走进城市',
      items: [
        { action: '影视剧情', capability: '线下化', desc: '剧情变成城市路线和章节任务。' },
        { action: '游戏角色', capability: '城市化', desc: '角色成为 AI 角色、任务发布者或你的队友。' },
        { action: '品牌世界观', capability: '任务化', desc: '变成限定事件、隐藏任务和收藏内容。' },
        { action: '地标门店', capability: '节点化', desc: '展览、商圈与门店成为故事节点。' }
      ]
    },
    media: {
      title: '入城片段',
      items: [
        { label: '影视路线', note: '案例视觉 · 待授权确认' },
        { label: 'AI 角色', note: '案例视觉 · 待授权确认' },
        { label: '限定事件', note: '案例视觉 · 待授权确认' },
        { label: '城市节点', note: '案例视觉 · 待授权确认' }
      ]
    },
    archives: [
      { title: '预制人生', type: 'READER', href: '/preset-life.html', status: '' },
      { title: '更多 IP 联动', type: 'IP', href: '', status: '即将上线' }
    ]
  }
];

function getProject(id) {
  return projects.find(project => project.id === id) || projects[0];
}

function wrapProjectIndex(index) {
  return (index + projects.length) % projects.length;
}

function sigilSvg(opacity = 1) {
  return `
    <svg viewBox="0 0 600 600" aria-hidden="true" style="opacity:${opacity}">
      <defs>
        <radialGradient id="gold" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stop-color="#fff2a8"/>
          <stop offset="36%" stop-color="#d5a83a"/>
          <stop offset="72%" stop-color="#80510c"/>
          <stop offset="100%" stop-color="#2b1702"/>
        </radialGradient>
      </defs>
      ${Array.from({ length: 32 }).map((_, i) => {
        const rot = i * 11.25;
        const wide = i % 2 === 0;
        return `<path d="${wide ? 'M300 44L337 220L300 304L263 220Z' : 'M300 86L320 232L300 304L280 232Z'}" fill="url(#gold)" stroke="#3a2308" stroke-width="${wide ? 4 : 3}" transform="rotate(${rot} 300 300)"/>`;
      }).join('')}
      ${Array.from({ length: 16 }).map((_, i) => `<path d="M300 160C326 184 342 224 330 266L300 314L270 266C258 224 274 184 300 160Z" fill="#b57a17" stroke="#3a2308" stroke-width="4" transform="rotate(${i * 22.5} 300 300)"/>`).join('')}
      <circle cx="300" cy="300" r="140" fill="url(#gold)" stroke="#3a2308" stroke-width="12"/>
      <circle cx="300" cy="300" r="92" fill="#b17613" stroke="#4b2b06" stroke-width="8"/>
      <circle cx="300" cy="300" r="58" fill="#241405" stroke="#e5b848" stroke-width="10"/>
      <circle cx="300" cy="284" r="30" fill="#f8dc78" opacity="0.82"/>
    </svg>
  `;
}

function projectVisual(project, side = false) {
  const art = {
    gold: { file: 'city-story-bund-postcard.webp', title: '城市剧情', label: 'CITY STORY', episode: '01', pos: 'center' },
    purple: { file: 'play-together-nanking-road.webp', title: '游戏玩法', label: 'PLAY TOGETHER', episode: '02', pos: 'center' },
    shoe: { file: 'ip-in-the-city-street-angel-1937.webp', title: 'IP 入城', label: 'IP IN THE CITY', episode: '03', pos: 'center 62%' }
  }[project.tone];
  // 卡面：上世纪三十年代上海的明信片与电影海报（公有领域），压一层暗角，字叠在上面
  return `
    <div class="archive-surface cy-ip-poster cy-ip-poster--${project.tone}" style="background:#0b0d12;overflow:hidden;">
      <img src="/assets/ip-cards/${art.file}" alt="${art.title}" decoding="async" draggable="false"
           style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${art.pos};filter:saturate(0.92) contrast(1.04);" />
      <span aria-hidden="true" style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(4,6,11,0.55) 0%,rgba(4,6,11,0.05) 34%,rgba(4,6,11,0.1) 58%,rgba(4,6,11,0.82) 100%);"></span>
      <span class="cy-ip-poster__label" style="z-index:2;color:#f1ede4;">${art.label}</span>
      <strong class="cy-ip-poster__title" style="z-index:2;color:#f1ede4;">${art.title}</strong>
      <span class="cy-ip-poster__episode" style="z-index:2;color:#f1ede4;">${art.episode}</span>
    </div>
    ${side ? '' : '<span class="enter-tip">点击进入</span>'}
  `;
}

function baseStyles() {
  return `
    <style>
      :root {
        --bg: #000;
        --white: #f7f7f7;
        --pill: rgba(21,21,24,0.94);
        --mono: "HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
        --display: "HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
        font-family: var(--mono);
      }
      * { box-sizing: border-box; }
      html { scroll-behavior: smooth; background: #000; }
      body { margin: 0; min-height: 100vh; background: #000; color: var(--white); overflow-x: hidden; }
      a { color: inherit; text-decoration: none; }
      button { font: inherit; cursor: pointer; }
      .topbar {
        position: fixed;
        top: 26px;
        left: 22px;
        right: 22px;
        z-index: 50;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
      }
      .mark { position: absolute; left: 0; top: 50%; transform: translateY(-50%); display: flex; align-items: center; line-height: 0; pointer-events: auto; }
      .mark img { display: block; width: auto; height: 36px; filter: invert(1); }
      .topbar-nav { display: flex; gap: 24px; align-items: center; pointer-events: auto; }
      .topbar-nav a { color: rgba(255,255,255,.6); text-decoration: none; font-size: 14px; letter-spacing: .08em; }
      .topbar-nav a:hover,
      .topbar-nav a[aria-current="page"] { color: #fff; }
      @media (max-width: 720px) {
        .mark img { height: 28px; }
      }
      .loader-screen {
        position: fixed;
        inset: 0;
        z-index: 90;
        display: grid;
        place-items: center;
        background: #000;
        color: #fff;
        font-family: var(--display);
        font-size: clamp(82px, 15vw, 250px);
        line-height: 0.8;
        text-transform: uppercase;
        pointer-events: none;
        transition: opacity 0.55s ease, visibility 0.55s ease;
      }
      .loaded .loader-screen { opacity: 0; visibility: hidden; }

      .cy-ip-poster{position:absolute;inset:0;overflow:hidden;color:#f4eddf;font-family:"HarmonyOS Sans SC",sans-serif}
      .archive-surface.cy-ip-poster--gold{background:#f83f2d}
      .archive-surface.cy-ip-poster--purple{background:#262523}
      .archive-surface.cy-ip-poster--shoe{background:#2768f6}
      .cy-ip-poster__art{position:absolute;inset:12% 5% 18%;width:90%;height:70%;object-fit:contain}
      .cy-ip-poster__label{position:absolute;left:7%;top:7%;font-size:clamp(10px,1.5vw,18px);font-weight:700;letter-spacing:.08em}
      .cy-ip-poster__title{position:absolute;left:7%;bottom:7%;font-size:clamp(22px,4vw,52px);line-height:1.1}
      .cy-ip-poster__episode{position:absolute;right:7%;bottom:7%;font-size:clamp(18px,3vw,42px);line-height:1.1}

    </style>
  `;
}

function topbar() {
  return `
    <div class="topbar">
      <a class="mark" href="./index.html" aria-label="城瘾首页">
        <img src="/assets/logo.png" alt="">
      </a>
      <nav class="topbar-nav">
        <a href="./index.html">首页</a>
        <a href="./ip.html" aria-current="page">IP</a>
        <a href="./build.html">构建</a>
        <a href="./about.html">合作</a>
      </nav>
    </div>
  `;
}

function renderHome() {
  root.innerHTML = `
    ${baseStyles()}
    <style>
      body { overflow: hidden; }
      ${cubeCarouselStyles()}
    </style>
    <div class="home home--fixed">
      <div class="loader-screen" aria-hidden="true"></div>
      ${topbar()}
      ${cubeCarouselMarkup({ showTitle: false })}
    </div>
  `;

  const home = document.querySelector('.home');
  bindCubeCarousel(home, {
    projects,
    projectVisual,
    wrapIndex: wrapProjectIndex,
    captureWheel: true,
    initialIndex: readSavedCubeIndex(wrapProjectIndex),
    onEnter(project) {
      document.body.classList.remove('loaded');
      setTimeout(() => {
        window.top.location.href = `./ip.html?project=${project.id}`;
      }, 280);
    }
  });

  requestAnimationFrame(() => {
    setTimeout(() => document.body.classList.add('loaded'), 540);
  });
}

function detailMedia(project) {
  const scenes = {
    nightwatch: [
      ['b06.webp', '故事影院与寻找线索的侦探伙伴'],
      ['b09.webp', '城市探索地图与指南针'],
      ['happy-heart.webp', '加入城市故事的伙伴']
    ],
    modes: [
      ['ip-game-modules.svg', '圆圈、加号、三角与方块组成的游戏模组'],
      ['b07.webp', '可以组合的任务票券'],
      ['b05.webp', '打开隐藏关卡的角色与星星']
    ],
    ipcity: [
      ['ip-shop-world.svg', '由桥梁连接的商店与城市地球'],
      ['b02.webp', '带着角色的街区工作室'],
      ['happy-star.webp', '举起星星的城市伙伴']
    ]
  };
  return scenes[project.id].map(([file, alt], index) =>
    `<img class="ip-detail-media__art ip-detail-media__art--${index}" src="/assets/chengyin-illustrations/${file}" alt="${alt}" decoding="async" />`
  ).join('');
}

function renderDetail() {
  const project = getProject(activeProjectId);
  const projectIndex = projects.findIndex(item => item.id === project.id);
  const leftProject = projects[wrapProjectIndex(projectIndex - 1)];
  const rightProject = projects[wrapProjectIndex(projectIndex + 1)];
  const nextProject = rightProject;
  const nextRightProject = projects[wrapProjectIndex(projectIndex + 2)];

  root.innerHTML = `
    ${baseStyles()}
    <style>
      body { overflow-x: hidden; }
      ${cubeCarouselStyles()}
      .page { position: relative; min-height: 100vh; background: #000; --scroll: 0; }
      .side-nav {
        position: fixed; left: 20px; top: 0; z-index: 30; display: grid; gap: 8px;
        transform: translate3d(0, 990px, 0); transition: opacity 0.8s ease 0.25s, transform 0.8s cubic-bezier(.2,.8,.2,1) 0.25s; will-change: transform;
      }
      .side-nav a {
        width: max-content; min-width: 86px; max-width: 210px; height: 33px; display: inline-flex; align-items: center; justify-content: space-between; gap: 18px;
        border-radius: 12px; padding: 0 12px; color: #fff; background: rgba(20,20,23,0.92); font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      }
      .side-nav a.active { min-width: 226px; color: #020202; background: #fff; }
      .side-nav a.active::after { content: "▶"; font-size: 11px; }
      .hero { position: relative; min-height: 1880px; overflow: hidden; }
      .hero-bg-panel {
        position: absolute; top: 0; bottom: 280px; width: 34vw; opacity: 0.78;
        background: linear-gradient(135deg, rgba(105,94,160,0.22), rgba(8,8,18,0.74));
        filter: saturate(1.2);
      }
      .hero-bg-panel.left { left: -12vw; transform: skewY(32deg) translate3d(calc(var(--scroll) * -60px), calc(var(--scroll) * 30px), 0); transform-origin: right top; }
      .hero-bg-panel.right { right: -9vw; transform: skewY(-43deg) translate3d(calc(var(--scroll) * 70px), calc(var(--scroll) * 24px), 0); transform-origin: left top; }
      .hero-blur-field {
        position: absolute; left: 14vw; top: 280px; width: min(72vw, 1080px); height: 980px; opacity: clamp(0, calc(var(--scroll) * 1.65), 0.82);
        background: radial-gradient(circle at 50% 39%, rgba(204,158,62,0.34), transparent 15%), radial-gradient(circle at 50% 45%, rgba(236,234,250,0.9), rgba(126,128,158,0.74) 50%, transparent 69%);
        filter: blur(34px) saturate(1.08); transform: translate3d(calc(var(--scroll) * -20px), calc(var(--scroll) * -155px), 0) scale(calc(1 + var(--scroll) * 0.08)); pointer-events: none;
      }
      .cube-stage { position: absolute; top: 270px; left: 0; right: 0; height: 900px; perspective: 1400px; transform-style: preserve-3d; will-change: transform, opacity; }
      .cube-panel {
        position: absolute; aspect-ratio: 1 / 1; background: #eceafa; box-shadow: -3px 0 0 rgba(255,78,36,0.72), 3px 0 0 rgba(0,126,255,0.86), 0 0 0 2px #050505, 28px 22px 0 rgba(0,0,0,0.9);
        overflow: hidden; transition: opacity 0.9s ease, transform 1.1s cubic-bezier(.2,.8,.2,1), filter 0.9s ease; will-change: transform;
      }
      .cube-panel::before { content: ""; position: absolute; inset: 0; background: radial-gradient(circle at center, transparent 0 22%, rgba(0,0,0,0.035) 23% 24%, transparent 25%), repeating-radial-gradient(circle at center, rgba(0,0,0,0.035) 0 2px, transparent 2px 26px); opacity: 0.48; }
      .cube-panel::after { content: none; }
      .cube-panel.main { left: 14.4vw; width: min(72vw, 1060px); transform: rotateZ(-4.5deg) rotateY(-7deg) translateZ(80px); z-index: 3; }
      .cube-panel.left { left: -19vw; top: 70px; width: min(46vw, 640px); transform: rotateY(64deg) rotateZ(-7deg) translateZ(-80px); transform-origin: right center; background: linear-gradient(135deg, rgba(225,232,255,0.92), rgba(104,112,158,0.68)), #cfd4e9; filter: brightness(0.82) saturate(0.85); z-index: 1; }
      .cube-panel.right { right: -17vw; top: 12px; width: min(50vw, 720px); transform: rotateY(-60deg) rotateZ(4deg) translateZ(-90px); transform-origin: left center; background: linear-gradient(135deg, #101238, #03030c 68%); filter: brightness(0.78) saturate(1.4); z-index: 2; }
      .sigil { position: absolute; inset: 0; display: grid; place-items: center; transform: rotate(calc(var(--scroll) * -18deg)) scale(calc(1 + var(--scroll) * 0.08)); transition: transform 0.08s linear; }
      .sigil svg { width: min(56%, 560px); filter: drop-shadow(0 20px 18px rgba(85,48,0,0.2)); animation: sigilIdle 7s ease-in-out infinite; }
      .cube-panel.right .sigil, .cube-panel.left .sigil { opacity: 0.22; }
      .archive-surface { position: absolute; inset: 0; background: #07080d; }
      .poster-surface {
        display: block;
        overflow: hidden;
        border: 10px solid #050505;
        color: #050505;
        font-family: "HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
      }
      .poster-surface::before {
        content: "";
        position: absolute;
        inset: 0;
        opacity: 0.18;
        background-image:
          radial-gradient(circle at 12% 18%, rgba(255,255,255,0.28) 0 1px, transparent 1.5px),
          radial-gradient(circle at 70% 42%, rgba(0,0,0,0.22) 0 1px, transparent 1.5px),
          radial-gradient(circle at 35% 74%, rgba(255,255,255,0.18) 0 1px, transparent 1.5px);
        background-size: 11px 13px, 17px 19px, 23px 29px;
        mix-blend-mode: multiply;
        pointer-events: none;
      }
      .poster-gold { background: #ff3f31; }
      .poster-purple { background: #3472ff; }
      .poster-shoe { background: #8569ff; }
      .poster-brand,
      .poster-episode {
        position: absolute;
        z-index: 2;
        font-weight: 950;
        line-height: 1;
        letter-spacing: 0;
      }
      .poster-brand { font-size: clamp(12px, 1.9vw, 22px); }
      .poster-brand--tl { left: 5.4%; top: 5.2%; }
      .poster-brand--tr { right: 4.6%; top: 5.2%; writing-mode: vertical-rl; }
      .poster-brand--bl { left: 5.2%; bottom: 5.2%; writing-mode: vertical-rl; transform: rotate(180deg); }
      .poster-episode { right: 5.4%; bottom: 5.6%; font-size: clamp(22px, 4.1vw, 54px); }
      .poster-drawing {
        position: absolute;
        left: 50%;
        top: 49%;
        z-index: 1;
        width: 54%;
        height: 54%;
        transform: translate(-50%, -50%) rotate(-5deg);
        filter: drop-shadow(0 10px 0 rgba(0,0,0,0.08));
      }
      .poster-dice { transform: translate(-50%, -50%) rotate(8deg); }
      .poster-gate { width: 58%; height: 58%; transform: translate(-50%, -50%) rotate(-2deg); }
      .cube-panel.main .poster-drawing { width: 50%; height: 50%; }
      .cube-panel.left .poster-surface,
      .cube-panel.right .poster-surface { filter: saturate(0.9) brightness(0.86); }
      .project-modes .hero-blur-field { background: radial-gradient(circle at 50% 39%, rgba(138,68,255,0.52), transparent 17%), radial-gradient(circle at 50% 45%, rgba(74,43,155,0.88), rgba(12,8,35,0.8) 52%, transparent 70%); }
      .project-modes .media-block { background: radial-gradient(circle at 50% 45%, rgba(126,68,255,0.24), transparent 24%), #070414; }
      .project-ipcity .hero-blur-field { background: radial-gradient(circle at 50% 39%, rgba(38,207,232,0.32), transparent 17%), radial-gradient(circle at 50% 45%, rgba(225,230,244,0.86), rgba(118,130,156,0.74) 52%, transparent 70%); }
      .project-ipcity .media-block { background: radial-gradient(ellipse at 50% 65%, rgba(35,205,225,0.22), transparent 30%), linear-gradient(180deg, #cfd4df, #737d91); }
      .project-nightwatch {
        --case-white: #e8e4da;
        --case-red: #8b1e1e;
      }
      .project-nightwatch .hero-bg-panel {
        background: linear-gradient(135deg, rgba(139,30,30,0.12), rgba(5,5,5,0.9));
        filter: grayscale(1);
      }
      .project-nightwatch .hero-blur-field {
        background:
          radial-gradient(circle at 50% 38%, rgba(139,30,30,0.24), transparent 15%),
          radial-gradient(circle at 50% 45%, rgba(232,228,218,0.46), rgba(22,22,22,0.82) 54%, transparent 70%);
        filter: blur(34px) grayscale(1) contrast(1.14);
      }
      .project-nightwatch .hero-title {
        font-family: "HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
        top: 620px;
        font-size: clamp(42px, 5.2vw, 82px);
        font-weight: 900;
        line-height: 1.08;
        max-width: 760px;
        text-transform: none;
      }
      .project-nightwatch .archive-card { background: rgba(5,5,5,0.94); border: 1px solid rgba(232,228,218,0.12); }
      .project-nightwatch .archive-thumb {
        background:
          linear-gradient(rgba(5,5,5,0.2), rgba(5,5,5,0.58)),
          url('${caseAssets.diary}') center / cover no-repeat;
        filter: grayscale(100%) contrast(1.18);
      }
      .project-nightwatch .archive-thumb > * { display: none; }
      .project-nightwatch .tag-pill { background: rgba(139,30,30,0.28); color: var(--case-white); }
      .project-nightwatch .media-block {
        background:
          linear-gradient(180deg, rgba(0,0,0,0) 66%, rgba(0,0,0,0.58)),
          linear-gradient(90deg, rgba(5,5,5,0.94), rgba(5,5,5,0.28)),
          url('${caseAssets.nanjingRoad}') center / cover no-repeat;
        filter: saturate(0.9) contrast(1.06);
      }
      .project-nightwatch .play {
        font-family: "HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
        font-size: 0;
        font-weight: 900;
        text-transform: none;
      }
      .project-nightwatch .play::after { content: "接下这件皮衣"; }
      .project-nightwatch .play::before {
        width: 34px;
        height: 34px;
        font-size: 16px;
      }
      .project-nightwatch .play::after { font-size: 16px; }
      .project-nightwatch .article h2 {
        font-family: "HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
        font-size: clamp(40px, 5vw, 76px);
        font-weight: 900;
        line-height: 1.08;
        text-transform: none;
      }
      .project-nightwatch .section-kicker { color: rgba(139,30,30,0.92); }
      .project-nightwatch .article p { color: rgba(232,228,218,0.62); font-size: 16px; line-height: 1.72; }
      .case-duo { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-top: 32px; }
      .case-duo div, .story-paper, .story-clue, .story-cta { border: 1px solid rgba(232,228,218,0.14); background: rgba(255,255,255,0.045); }
      .case-duo div { min-height: 128px; padding: 16px; }
      .case-duo strong { display: block; color: #fff; font-size: 28px; margin-bottom: 12px; }
      .case-duo span { color: rgba(232,228,218,0.5); font-size: 12px; line-height: 1.5; }
      .story-wide { max-width: 1120px; }
      .chapter-walk {
        position: relative;
        min-height: 104vh;
        max-width: 1120px;
        padding: 18px;
        overflow: hidden;
        border: 1px solid rgba(232,228,218,0.12);
        background: #090909;
      }
      .chapter-layout {
        position: relative;
        z-index: 2;
        min-height: calc(104vh - 36px);
        display: grid;
        grid-template-columns: minmax(330px, 0.82fr) minmax(520px, 1.18fr);
        gap: 18px;
      }
      .chapter-route-line {
        display: none;
      }
      .chapter-route-line::before {
        content: "";
        position: absolute;
        left: 42px;
        top: 0;
        bottom: 0;
        width: 1px;
        background: rgba(232,228,218,0.22);
      }
      .chapter-route-line span {
        position: absolute;
        left: 42px;
        top: 0;
        width: 2px;
        height: 54%;
        background: #e8e4da;
      }
      .chapter-route-line span::after {
        content: "";
        position: absolute;
        left: -6px;
        bottom: -1px;
        width: 14px;
        height: 14px;
        border-right: 2px solid #e8e4da;
        border-bottom: 2px solid #e8e4da;
        transform: rotate(45deg);
      }
      .chapter-content {
        position: relative;
        z-index: 3;
        min-height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        padding: 72px 28px 72px 118px;
        border: 1px solid rgba(232,228,218,0.12);
        background:
          linear-gradient(rgba(232,228,218,0.035) 1px, transparent 1px),
          linear-gradient(90deg, rgba(232,228,218,0.035) 1px, transparent 1px),
          rgba(5,5,5,0.9);
        background-size: 34px 34px;
      }
      .chapter-content h2 {
        margin-bottom: 18px;
        max-width: 420px;
      }
      .chapter-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 24px;
      }
      .chapter-meta span {
        min-height: 30px;
        display: inline-flex;
        align-items: center;
        border: 1px solid rgba(232,228,218,0.18);
        background: rgba(232,228,218,0.06);
        padding: 0 10px;
        color: rgba(232,228,218,0.82);
        font: 800 11px/1 var(--mono);
        letter-spacing: 0.07em;
        text-transform: uppercase;
      }
      .chapter-content > p {
        max-width: 430px;
        color: rgba(232,228,218,0.78);
        font-size: 15px;
        line-height: 1.72;
      }
      .chapter-objective {
        display: flex;
        align-items: center;
        gap: 12px;
        width: fit-content;
        margin-top: 20px;
        padding: 9px 12px;
        border-radius: 8px;
        background: rgba(255,255,255,0.08);
      }
      .chapter-objective span {
        color: rgba(139,30,30,0.95);
        font: 900 10px/1 var(--mono);
        letter-spacing: 0.12em;
      }
      .chapter-objective strong {
        color: rgba(232,228,218,0.9);
        font: 900 13px/1 "Inter", "PingFang SC", sans-serif;
      }
      .chapter-task-panel {
        width: min(100%, 430px);
        margin-top: 24px;
        display: grid;
        gap: 10px;
        border: 1px solid rgba(232,228,218,0.18);
        background: rgba(232,228,218,0.045);
        padding: 16px;
      }
      .chapter-task-panel strong,
      .chapter-clue-strip strong {
        color: rgba(139,30,30,0.95);
        font: 900 11px/1 var(--mono);
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .chapter-task-panel span {
        border-top: 1px solid rgba(232,228,218,0.1);
        padding-top: 9px;
        color: rgba(232,228,218,0.78);
        font-size: 12px;
        line-height: 1.45;
      }
      .chapter-clue-strip {
        width: min(100%, 430px);
        margin-top: 14px;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .chapter-clue-strip em {
        min-height: 28px;
        display: inline-flex;
        align-items: center;
        padding: 0 9px;
        border: 1px solid rgba(232,228,218,0.18);
        background: rgba(232,228,218,0.08);
        color: rgba(232,228,218,0.78);
        font: 700 12px/1 var(--mono);
        font-style: normal;
      }
      .chapter-next {
        margin-top: 28px;
        color: rgba(232,228,218,0.72);
        font: 900 11px/1 var(--mono);
        letter-spacing: 0.1em;
        text-transform: uppercase;
      }
      .chapter-next::before {
        content: none;
      }
      .chapter-visual {
        position: relative;
        min-height: 100%;
        overflow: hidden;
        border: 1px solid rgba(232,228,218,0.12);
        background: #050505;
      }
      .chapter-media {
        position: absolute;
        border: 1px solid rgba(232,228,218,0.12);
        filter: saturate(1.08) contrast(1.02);
        transition: filter 220ms ease, transform 420ms cubic-bezier(.2,.8,.2,1);
      }
      .chapter-media-main { background: var(--chapter-image) center / cover no-repeat; }
      .chapter-media-alt { background: var(--chapter-alt-image) center / cover no-repeat; }
      .chapter-walk.in-view .chapter-media { filter: saturate(1.24) contrast(1.08) brightness(1.14); transform: translate3d(0,0,0) scale(1); }
      .chapter-media::after {
        content: none;
      }
      .chapter-route-card {
        position: absolute;
        right: 18px;
        bottom: 18px;
        width: min(46%, 260px);
        min-height: 108px;
        padding: 14px;
        border: 1px solid rgba(232,228,218,0.16);
        background: rgba(5,5,5,0.82);
        backdrop-filter: blur(10px);
      }
      .chapter-route-card span {
        color: rgba(139,30,30,0.96);
        font: 900 12px/1 var(--mono);
      }
      .chapter-route-card strong {
        display: block;
        margin: 16px 0 8px;
        color: rgba(232,228,218,0.9);
        font: 900 11px/1 var(--mono);
        letter-spacing: 0.11em;
      }
      .chapter-route-card em {
        color: rgba(232,228,218,0.58);
        font: 800 11px/1.4 var(--mono);
        font-style: normal;
        text-transform: uppercase;
      }
      .chapter-entry .chapter-layout { grid-template-columns: minmax(340px, 0.82fr) minmax(540px, 1.18fr); }
      .chapter-entry .chapter-media-main {
        inset: 0;
        transform: translate3d(0, 20px, 0) scale(1.04);
      }
      .chapter-entry .chapter-media-alt {
        left: 22px;
        bottom: 22px;
        width: 34%;
        aspect-ratio: 4 / 5;
        transform: translate3d(-18px, 26px, 0) rotate(-2deg);
      }
      .chapter-photo-check .chapter-layout { grid-template-columns: minmax(520px, 1.1fr) minmax(330px, 0.9fr); }
      .chapter-photo-check .chapter-content { order: 2; padding-left: 52px; }
      .chapter-photo-check .chapter-route-line { left: auto; right: 398px; }
      .chapter-photo-check .chapter-media-main {
        left: 22px;
        top: 22px;
        width: 70%;
        height: 58%;
        transform: translate3d(-28px, -10px, 0) rotate(-1.2deg);
      }
      .chapter-photo-check .chapter-media-alt {
        right: 34px;
        bottom: 44px;
        width: 58%;
        height: 46%;
        transform: translate3d(24px, 24px, 0) rotate(1.4deg);
      }
      .chapter-photo-check .chapter-route-card { left: 28px; right: auto; bottom: 30px; }
      .chapter-transit {
        border-color: rgba(232,228,218,0.08);
        background:
          linear-gradient(90deg, rgba(232,228,218,0.045) 1px, transparent 1px),
          #050505;
        background-size: 13.5% 100%;
      }
      .chapter-transit .chapter-layout { grid-template-columns: 1fr; }
      .chapter-transit .chapter-content {
        order: 2;
        width: min(560px, 72%);
        min-height: auto;
        padding: 28px;
        margin: 18px 0 0 42px;
      }
      .chapter-transit .chapter-visual {
        order: 1;
        min-height: 68vh;
      }
      .chapter-transit .chapter-media-main {
        left: 25%;
        top: 0;
        width: 75%;
        height: 54%;
        transform: translate3d(48px, -18px, 0);
      }
      .chapter-transit .chapter-media-alt {
        left: 8%;
        bottom: 0;
        width: 68%;
        height: 48%;
        transform: translate3d(-34px, 28px, 0);
      }
      .chapter-transit .chapter-route-card { right: 34px; top: 56%; bottom: auto; }
      .chapter-evidence .chapter-layout { grid-template-columns: minmax(380px, 0.72fr) minmax(620px, 1.28fr); }
      .chapter-evidence .chapter-visual {
        display: grid;
        grid-template-columns: 1fr 0.72fr;
        gap: 14px;
        padding: 18px;
      }
      .chapter-evidence .chapter-media {
        position: relative;
        inset: auto;
        min-height: 100%;
        transform: translate3d(0, 20px, 0);
      }
      .chapter-evidence .chapter-media-main { min-height: 100%; }
      .chapter-evidence .chapter-media-alt { min-height: 58%; align-self: end; filter: saturate(0.82) contrast(1.05); }
      .chapter-evidence .chapter-route-card { right: 32px; top: 32px; bottom: auto; width: 230px; }
      .chapter-archive .chapter-layout { grid-template-columns: 1fr; }
      .chapter-archive .chapter-content {
        order: 2;
        justify-self: end;
        width: min(520px, 56%);
        min-height: auto;
        padding: 28px;
        margin-top: 18px;
      }
      .chapter-archive .chapter-visual {
        order: 1;
        min-height: 68vh;
      }
      .chapter-archive .chapter-media-main {
        left: 0;
        top: 0;
        width: 68%;
        height: 72%;
        transform: translate3d(-24px, -20px, 0) scale(1.03);
      }
      .chapter-archive .chapter-media-alt {
        right: 0;
        bottom: 0;
        width: 56%;
        height: 48%;
        transform: translate3d(24px, 30px, 0);
      }
      .chapter-archive .chapter-route-card { left: 34px; right: auto; bottom: 34px; }
      .project-nightwatch .chapter-entry .chapter-layout {
        grid-template-columns: minmax(500px, 0.86fr) minmax(700px, 1.14fr);
      }
      .project-nightwatch .chapter-entry .chapter-media-main {
        left: 0;
        right: -1px;
        top: 0;
        bottom: 0;
      }
      .project-nightwatch .chapter-entry .chapter-media-alt {
        left: -7vw;
        bottom: 4vh;
        width: min(28vw, 360px);
      }
      .project-nightwatch .chapter-photo-check .chapter-layout {
        grid-template-columns: minmax(700px, 1.08fr) minmax(500px, 0.92fr);
      }
      .project-nightwatch .chapter-photo-check .chapter-media-main {
        left: 0;
        top: 0;
        width: 78%;
        height: 63%;
      }
      .project-nightwatch .chapter-photo-check .chapter-media-alt {
        right: 4vw;
        bottom: 5vh;
        width: 54%;
        height: 46%;
      }
      .project-nightwatch .chapter-transit .chapter-layout {
        grid-template-columns: 1fr;
        grid-template-rows: 72vh auto;
      }
      .project-nightwatch .chapter-transit .chapter-visual {
        min-height: 72vh;
      }
      .project-nightwatch .chapter-transit .chapter-content {
        margin-left: max(280px, 24vw);
        padding: 34px 0 90px;
      }
      .project-nightwatch .chapter-transit .chapter-media-main {
        left: 24vw;
        top: 0;
        width: calc(76vw - 20px);
        height: 54%;
      }
      .project-nightwatch .chapter-transit .chapter-media-alt {
        left: 0;
        bottom: 0;
        width: 62vw;
        height: 48%;
      }
      .project-nightwatch .chapter-evidence .chapter-layout {
        grid-template-columns: minmax(500px, 0.84fr) minmax(720px, 1.16fr);
      }
      .project-nightwatch .chapter-evidence .chapter-visual {
        padding: 0;
        grid-template-columns: 1.08fr 0.72fr;
        gap: 20px;
        background: transparent;
      }
      .project-nightwatch .chapter-evidence .chapter-media-main {
        min-height: 78vh;
        align-self: start;
      }
      .project-nightwatch .chapter-evidence .chapter-media-alt {
        min-height: 46vh;
        align-self: end;
      }
      .project-nightwatch .chapter-archive .chapter-layout {
        grid-template-columns: 1fr;
        grid-template-rows: 74vh auto;
      }
      .project-nightwatch .chapter-archive .chapter-visual {
        min-height: 74vh;
      }
      .project-nightwatch .chapter-archive .chapter-content {
        width: min(560px, 48vw);
        margin-right: 8vw;
        padding: 34px 0 92px;
      }
      .project-nightwatch .chapter-archive .chapter-media-main {
        left: 0;
        top: 0;
        width: 68vw;
        height: 72vh;
      }
      .project-nightwatch .chapter-archive .chapter-media-alt {
        right: 0;
        bottom: 0;
        width: 48vw;
        height: 42vh;
      }
      .project-nightwatch .chapter-media-main,
      .project-nightwatch .chapter-media-alt {
        background-size: cover;
        background-repeat: no-repeat;
        background-position: center;
        background-color: #050505;
        border-radius: 18px;
      }
      .project-nightwatch .chapter-media-main {
        width: min(43vw, 620px);
        height: 96vh;
      }
      .project-nightwatch .chapter-media-alt {
        width: min(31vw, 440px);
        height: 68vh;
      }
      .project-nightwatch .chapter-entry .chapter-layout,
      .project-nightwatch .chapter-evidence .chapter-layout {
        grid-template-columns: minmax(380px, 0.42fr) minmax(860px, 1.58fr);
      }
      .project-nightwatch .chapter-photo-check .chapter-layout {
        grid-template-columns: minmax(860px, 1.58fr) minmax(380px, 0.42fr);
      }
      .project-nightwatch .chapter-entry .chapter-media-main,
      .project-nightwatch .chapter-evidence .chapter-media-main {
        left: auto;
        right: 3vw;
        top: 2vh;
        bottom: auto;
      }
      .project-nightwatch .chapter-entry .chapter-media-alt,
      .project-nightwatch .chapter-evidence .chapter-media-alt {
        left: 33vw;
        right: auto;
        bottom: 0;
      }
      .project-nightwatch .chapter-photo-check .chapter-media-main {
        left: 3vw;
        right: auto;
        top: 2vh;
      }
      .project-nightwatch .chapter-photo-check .chapter-media-alt {
        left: auto;
        right: 26vw;
        bottom: 0;
      }
      .project-nightwatch .chapter-transit .chapter-media-main {
        left: 42vw;
        top: 2vh;
        width: min(43vw, 620px);
        height: 96vh;
      }
      .project-nightwatch .chapter-transit .chapter-media-alt {
        left: 7vw;
        bottom: 0;
        width: min(32vw, 460px);
        height: 70vh;
      }
      .project-nightwatch .chapter-archive .chapter-media-main {
        left: 8vw;
        top: 2vh;
        width: min(43vw, 620px);
        height: 96vh;
      }
      .project-nightwatch .chapter-archive .chapter-media-alt {
        left: auto;
        right: 6vw;
        bottom: 0;
        width: min(32vw, 460px);
        height: 70vh;
      }
      .story-route-map {
        position: relative;
        min-height: 760px;
        margin-top: 42px;
        border: 1px solid rgba(232,228,218,0.14);
        border-radius: 8px;
        overflow: hidden;
        background:
          radial-gradient(circle at 18% 14%, rgba(139,30,30,0.18), transparent 18%),
          linear-gradient(rgba(5,5,5,0.62), rgba(5,5,5,0.9)),
          url('${caseAssets.alley}') center / cover no-repeat;
        filter: grayscale(100%) contrast(1.08);
      }
      .story-route-map::before {
        content: "JINGAN  →  FUZHOU RD  →  BUND ARCHIVE";
        position: absolute;
        left: 22px;
        top: 18px;
        color: rgba(232,228,218,0.46);
        font: 800 11px/1 var(--mono);
        letter-spacing: 0.12em;
        z-index: 2;
      }
      .story-route-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 1;
        overflow: visible;
      }
      .story-route-shadow,
      .story-route-path {
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .story-route-shadow { stroke: rgba(139,30,30,0.58); stroke-width: 8; opacity: 0.45; filter: blur(5px); }
      .story-route-path {
        stroke: rgba(232,228,218,0.95);
        stroke-width: 3;
        stroke-dasharray: var(--route-length, 1400);
        stroke-dashoffset: calc(var(--route-length, 1400) * (1 - var(--route-progress, 0)));
        transition: stroke-dashoffset 80ms linear;
      }
      .story-route-node {
        position: absolute;
        left: var(--x);
        top: var(--y);
        z-index: 3;
        width: 230px;
        min-height: 164px;
        transform: translate(-50%, -50%);
        padding: 14px;
        border: 1px solid rgba(232,228,218,0.16);
        background: rgba(5,5,5,0.84);
        color: #fff;
        transition: border-color 180ms ease, background 180ms ease, transform 180ms ease, opacity 180ms ease;
      }
      .story-route-node::before {
        content: "";
        position: absolute;
        left: -7px;
        top: -7px;
        width: 12px;
        height: 12px;
        border-radius: 999px;
        background: #555;
        border: 1px solid rgba(232,228,218,0.7);
      }
      .story-route-node.is-passed::before { background: #e8e4da; }
      .story-route-node.is-active {
        border-color: rgba(232,228,218,0.76);
        background: rgba(5,5,5,0.94);
        transform: translate(-50%, -54%);
      }
      .story-route-node.is-active::before { background: #8b1e1e; box-shadow: 0 0 0 5px rgba(139,30,30,0.24); }
      .story-route-node span { color: #8b1e1e; font: 900 12px/1 var(--mono); }
      .story-route-node strong { display: block; margin: 9px 0 5px; font-size: 18px; line-height: 1.2; }
      .story-route-node em { display: block; color: rgba(232,228,218,0.5); font: 800 10px/1.3 var(--mono); letter-spacing: 0.08em; text-transform: uppercase; font-style: normal; }
      .story-route-node p { margin: 10px 0 12px; color: rgba(232,228,218,0.64); font-size: 12px; line-height: 1.45; }
      .story-route-node small { color: rgba(232,228,218,0.8); font: 900 11px/1 var(--mono); letter-spacing: 0.06em; }
      .story-chapter-strip { grid-template-columns: repeat(5, minmax(240px, 1fr)); overflow-x: auto; padding-bottom: 14px; }
      .story-chapter-card { min-width: 260px; min-height: 560px; }
      .story-chapter-image { height: 170px; margin: -16px -16px 18px; background-size: cover; background-position: center; filter: grayscale(100%) contrast(1.2); opacity: 0.82; }
      .story-chapter-card ul { display: grid; gap: 8px; margin: 18px 0 0; padding: 0; list-style: none; }
      .story-chapter-card li { border-top: 1px solid rgba(232,228,218,0.12); padding-top: 8px; color: rgba(232,228,218,0.66); font-size: 12px; line-height: 1.4; }
      .story-board {
        min-height: 560px;
        background:
          linear-gradient(rgba(5,5,5,0.72), rgba(5,5,5,0.86)),
          url('${caseAssets.diary}') center / cover no-repeat;
        filter: grayscale(100%) contrast(1.06);
      }
      .story-paper-grid { position: relative; width: 100%; height: 100%; min-height: 560px; }
      .story-paper { position: absolute; width: 240px; min-height: 150px; padding: 16px; background: #e8e4da; color: #050505; transform: rotate(var(--r)); }
      .story-paper strong { display: block; margin-bottom: 12px; font-size: 18px; }
      .story-paper span { color: rgba(5,5,5,0.66); font-size: 13px; line-height: 1.45; }
      .story-paper:nth-child(1) { left: 6%; top: 10%; --r: -3deg; }
      .story-paper:nth-child(2) { left: 38%; top: 8%; --r: 2deg; }
      .story-paper:nth-child(3) { left: 66%; top: 22%; --r: -2deg; }
      .story-paper:nth-child(4) { left: 18%; top: 56%; --r: 3deg; }
      .story-paper:nth-child(5) { left: 55%; top: 58%; --r: -1deg; }
      .story-clue { width: 100%; color: rgba(232,228,218,0.54); font: inherit; text-align: left; }
      .story-clue:hover { color: rgba(232,228,218,0.86); }
      .story-clue strong { font-family: var(--mono); font-size: 13px; }
      .story-cta { color: inherit; text-align: left; cursor: pointer; }
      @media (max-width: 900px) {
        .project-nightwatch .hero-title { font-size: clamp(42px, 12vw, 72px); }
        .case-duo, .story-chapter-strip { grid-template-columns: 1fr; }
        .chapter-walk { min-height: auto; padding: 12px; }
        .chapter-layout { min-height: auto; grid-template-columns: 1fr; gap: 12px; }
        .chapter-content,
        .chapter-photo-check .chapter-content,
        .chapter-transit .chapter-content,
        .chapter-archive .chapter-content {
          order: 2;
          width: auto;
          min-height: 520px;
          margin: 0;
          padding: 74px 18px 34px 78px;
        }
        .chapter-visual,
        .chapter-transit .chapter-visual,
        .chapter-archive .chapter-visual {
          order: 1;
          min-height: 62vh;
        }
        .chapter-entry .chapter-media-main,
        .chapter-photo-check .chapter-media-main,
        .chapter-transit .chapter-media-main,
        .chapter-archive .chapter-media-main {
          left: 0;
          top: 0;
          width: 100%;
          height: 72%;
          transform: none;
        }
        .chapter-entry .chapter-media-alt,
        .chapter-photo-check .chapter-media-alt,
        .chapter-transit .chapter-media-alt,
        .chapter-archive .chapter-media-alt {
          left: 12px;
          right: auto;
          bottom: 12px;
          width: 58%;
          height: 34%;
          transform: none;
        }
        .chapter-evidence .chapter-visual { grid-template-columns: 1fr; min-height: auto; }
        .chapter-evidence .chapter-media-main,
        .chapter-evidence .chapter-media-alt { min-height: 42vh; }
        .project-nightwatch .chapter-media-main,
        .project-nightwatch .chapter-entry .chapter-media-main,
        .project-nightwatch .chapter-photo-check .chapter-media-main,
        .project-nightwatch .chapter-transit .chapter-media-main,
        .project-nightwatch .chapter-evidence .chapter-media-main,
        .project-nightwatch .chapter-archive .chapter-media-main {
          left: 50%;
          right: auto;
          top: 0;
          width: min(96vw, 520px);
          height: 82vh;
          transform: translateX(-50%);
        }
        .project-nightwatch .chapter-media-alt,
        .project-nightwatch .chapter-entry .chapter-media-alt,
        .project-nightwatch .chapter-photo-check .chapter-media-alt,
        .project-nightwatch .chapter-transit .chapter-media-alt,
        .project-nightwatch .chapter-evidence .chapter-media-alt,
        .project-nightwatch .chapter-archive .chapter-media-alt {
          display: none;
        }
        .chapter-route-card,
        .chapter-photo-check .chapter-route-card,
        .chapter-transit .chapter-route-card,
        .chapter-evidence .chapter-route-card,
        .chapter-archive .chapter-route-card {
          left: auto;
          right: 12px;
          top: auto;
          bottom: 12px;
          width: min(58%, 240px);
        }
        .chapter-route-line,
        .chapter-photo-check .chapter-route-line { left: 8px; right: auto; width: 54px; }
        .chapter-route-line::before, .chapter-route-line span { left: 26px; }
        .story-route-map { min-height: auto; padding: 72px 16px 16px; display: grid; gap: 14px; }
        .story-route-svg { display: none; }
        .story-route-node { position: relative; left: auto; top: auto; width: 100%; min-height: auto; transform: none; }
        .story-route-node.is-active { transform: none; }
        .story-board, .story-paper-grid { min-height: auto; }
        .story-paper-grid { display: grid; gap: 12px; padding: 16px; }
        .story-paper { position: relative; left: auto !important; top: auto !important; width: 100%; transform: none; }
      }
      @keyframes sigilIdle { 0%,100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(1.035) rotate(1.2deg); } }
      .hero-title { position: absolute; left: 9vw; top: 588px; z-index: 5; max-width: 860px; color: #fff; font-family: var(--display); font-size: clamp(96px, 10.8vw, 172px); line-height: 0.82; text-transform: uppercase; letter-spacing: 0; transition: opacity 0.8s ease 0.12s, transform 1s cubic-bezier(.2,.8,.2,1) 0.12s; will-change: transform; }
      .hero-index { position: absolute; left: 14px; top: 684px; z-index: 5; color: #fff; font: 600 12px/1 var(--mono); transition: opacity 0.8s ease 0.18s, transform 0.9s cubic-bezier(.2,.8,.2,1) 0.18s; }
      .archive-card { position: absolute; left: 25vw; right: 14px; bottom: 146px; min-height: 280px; display: grid; grid-template-columns: 240px 1fr 1fr 110px; gap: 20px; align-items: center; padding: 20px; border-radius: 12px; background: rgba(8,8,10,0.92); transition: opacity 0.9s ease 0.22s, transform 1s cubic-bezier(.2,.8,.2,1) 0.22s; will-change: transform; }
      .archive-thumb { position: relative; aspect-ratio: 1; border-radius: 6px; overflow: hidden; background: #eceafa; display: grid; place-items: center; }
      .archive-thumb svg { width: 72%; }
      .meta-grid { display: grid; grid-template-columns: repeat(2, minmax(130px, 1fr)); gap: 28px 52px; }
      .meta-label { color: rgba(255,255,255,0.22); font-size: 12px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; }
      .meta-value { margin-top: 8px; color: #fff; font-size: 13px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
      .tag-pill { justify-self: center; min-width: 74px; height: 34px; display: inline-grid; place-items: center; border-radius: 10px; background: rgba(255,255,255,0.08); color: #fff; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
      .media-block { width: calc(100% - 40px); margin: -100px 20px 0; min-height: 650px; border-radius: 12px; overflow: hidden; position: relative; background: linear-gradient(180deg, rgba(0,0,0,0) 72%, rgba(0,0,0,0.34)), radial-gradient(ellipse at 50% 60%, rgba(180,210,255,0.08), transparent 36%), url('/assets/ip-stage-beams.png') center / cover no-repeat, linear-gradient(180deg, #030304 0%, #07080b 45%, #010101 100%); transform: translate3d(0, calc((1 - min(var(--scroll), 1)) * 24px), 0); }
      .play { position: absolute; left: 50%; top: 52%; transform: translate(-50%, -50%); display: inline-flex; align-items: center; gap: 10px; border: 1px solid #fff; border-radius: 8px; padding: 8px 14px 6px; color: #fff; font-family: var(--display); font-size: 84px; line-height: 0.82; text-transform: uppercase; background: rgba(0,0,0,0.2); animation: playFloat 3.2s ease-in-out infinite; transition: background 0.24s ease, color 0.24s ease, box-shadow 0.24s ease; }
      .play:hover { background: #fff; color: #000; box-shadow: 0 0 36px rgba(214,235,255,0.36); }
      @keyframes playFloat { 0%,100% { transform: translate(-50%,-50%) scale(1); } 50% { transform: translate(-50%,-54%) scale(1.025); } }
      .play::before { content: "▶"; display: grid; place-items: center; width: 48px; height: 48px; border: 1px solid #fff; border-radius: 8px; font-family: var(--mono); font-size: 24px; }
      .content { position: relative; width: min(100%, 1440px); margin: 0 auto; padding: 88px 20px 80px; }
      .article { margin-left: 24vw; max-width: 760px; padding-top: 34px; opacity: 0; transform: translate3d(0,44px,0); transition: opacity 0.85s ease, transform 0.95s cubic-bezier(.2,.8,.2,1); }
      .article.in-view { opacity: 1; transform: translate3d(0,0,0); }
      .section-kicker { color: rgba(255,255,255,0.46); font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; }
      .article h2 { margin: 22px 0 44px; color: #fff; font-family: var(--display); font-size: clamp(76px, 8.6vw, 132px); line-height: 0.82; letter-spacing: 0; text-transform: uppercase; }
      .article p { margin: 0 0 24px; color: rgba(255,255,255,0.42); font-size: 15px; line-height: 1.55; letter-spacing: 0.02em; }
      .page .side-nav,
      .page .hero-title,
      .page .hero-index,
      .page .archive-card,
      .page .play,
      .page .next-scroll__label,
      .page .handoff-title,
      .page .handoff-status,
      .page .home--page,
      .page .home--page .home-title,
      .page .home--page .home-years,
      .page .hero .enter-tip,
      .page .hero .modes-core {
        display: none !important;
      }
      .page .media-block {
        margin-top: -180px;
        min-height: 72vh;
        border-radius: 0;
      }
      .page .content {
        padding-top: 14vh;
      }
      .page .ip-copy {
        width: min(54vw, 760px);
        max-width: none;
        margin-left: max(92px, 9vw);
        padding-top: 0;
      }
      .page .ip-copy p {
        margin: 0 0 34px;
        color: rgba(255,255,255,0.78);
        font-family: "HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
        font-size: clamp(18px, 1.5vw, 24px);
        font-weight: 500;
        line-height: 1.82;
        letter-spacing: 0;
      }
      .page .ip-copy p:last-child {
        margin-bottom: 0;
      }
      .page .ip-copy-intro {
        margin-left: auto;
        margin-right: max(92px, 10vw);
      }
      .page .ip-copy-final {
        margin-left: max(16vw, 180px);
        margin-bottom: 12vh;
      }
      .page .ip-image-run {
        width: calc(100vw - 40px);
        max-width: none;
        margin: 18vh 20px;
        padding: 0;
        display: grid;
        grid-template-columns: minmax(0, 1.18fr) minmax(280px, 0.82fr);
        gap: 20px;
        align-items: end;
      }
      .page .ip-image-run--reverse {
        grid-template-columns: minmax(280px, 0.82fr) minmax(0, 1.18fr);
        align-items: start;
      }
      .page .ip-image-slot {
        min-height: 68vh;
        border: 0;
        border-radius: 10px;
        background: #080808;
        box-shadow: 0 34px 110px rgba(0,0,0,0.58);
      }
      .page .ip-image-slot--illustration{display:grid;place-items:center;background:transparent;box-shadow:none;border-radius:0}
      .page .ip-image-slot--illustration img{display:block;width:100%;height:auto;max-height:68vh;object-fit:contain}
      .page .ip-image-slot--wide {
        min-height: 92vh;
        background:
          linear-gradient(180deg, rgba(0,0,0,0) 64%, rgba(0,0,0,0.54)),
          linear-gradient(90deg, rgba(0,0,0,0.76), rgba(0,0,0,0.08)),
          url('${caseAssets.alley}') center / cover no-repeat;
      }
      .page .ip-image-slot--tall {
        min-height: 94vh;
        background:
          linear-gradient(180deg, rgba(0,0,0,0.04), rgba(0,0,0,0.42)),
          url('${caseAssets.street}') center / cover no-repeat;
      }
      .project-nightwatch .content {
        position: relative;
        z-index: 12;
        width: 100%;
        max-width: none;
        padding-left: 0;
        padding-right: 0;
        background: #000;
      }
      .project-nightwatch .story-article {
        margin-left: max(280px, 24vw);
        max-width: 760px;
      }
      .project-nightwatch #about-copy {
        min-height: 54vh;
        padding-top: 72px;
      }
      .project-nightwatch .case-intro-article {
        display: grid;
        grid-template-columns: minmax(320px, 0.5fr) minmax(760px, 1.5fr);
        gap: 24px;
        align-items: center;
        max-width: none;
        margin-right: 20px;
      }
      .case-intro-copy {
        max-width: 680px;
      }
      .case-intro-visuals {
        position: relative;
        min-height: 94vh;
      }
      .case-intro-photo {
        position: absolute;
        background: var(--intro-image) center / contain no-repeat #050505;
        border-radius: 18px;
        box-shadow: 0 26px 90px rgba(0,0,0,0.54);
      }
      .case-intro-photo-primary {
        right: 26vw;
        top: 0;
        width: min(38vw, 540px);
        height: 92vh;
      }
      .case-intro-photo-secondary {
        right: 2vw;
        bottom: 2vh;
        width: min(32vw, 430px);
        height: 72vh;
      }
      .project-nightwatch .chapter-walk {
        width: calc(100vw - 40px);
        max-width: none;
        margin-left: 20px;
        margin-right: 20px;
        margin-top: 10vh;
        padding: 0;
        border: 0;
        background: #000;
      }
      .project-nightwatch .chapter-layout {
        min-height: 104vh;
        gap: 0;
      }
      .project-nightwatch .chapter-content {
        border: 0;
        background: transparent;
        justify-content: flex-end;
        padding: 84px 34px 126px 150px;
      }
      .project-nightwatch .chapter-content h2 {
        max-width: 480px;
        margin-bottom: 22px;
      }
      .project-nightwatch .chapter-meta span {
        border: 0;
        background: rgba(255,255,255,0.08);
        border-radius: 8px;
      }
      .project-nightwatch .chapter-task-panel {
        border: 0;
        background: transparent;
        padding: 0;
      }
      .project-nightwatch .chapter-task-panel span {
        border-top-color: rgba(232,228,218,0.16);
      }
      .project-nightwatch .chapter-clue-strip em {
        border: 0;
        border-radius: 8px;
        background: rgba(232,228,218,0.08);
      }
      .project-nightwatch .chapter-visual {
        border: 0;
        background: transparent;
        min-height: 104vh;
      }
      .project-nightwatch .chapter-media {
        border: 0;
        border-radius: 10px;
        filter: saturate(1.2) contrast(1.06) brightness(1.12);
        box-shadow: 0 34px 110px rgba(0,0,0,0.58);
      }
      .project-nightwatch .chapter-route-card {
        border: 0;
        border-radius: 8px;
        background: rgba(10,10,10,0.82);
      }
      .event-strip, .entry-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 34px; }
      .event-card, .entry { min-height: 220px; border-radius: 8px; padding: 16px; background: rgba(255,255,255,0.045); color: #fff; opacity: 0; transform: translate3d(0,34px,0); transition: opacity 0.75s ease, transform 0.75s cubic-bezier(.2,.8,.2,1), background 0.25s ease; }
      .event-card.in-view, .entry.in-view { opacity: 1; transform: translate3d(0,0,0); }
      .event-card:hover { transform: translate3d(0,-10px,0) scale(1.025); background: rgba(255,255,255,0.09); }
      .event-card span { display: flex; justify-content: space-between; color: rgba(255,255,255,0.38); font-size: 10px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
      .event-card h3, .entry h3 { margin: 46px 0 14px; font-family: var(--display); font-size: 46px; line-height: 0.84; text-transform: uppercase; }
      .event-card p, .entry p { color: rgba(255,255,255,0.44); font-size: 12px; line-height: 1.45; }
      .entity-list { display: grid; gap: 10px; margin-top: 36px; }
      .entity-row { display: grid; grid-template-columns: 1.1fr 0.7fr 1.2fr; gap: 16px; align-items: center; min-height: 72px; border-top: 1px solid rgba(255,255,255,0.12); color: rgba(255,255,255,0.54); font-size: 12px; letter-spacing: 0.04em; opacity: 0; transform: translate3d(0,28px,0); transition: opacity 0.75s ease, transform 0.75s cubic-bezier(.2,.8,.2,1), color 0.24s ease; }
      .entity-row.in-view { opacity: 1; transform: translate3d(0,0,0); }
      .entity-row strong { color: #fff; font-family: var(--display); font-size: 34px; line-height: 0.88; text-transform: uppercase; }
      .archive-image { margin-top: 42px; width: min(100%, 1060px); aspect-ratio: 1.72 / 1; border-radius: 8px; background: linear-gradient(rgba(125,249,255,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(125,249,255,0.07) 1px, transparent 1px), #050506; background-size: 42px 42px; overflow: hidden; display: grid; place-items: center; position: relative; opacity: 0; transform: translateY(26px); transition: transform 0.9s cubic-bezier(.2,.8,.2,1), opacity 0.9s ease; }
      .archive-image.in-view, .article.in-view .archive-image { opacity: 1; transform: translateY(0); }
      .map-nodes { position: relative; width: 86%; height: 76%; }
      .map-nodes::before, .map-nodes::after { content: ""; position: absolute; inset: 18% 8%; border: 1px solid rgba(125,249,255,0.28); border-radius: 50%; }
      .map-nodes::after { inset: 31% 25%; border-color: rgba(156,255,109,0.28); }
      .node { position: absolute; transform: translate(-50%,-50%); min-width: 128px; padding: 10px 12px; border-radius: 6px; background: rgba(0,0,0,0.76); border: 1px solid rgba(255,255,255,0.22); color: #fff; font-size: 10px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; animation: nodePulse 3.8s ease-in-out infinite; }
      @keyframes nodePulse { 0%,100% { box-shadow: 0 0 0 rgba(125,249,255,0); } 50% { box-shadow: 0 0 26px rgba(125,249,255,0.14); } }
      .next-scroll {
        position: relative;
        min-height: 92vh;
        display: grid;
        place-items: center;
        overflow: hidden;
        background: #000;
      }
      .next-scroll::before {
        content: "";
        position: absolute;
        inset: 0;
        background:
          radial-gradient(circle at 52% 40%, rgba(255,255,255,0.08), transparent 13%),
          linear-gradient(180deg, transparent, rgba(255,255,255,0.04));
        opacity: 0.72;
      }
      .next-scroll__label {
        position: relative;
        z-index: 1;
        color: #fff;
        font-family: var(--mono);
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .handoff {
        position: fixed;
        inset: 0;
        z-index: 80;
        overflow: hidden;
        background: #000;
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        perspective: 980px;
        perspective-origin: 50% 42%;
        transform-style: preserve-3d;
        transition: opacity 0.42s ease, visibility 0.42s ease;
      }
      .handoff.is-active { opacity: 1; visibility: visible; }
      .handoff-ring {
        position: absolute;
        left: 50%;
        top: 9vh;
        width: min(52vw, 730px);
        aspect-ratio: 1 / 1;
        transform-style: preserve-3d;
        transform-origin: 50% 50%;
        will-change: transform;
      }
      .handoff-card {
        position: absolute;
        left: 50%;
        top: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        border: 0;
        background: #dde1fb;
        box-shadow:
          -3px 0 0 rgba(255,75,24,0.72),
          3px 0 0 rgba(0,118,255,0.9),
          0 0 0 8px #030303,
          28px 22px 0 rgba(0,0,0,0.9);
        transform-style: preserve-3d;
        backface-visibility: visible;
        will-change: transform, opacity, filter;
      }
      .handoff-card.front {
        background: radial-gradient(circle at 62% 38%, rgba(255,255,255,0.18), transparent 15%), #07080d;
      }
      .handoff-card svg {
        position: absolute;
        inset: 13%;
        width: 74%;
        height: 74%;
        filter: drop-shadow(0 20px 18px rgba(0,0,0,0.28));
      }
      .handoff-card:not(.front) svg { opacity: 0.34; }
      .handoff-title {
        position: absolute;
        left: 1vw;
        right: -1vw;
        bottom: 4.2vh;
        z-index: 7;
        color: #fff;
        font-family: var(--display);
        font-size: clamp(108px, 18vw, 260px);
        line-height: 0.7;
        letter-spacing: 0;
        text-transform: uppercase;
        pointer-events: none;
      }
      .handoff-status {
        position: absolute;
        left: 24px;
        bottom: 26px;
        z-index: 8;
        color: #fff;
        font-size: 15px;
        font-weight: 800;
        letter-spacing: 0.04em;
      }
      body.handoff-lock { overflow: hidden; }
      @media (max-width: 900px) {
        .side-nav { display: none; }
        .hero { min-height: 1180px; }
        .cube-stage { top: 160px; height: 620px; }
        .cube-panel.main { left: 5vw; width: 90vw; }
        .cube-panel.left { left: -48vw; width: 58vw; }
        .cube-panel.right { right: -45vw; width: 62vw; }
        .hero-title { top: 360px; left: 22px; font-size: clamp(70px, 18vw, 110px); }
        .archive-card { left: 20px; right: 20px; bottom: 80px; grid-template-columns: 110px 1fr; }
        .media-block { min-height: 460px; }
        .article { margin-left: 0; padding-left: 20px; padding-right: 20px; }
        .page .ip-copy,
        .page .ip-copy-intro,
        .page .ip-copy-final {
          width: auto;
          margin-left: 0;
          margin-right: 0;
          padding-left: 22px;
          padding-right: 22px;
        }
        .page .ip-copy p {
          font-size: 17px;
          line-height: 1.78;
        }
        .page .ip-image-run,
        .page .ip-image-run--reverse {
          width: 100%;
          margin: 12vh 0;
          grid-template-columns: 1fr;
          gap: 12px;
          padding-left: 12px;
          padding-right: 12px;
        }
        .page .ip-image-slot,
        .page .ip-image-slot--wide,
        .page .ip-image-slot--tall {
          min-height: 58vh;
        }
        .project-nightwatch .content { padding-left: 0; padding-right: 0; }
        .project-nightwatch .story-article {
          margin-left: 0;
          max-width: none;
          padding-left: 20px;
          padding-right: 20px;
        }
        .project-nightwatch .case-intro-article {
          grid-template-columns: 1fr;
          gap: 28px;
          margin-right: 0;
        }
        .case-intro-visuals {
          min-height: 86vh;
        }
        .case-intro-photo-primary {
          left: 0;
          right: auto;
          width: min(76vw, 360px);
          height: 72vh;
        }
        .case-intro-photo-secondary {
          right: 0;
          width: min(54vw, 260px);
          height: 48vh;
        }
        .project-nightwatch .chapter-walk {
          width: 100%;
          margin-left: 0;
          margin-right: 0;
          padding-left: 12px;
          padding-right: 12px;
        }
        .project-nightwatch .chapter-layout,
        .project-nightwatch .chapter-entry .chapter-layout,
        .project-nightwatch .chapter-photo-check .chapter-layout,
        .project-nightwatch .chapter-transit .chapter-layout,
        .project-nightwatch .chapter-evidence .chapter-layout,
        .project-nightwatch .chapter-archive .chapter-layout {
          grid-template-columns: 1fr;
          grid-template-rows: auto auto;
          min-height: auto;
        }
        .project-nightwatch .chapter-content,
        .project-nightwatch .chapter-photo-check .chapter-content,
        .project-nightwatch .chapter-transit .chapter-content,
        .project-nightwatch .chapter-archive .chapter-content {
          width: auto;
          margin: 0;
          padding: 74px 18px 34px 78px;
        }
        .event-strip, .entry-row, .entity-row { grid-template-columns: 1fr; }
        .handoff-ring { top: 18vh; width: 82vw; }
        .handoff-title { font-size: 45vw; bottom: 6vh; }
      }
    </style>
    <div class="page project-${project.id}">
      <div class="loader-screen"></div>
      ${topbar()}
      <nav class="side-nav" aria-label="Section navigation">
        ${navItems.map(([label, id], index) => `<a class="${index === 0 ? 'active' : ''}" href="#${id}">${label}</a>`).join('')}
      </nav>
      <section class="home home--page" id="ip-cubes">
        ${cubeCarouselMarkup({ showTitle: false })}
      </section>
      <section class="hero" id="about">
        <div class="hero-bg-panel left"></div><div class="hero-bg-panel right"></div><div class="hero-blur-field"></div><div class="hero-index">${project.index}</div>
        <div class="cube-stage">
          <div class="cube-panel left"><div class="sigil">${projectVisual(leftProject, true)}</div></div>
          <div class="cube-panel main"><div class="sigil">${projectVisual(project, true)}</div></div>
          <div class="cube-panel right"><div class="sigil">${projectVisual(rightProject, true)}</div></div>
        </div>
        <h1 class="hero-title">${project.title}</h1>
        <div class="archive-card">
          <div class="archive-thumb">${projectVisual(project, true)}</div>
          <div class="meta-grid">
            <div><div class="meta-label">Launch Date</div><div class="meta-value">${project.date}</div></div>
            <div><div class="meta-label">Contract</div><div class="meta-value">${project.contract}</div></div>
          </div>
          <div></div><div class="tag-pill">${project.tag}</div>
        </div>
      </section>
      <section class="media-block ip-detail-media" aria-label="${project.title}配图">${detailMedia(project)}</section>
      <main class="content">
        ${renderProjectArticles(project)}
      </main>
      <section class="next-scroll" aria-label="继续向下滚动进入${nextProject.title}"><div class="next-project-preview">${projectVisual(nextProject, true)}</div></section>
      <div class="handoff" aria-hidden="true">
        <div class="handoff-ring">
          <div class="handoff-card left">${projectVisual(leftProject, true)}</div>
          <div class="handoff-card front">${projectVisual(project, true)}</div>
          <div class="handoff-card right">${projectVisual(nextProject, true)}</div>
        </div>

        <div class="handoff-status">Scroll for ${nextProject.short}</div>
      </div>
    </div>
  `;

  const sideLinks = Array.from(document.querySelectorAll('.side-nav a'));
  const navById = new Map(sideLinks.map(link => [link.getAttribute('href').slice(1), link]));
  const pageEl = document.querySelector('.page');
  const cubeHome = document.querySelector('.home--page');
  const cubeStage = document.querySelector('.cube-stage');
  const mainCube = document.querySelector('.cube-panel.main');
  const leftCube = document.querySelector('.cube-panel.left');
  const rightCube = document.querySelector('.cube-panel.right');
  const heroTitle = document.querySelector('.hero-title');
  const archiveCard = document.querySelector('.archive-card');
  const heroIndex = document.querySelector('.hero-index');
  const sideNav = document.querySelector('.side-nav');
  const nextScroll = document.querySelector('.next-scroll');
  const handoff = document.querySelector('.handoff');
  const handoffRing = document.querySelector('.handoff-ring');
  const routeMap = document.querySelector('[data-route-map]');
  const routePath = document.querySelector('[data-route-path]');
  const routeNodes = Array.from(document.querySelectorAll('[data-route-node]'));
  const handoffFaces = {
    left: document.querySelector('.handoff-card.left'),
    front: document.querySelector('.handoff-card.front'),
    right: document.querySelector('.handoff-card.right')
  };
  let handoffStarted = false;

  history.scrollRestoration = 'manual';
  document.documentElement.style.scrollBehavior = 'auto';
  window.scrollTo(0, cubeHome.offsetHeight);
  requestAnimationFrame(() => {
    document.documentElement.style.scrollBehavior = '';
  });

  bindCubeCarousel(cubeHome, {
    projects,
    projectVisual,
    wrapIndex: wrapProjectIndex,
    captureWheel: false,
    initialIndex: projectIndex,
    onEnter(next) {
      if (next.id === project.id) {
        document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      document.body.classList.remove('loaded');
      setTimeout(() => {
        window.top.location.href = `./ip.html?project=${next.id}`;
      }, 280);
    }
  });

  requestAnimationFrame(() => setTimeout(() => document.body.classList.add('loaded'), 540));
  requestAnimationFrame(() => {
    if (!routePath) return;
    const length = routePath.getTotalLength();
    routePath.style.setProperty('--route-length', length);
  });

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function setActiveNav(id) {
    const activeLink = navById.get(id);
    if (!activeLink || activeLink.classList.contains('active')) return;
    sideLinks.forEach(item => item.classList.remove('active'));
    activeLink.classList.add('active');
  }
  function updateActiveNav() {
    const marker = window.innerHeight * 0.38;
    let currentId = 'about';
    let closestDistance = Number.POSITIVE_INFINITY;
    navItems.forEach(([, id]) => {
      const section = document.getElementById(id);
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const distance = Math.abs(rect.top - marker);
      if (rect.top < window.innerHeight * 0.82 && rect.bottom > 96 && distance < closestDistance) {
        closestDistance = distance;
        currentId = id;
      }
    });
    setActiveNav(currentId);
  }

  let ticking = false;

  function updateMotion() {
    const origin = cubeHome ? cubeHome.offsetHeight : 0;
    const y = Math.max(0, (window.scrollY || 0) - origin);
    const p = clamp(y / 1000, 0, 1);
    const switchP = clamp((y - 220) / 760, 0, 1);
    pageEl.style.setProperty('--scroll', p.toFixed(4));
    cubeStage.style.transform = `translate3d(${switchP * -5}vw, ${p * -330}px, 0)`;
    cubeStage.style.opacity = String(clamp(1 - p * 1.28, 0, 1));
    mainCube.style.transform = `rotateZ(${-4.5 + p * 1.6}deg) rotateY(${-7 + switchP * 14}deg) translate3d(${switchP * -30}px, 0, ${80 - switchP * 160}px) scale(${1 - switchP * 0.05})`;
    mainCube.style.filter = `blur(${switchP * 1.4}px) brightness(${1 - switchP * 0.18})`;
    leftCube.style.transform = `rotateY(${64 + switchP * 4}deg) rotateZ(${-7 - switchP * 2}deg) translate3d(${switchP * -52}px, ${switchP * 16}px, ${-80 - switchP * 90}px)`;
    leftCube.style.opacity = String(clamp(1 - switchP * 1.1, 0, 1));
    rightCube.style.transform = `rotateY(${-60 + switchP * 34}deg) rotateZ(${4 - switchP * 4}deg) translate3d(${switchP * -230}px, ${switchP * 8}px, ${-90 + switchP * 180}px) scale(${1 + switchP * 0.08})`;
    rightCube.style.filter = `brightness(${0.78 + switchP * 0.3}) saturate(${1.4 - switchP * 0.2})`;
    heroTitle.style.transform = `translate3d(${p * 10}px, ${p * -410}px, 0) scale(${1 - p * 0.045})`;
    heroTitle.style.opacity = String(clamp(1 - p * 0.82, 0.18, 1));
    archiveCard.style.transform = `translate3d(0, ${p * -118}px, 0)`;
    heroIndex.style.transform = `translate3d(0, ${p * -170}px, 0)`;
    heroIndex.style.opacity = String(clamp(1 - p * 1.6, 0, 1));
    sideNav.style.transform = `translate3d(0, ${clamp(1440 - y, 96, 990)}px, 0)`;
    if (routeMap && routePath) {
      const rect = routeMap.getBoundingClientRect();
      const progress = clamp((window.innerHeight * 0.78 - rect.top) / (rect.height + window.innerHeight * 0.18), 0, 1);
      routeMap.style.setProperty('--route-progress', progress.toFixed(4));
      routeNodes.forEach((node, index) => {
        const nodeProgress = routeNodes.length <= 1 ? 1 : index / (routeNodes.length - 1);
        node.classList.toggle('is-passed', progress > nodeProgress + 0.08);
        node.classList.toggle('is-active', Math.abs(progress - nodeProgress) <= 0.12);
      });
    }
    updateActiveNav();
    ticking = false;
  }
  let lastPageScrollY = window.scrollY;
  window.addEventListener('scroll', () => {
    const currentY = window.scrollY;
    const atPageEnd = currentY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    if (currentY > lastPageScrollY && (nextScroll.getBoundingClientRect().top <= window.innerHeight * 0.08 || atPageEnd)) {
      startNextHandoff();
    }
    lastPageScrollY = currentY;
    if (!ticking) {
      requestAnimationFrame(updateMotion);
      ticking = true;
    }
  }, { passive: true });
  updateMotion();

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) entry.target.classList.add('in-view');
    });
  }, { threshold: 0.18 });
  document.querySelectorAll('.article, .archive-image, .event-card, .entity-row, .entry').forEach(el => revealObserver.observe(el));

  setupArchiveRail();
  if (['#stories', '#how-to-play', '#related-archives'].includes(location.hash)) {
    requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }));
  }


  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function setHandoffFace(face, projectForFace, role) {
    face.dataset.project = projectForFace.id;
    face.innerHTML = projectVisual(projectForFace, role !== 'front');
    face.classList.toggle('front', role === 'front');
    face.classList.toggle('left', role === 'left');
    face.classList.toggle('right', role === 'right');
  }

  function updateHandoffGeometry(angle = 0) {
    const size = handoffRing.getBoundingClientRect().width;
    const half = size / 2;
    const wallAngle = 72;
    const wallRadians = wallAngle * Math.PI / 180;
    const hingeX = half;
    const sideCenter = half + (Math.cos(wallRadians) * half) - size * 0.045;
    const sideZ = Math.sin(wallRadians) * half;
    const states = {
      '-2': { x: -sideCenter - size * 0.64, z: sideZ * 1.16, ry: wallAngle + 18, opacity: 0, filter: 0.42 },
      '-1': { x: -sideCenter, z: sideZ, ry: wallAngle, opacity: 0.94, filter: 0.86 },
      '0': { x: 0, z: 0, ry: 0, opacity: 1, filter: 1 },
      '1': { x: sideCenter, z: sideZ, ry: -wallAngle, opacity: 0.94, filter: 0.86 },
      '2': { x: sideCenter + size * 0.64, z: sideZ * 1.16, ry: -wallAngle - 18, opacity: 0, filter: 0.42 }
    };

    function mix(from, to, t) {
      return from + (to - from) * t;
    }

    function stateFor(slot) {
      const clamped = Math.max(-2, Math.min(2, slot));
      const lower = Math.floor(clamped);
      const upper = Math.ceil(clamped);
      if (lower === upper) return states[String(lower)];
      const start = states[String(lower)];
      const end = states[String(upper)];
      const t = clamped - lower;
      return {
        x: mix(start.x, end.x, t),
        z: mix(start.z, end.z, t),
        ry: mix(start.ry, end.ry, t),
        opacity: mix(start.opacity, end.opacity, t),
        filter: mix(start.filter, end.filter, t)
      };
    }

    function place(face, baseSlot) {
      const state = stateFor(baseSlot - angle);
      face.style.transform = `translate3d(calc(-50% + ${state.x}px), 0, ${state.z}px) rotateY(${state.ry}deg)`;
      face.style.opacity = state.opacity;
      face.style.filter = `brightness(${state.filter}) saturate(${face.classList.contains('front') ? 1 : 0.9})`;
      face.style.zIndex = String(Math.round((state.z + hingeX) * 10));
    }

    handoffRing.style.transform = 'translateX(-50%) rotateZ(-4deg)';
    place(handoffFaces.left, -1);
    place(handoffFaces.front, 0);
    place(handoffFaces.right, 1);
  }

  function startNextHandoff() {
    if (handoffStarted) return;
    handoffStarted = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.top.location.href = `./ip.html?project=${nextProject.id}`;
      return;
    }
    document.body.classList.add('handoff-lock');
    handoff.classList.add('is-active');
    updateHandoffGeometry(0);

    const duration = 980;
    const startedAt = performance.now() + 180;

    function step(now) {
      const t = Math.max(0, Math.min((now - startedAt) / duration, 1));
      updateHandoffGeometry(easeInOutCubic(t));
      if (t < 1) {
        requestAnimationFrame(step);
        return;
      }

      setHandoffFace(handoffFaces.left, project, 'left');
      setHandoffFace(handoffFaces.front, nextProject, 'front');
      setHandoffFace(handoffFaces.right, nextRightProject, 'right');
      updateHandoffGeometry(0);
      setTimeout(() => {
        window.top.location.href = `./ip.html?project=${nextProject.id}`;
      }, 260);
    }

    requestAnimationFrame(step);
  }
}

if (detailMode) renderDetail();
else renderHome();
