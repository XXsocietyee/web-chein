/* 城瘾官网共享站壳 —— 单一事实源:主导航 / 右上角登录 / 频道二级子导航 / 页脚。
   一级导航：首页、IP、构建、合作 + 右上角 登录/我的（2026-11-26 业主确认）。主题与游戏列表只从首页点进去。 */
(function () {
  var NAV = [
    { label: '首页', href: '/', match: ['/', '/index.html', '/topics.html', '/topic.html', '/pass.html', '/capabilities.html', '/checkout.html', '/payment.html'] },
    { label: '模式', href: '/ip.html', match: ['/ip.html', '/ip.html', '/preset-life.html'] },
    { label: '构建', href: '/build.html', match: ['/build.html', '/labs.html', '/d20.html'] },
    { label: '合作', href: '/about.html', match: ['/about.html', '/support.html', '/help.html', '/terms.html', '/privacy.html'] }
  ];

  // 仅登录态工作台与帮助合规页保留轻量子导航；公开的 build.html / labs.html / topics.html 零顶部 Tab
  var PROTECTED_PAGES = ['/workspace.html', '/creators.html', '/merchant.html', '/clubs.html', '/orders.html', '/account.html'];

  var SUB_NAVS = {
    support: {
      pages: ['/support.html', '/help.html', '/terms.html', '/privacy.html'],
      items: [
        { label: '联系我们与企业公示', href: '/about.html' },
        { label: '客服与投诉举报', href: '/support.html' },
        { label: '帮助与退款规则', href: '/help.html' },
        { label: '服务条款', href: '/terms.html' },
        { label: '隐私政策', href: '/privacy.html' }
      ]
    }
  };

  // 登录态统一控制台 App Shell（为全部 6 个后台页注入同一套固定左侧边栏，彻底统一设计）
  function mountWorkspaceShell() {
    var path = currentPath();
    if (PROTECTED_PAGES.indexOf(path) === -1 || !hasToken()) return;
    document.body.classList.add('cy-console-mode');
    if (document.querySelector('.cy-console-sidebar')) return;

    var userLabel = '已登录用户';
    try {
      var u = JSON.parse(localStorage.getItem('chein_user') || '{}');
      userLabel = u.nickName || u.userName || u.phonenumber || userLabel;
    } catch (e) {}

    var items = [
      { group: '我的', links: [
        { href: '/account.html', label: '我的家' },
        { href: '/orders.html', label: '订单与通行证' }
      ]},
      { group: '一起做', links: [
        { href: '/workspace.html', label: '工作台' },
        { href: '/creators.html', label: '发布主题' },
        { href: '/merchant.html', label: '我的店铺' },
        { href: '/clubs.html', label: '俱乐部' }
      ]}
    ];

    var navHtml = items.map(function (g) {
      return '<div class="cy-con-group">' + g.group + '</div>' +
        g.links.map(function (it) {
          var active = it.href === path ? ' is-active' : '';
          return '<a class="cy-con-link' + active + '" href="' + it.href + '"><span>' + it.label + '</span></a>';
        }).join('');
    }).join('');

    var aside = document.createElement('aside');
    aside.className = 'cy-console-sidebar';
    aside.setAttribute('aria-label', '城瘾控制台导航');
    aside.innerHTML =
      '<div class="cy-con-user">' +
        '<span class="cy-con-dot"></span>' +
        '<div><strong>' + userLabel + '</strong><small>已登录</small></div>' +
      '</div>' +
      '<nav class="cy-con-nav">' + navHtml + '</nav>' +
      '<div class="cy-con-foot">' +
        '<a href="/">← 回到官网</a>' +
        '<button type="button" id="cyConLogout">退出登录</button>' +
      '</div>';
    document.body.appendChild(aside);
    aside.querySelector('#cyConLogout').addEventListener('click', function () {
      try { localStorage.removeItem('chein_token'); localStorage.removeItem('chein_user'); } catch (e) {}
      location.href = '/login.html';
    });
  }

  function currentPath() {
    var p = location.pathname.replace(/\/$/, '') || '/';
    return p === '' ? '/' : p;
  }

  function hasToken() {
    try { return Boolean(localStorage.getItem('chein_token')); } catch (e) { return false; }
  }

  // 语言：和首页共用 localStorage.chein_lang；英文词表在 /site-i18n-en.js，选了 English 才加载
  function siteLang() {
    try { return localStorage.getItem('chein_lang') === 'en' ? 'en' : 'zh'; } catch (e) { return 'zh'; }
  }
  function langButton() {
    return '<button type="button" class="cy-header__lang" id="cyLangBtn" aria-label="Switch language" ' +
      'style="background:none;border:0;color:inherit;font:inherit;font-size:13px;opacity:.74;cursor:pointer;padding:10px 4px;margin-right:10px;">' +
      (siteLang() === 'en' ? '中文' : 'EN') + '</button>';
  }

  function buildHeader() {
    var path = currentPath();
    var loggedIn = hasToken();
    var links = NAV.map(function (n) {
      var active = n.match.indexOf(path) !== -1 ? ' aria-current="page"' : '';
      return '<a href="' + n.href + '"' + active + '>' + n.label + '</a>';
    }).join('');

    var mobileAuth = loggedIn
      ? '<a class="cy-nav-mobile-auth" href="/account.html">我的家</a>'
      : '<a class="cy-nav-mobile-auth" href="/login.html">登录</a>';

    var actionsHtml = loggedIn
      ? '<div class="cy-header__actions">' + langButton() + '<div class="cy-auth-menu">' +
          '<a class="cy-header__pill" href="/account.html">我的 ▾</a>' +
          '<div class="cy-auth-dropdown">' +
            '<a href="/account.html">我的家</a>' +
            '<a href="/creators.html">发布主题工作台</a>' +
            '<a href="/merchant.html">商家入驻与店铺后台</a>' +
            '<a href="/clubs.html">俱乐部与主理人后台</a>' +
            '<a href="/orders.html">我的订单中心</a>' +
            '<a href="/account.html">账号与安全设置</a>' +
            '<button type="button" id="cyQuickLogout" style="color:#EB8280;">退出登录</button>' +
          '</div>' +
        '</div></div>'
      : '<div class="cy-header__actions">' + langButton() + '<a class="cy-header__pill" href="/login.html">登录</a></div>';

    var header = document.createElement('header');
    header.className = 'cy-header';
    var showBack = path !== '/' && path !== '/index.html';
    var backHtml = showBack
      ? '<button type="button" class="cy-header__back" id="cyHeaderBack" aria-label="返回上一页">← 返回</button>'
      : '';
    header.innerHTML =
      '<a class="cy-header__logo" href="/" aria-label="城瘾首页"><img src="/assets/logo-header.png" width="41" height="36" alt="城瘾"></a>' +
      backHtml +
      '<button class="cy-burger" aria-label="菜单" aria-expanded="false" aria-controls="cyNav">' +
        '<span></span><span></span><span></span></button>' +
      '<nav class="cy-nav" id="cyNav" aria-label="主导航">' + links + mobileAuth + '</nav>' +
      actionsHtml;
    var langBtn = header.querySelector('#cyLangBtn');
    if (langBtn) {
      langBtn.addEventListener('click', function () {
        try { localStorage.setItem('chein_lang', siteLang() === 'en' ? 'zh' : 'en'); } catch (e) {}
        location.reload();
      });
    }
    var backBtn = header.querySelector('#cyHeaderBack');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        if (history.length > 1 && document.referrer && document.referrer.indexOf(location.origin) === 0) {
          history.back();
        } else {
          location.href = '/';
        }
      });
    }

    var burger = header.querySelector('.cy-burger');
    var nav = header.querySelector('.cy-nav');
    burger.addEventListener('click', function () {
      var open = nav.getAttribute('data-open') === 'true';
      nav.setAttribute('data-open', String(!open));
      burger.setAttribute('aria-expanded', String(!open));
    });
    header.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') {
        nav.setAttribute('data-open', 'false');
        burger.setAttribute('aria-expanded', 'false');
        burger.focus();
      }
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) {
        nav.setAttribute('data-open', 'false');
        burger.setAttribute('aria-expanded', 'false');
      }
    });
    var logoutBtn = header.querySelector('#cyQuickLogout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        try { localStorage.removeItem('chein_token'); localStorage.removeItem('chein_user'); } catch (e) {}
        location.href = '/login.html';
      });
    }
    // 滚动 > 40px 吸顶毛玻璃态
    function syncScrollHeader() {
      header.classList.toggle('is-scrolled', window.scrollY > 40);
    }
    window.addEventListener('scroll', syncScrollHeader, { passive: true });
    syncScrollHeader();
    return header;
  }

  function enforceAuthGate() {
    var path = currentPath();
    if (PROTECTED_PAGES.indexOf(path) === -1 || hasToken()) return false;
    var main = document.querySelector('main');
    if (!main) return false;
    var titleMap = {
      '/workspace.html': '城瘾创作者 · 商家 · 俱乐部工作台',
      '/creators.html': '发布主题地图工作台',
      '/merchant.html': '商家入驻与店铺管理后台',
      '/clubs.html': '俱乐部与主理人管理后台',
      '/orders.html': '我的订单与核销记录',
      '/account.html': '账号与安全中心'
    };
    var redirect = encodeURIComponent(location.pathname + location.search);
    main.className = 'cy-main';
    main.style.cssText = 'min-height:78vh;display:flex;align-items:center;justify-content:center;padding:120px 6vw 80px;';
    main.innerHTML =
      '<section style="max-width:560px;width:100%;border-top:1px solid rgba(255,255,255,0.16);padding-top:36px;">' +
        '<p style="font-family:var(--cy-mono,monospace);font-size:11px;letter-spacing:0.12em;color:rgba(255,255,255,0.46);margin:0 0 18px;text-transform:uppercase;">AUTH REQUIRED · 登录后开放后台</p>' +
        '<h1 style="font-size:clamp(30px,4vw,46px);font-weight:400;line-height:1.15;color:#fff;margin:0 0 16px;">' + (titleMap[path] || '城瘾后台工作台') + '</h1>' +
        '<p style="font-size:15px;line-height:1.75;color:rgba(255,255,255,0.56);margin:0 0 32px;">为保障平台创作者、合作门店与俱乐部主理人的数据安全，发布主题表单、商家入驻与店铺后台、俱乐部管理以及订单中心均在登录后开放。</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:12px;">' +
          '<a class="cy-btn cy-btn--primary" href="/login.html?redirect=' + redirect + '">立即登录进入后台 →</a>' +
          '<a class="cy-btn cy-btn--ghost" href="/register.html?redirect=' + redirect + '">注册城瘾账号</a>' +
          '<a class="cy-btn cy-btn--ghost" href="/build.html">返回城瘾蓝图</a>' +
        '</div>' +
      '</section>';
    return true;
  }

  function mountSubNav() {
    var path = currentPath();
    if (PROTECTED_PAGES.indexOf(path) !== -1 && !hasToken()) return;
    var main = document.querySelector('main.cy-main');
    if (!main || main.querySelector('.cy-subnav')) return;

    var groupKey = Object.keys(SUB_NAVS).find(function (k) {
      return SUB_NAVS[k].pages.indexOf(path) !== -1;
    });
    if (!groupKey) return;

    var nav = document.createElement('nav');
    nav.className = 'cy-subnav';
    nav.setAttribute('aria-label', '频道子导航');
    nav.innerHTML = SUB_NAVS[groupKey].items.map(function (it) {
      var active = it.href === path ? ' aria-current="page"' : '';
      return '<a href="' + it.href + '"' + active + '>' + it.label + '</a>';
    }).join('');
    main.insertBefore(nav, main.firstChild);
  }

  function buildFooter() {
    var loggedIn = hasToken();
    var footer = document.createElement('footer');
    footer.className = 'cy-footer';
    var buildLinks = loggedIn
      ? '<a href="/build.html">城瘾蓝图</a>' +
        '<a href="/labs.html">3D & VR 互动实验场</a>' +
        '<a href="/workspace.html">进入工作台后台</a>'
      : '<a href="/build.html">城瘾蓝图</a>' +
        '<a href="/labs.html">3D & VR 互动实验场</a>' +
        '<a href="/login.html?redirect=%2Fworkspace.html">登录创作者与商家后台</a>';
    var accountLinks = loggedIn
      ? '<a href="/terms.html">服务条款</a>' +
        '<a href="/privacy.html">隐私政策</a>' +
        '<a href="/workspace.html">控制台总览</a>'
      : '<a href="/terms.html">服务条款</a>' +
        '<a href="/privacy.html">隐私政策</a>' +
        '<a href="/login.html">登录 / 注册</a>';
    footer.innerHTML =
      '<div class="cy-footer__top">' +
        '<div>' +
          '<div class="cy-footer__brand">城瘾</div>' +
          '<p class="cy-footer__tag">把城市变成一场真人解谜游戏。城市探索 · 3D & VR 互动 · 商家与俱乐部生态。</p>' +
        '</div>' +
        '<div class="cy-footer__cols">' +
          '<div class="cy-footer__col"><h4>玩</h4>' +
            '<a href="/topics.html">游戏与城市主题</a>' +
            '<a href="/pass.html">30天通行证</a>' +
            '<a href="/ip.html">城市故事档案</a></div>' +
          '<div class="cy-footer__col"><h4>合作</h4>' + buildLinks + '</div>' +
          '<div class="cy-footer__col"><h4>联系与支持</h4>' +
            '<a href="/about.html">联系我们与企业公示</a>' +
            '<a href="/support.html">客服与投诉举报</a>' +
            '<a href="/help.html">帮助与退款规则</a></div>' +
          '<nav class="cy-footer__col" aria-label="网站政策"><h4>政策</h4>' + accountLinks + '</nav>' +
        '</div>' +
      '</div>' +
      '<div class="cy-footer__bottom">' +
        '<span>&copy; 2026 上海城瘾科技有限公司 · 城瘾 hub</span>' +
        '<span class="cy-footer__meta">' +
          '<a href="https://chein.ink" target="_blank" rel="noopener noreferrer">chein.ink</a>' +
          '<a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">沪ICP备2026043558号-1</a>' +
          '<span>增值电信业务经营许可证 ICP / EDI（申报中）</span>' +
        '</span>' +
      '</div>';
    return footer;
  }

  function mountMicroCraft() {
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var isTouch = window.matchMedia('(pointer: coarse)').matches;

    // 0. 极克制胶片颗粒纹理层
    if (!document.querySelector('.cy-grain')) {
      var grain = document.createElement('div');
      grain.className = 'cy-grain';
      grain.setAttribute('aria-hidden', 'true');
      document.body.appendChild(grain);
    }

    // 1. 纯 CSS 滚动进度细条
    if (!document.querySelector('.cy-scroll-bar')) {
      var bar = document.createElement('div');
      bar.className = 'cy-scroll-bar';
      document.body.appendChild(bar);
    }

    // 2. 全局 Sonner 风格暗黑 Toast（window.cyToast）
    var stack = document.createElement('div');
    stack.className = 'cy-toast-stack';
    document.body.appendChild(stack);
    window.cyToast = function (text, duration) {
      var el = document.createElement('div');
      el.className = 'cy-toast';
      el.textContent = text;
      stack.appendChild(el);
      setTimeout(function () {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.2s';
        setTimeout(function () { el.remove(); }, 220);
      }, duration || 2800);
    };

    // 2.5 全局星点粒子爆发微交互（#69 Josh Comeau 风格）
    window.cyBurst = function (x, y) {
      if (reducedMotion) return;
      var colors = ['#ffffff', '#ff5a36', '#89D0FF', '#EBBF9A'];
      for (var i = 0; i < 10; i++) {
        var p = document.createElement('span');
        p.className = 'cy-particle';
        var angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
        var dist = 26 + Math.random() * 34;
        p.style.left = x + 'px';
        p.style.top = y + 'px';
        p.style.background = colors[i % colors.length];
        p.style.setProperty('--dx', (Math.cos(angle) * dist).toFixed(1) + 'px');
        p.style.setProperty('--dy', (Math.sin(angle) * dist).toFixed(1) + 'px');
        document.body.appendChild(p);
        setTimeout((function (node) { return function () { node.remove(); }; })(p), 680);
      }
    };

    // 2.55 移动端轻量触感反馈（#184）与原生 Web Share API（#183）
    window.cyHaptic = function (pattern) {
      try { if (navigator.vibrate) navigator.vibrate(pattern || 10); } catch (e) {}
    };
    window.cyShare = function (opts) {
      var data = {
        title: (opts && opts.title) || document.title,
        text: (opts && opts.text) || '和我一起加入城瘾现实城市解谜任务',
        url: (opts && opts.url) || location.href
      };
      if (navigator.share) {
        navigator.share(data).catch(function () {});
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(data.url).then(function () {
          window.cyToast('已复制任务链接，发给队友即可一起组队');
          window.cyPlayTick('success');
        }).catch(function () {
          window.cyToast('链接：' + data.url);
        });
      } else {
        window.cyToast('链接：' + data.url);
      }
    };

    // 2.58 前后双景深 3D 漂浮物 + 鼠标滑动流体尾流扰动（游戏页、登录后后台与专注表单页自动屏蔽前景干扰）
    var curP = currentPath();
    var isGamePage = curP === '/labs.html' || curP === '/d20.html' || document.body.classList.contains('cy-console-mode');
    var isFormFocusPage = ['/login.html', '/register.html', '/reset.html', '/support.html', '/checkout.html', '/payment.html'].indexOf(curP) !== -1;
    var cosmos = document.querySelector('.cy-cosmos');
    if (cosmos && !reducedMotion && !isGamePage && !isFormFocusPage && !cosmos.querySelector('canvas')) {
      var backCv = document.createElement('canvas');
      backCv.style.cssText = 'width:100%;height:100%;display:block;';
      cosmos.appendChild(backCv);

      // 前景大号 3D 漂浮层（位于文字前面，mix-blend-mode: difference 自动在黑/白底反差显色）
      var frontCv = document.createElement('canvas');
      frontCv.className = 'cy-float-front';
      frontCv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:900;mix-blend-mode:difference;display:block;';
      document.body.appendChild(frontCv);

      var bCtx = backCv.getContext('2d');
      var fCtx = frontCv.getContext('2d');
      if (bCtx && fCtx) {
        var W = 1, H = 1, dpr = Math.min(window.devicePixelRatio || 1, 2);
        var BACK_COUNT = isTouch ? 36 : 82;
        var FRONT_COUNT = 0;   // 前景飘着的方块和碎片去掉了（2026-11-28），只留远处的小星点
        var backPts = [];
        var frontPts = [];
        var mouse = { x: -9999, y: -9999, vx: 0, vy: 0, lastX: -9999, lastY: -9999, active: false };

        function resizeP() {
          W = window.innerWidth || 1;
          H = window.innerHeight || 1;
          backCv.width = Math.floor(W * dpr);
          backCv.height = Math.floor(H * dpr);
          frontCv.width = Math.floor(W * dpr);
          frontCv.height = Math.floor(H * dpr);
          bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          fCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resizeP();
        window.addEventListener('resize', resizeP, { passive: true });

        // 后景：细小、缓慢，像远处微雪向下斜飘（depth 0.22..0.52）
        for (var bi = 0; bi < BACK_COUNT; bi++) {
          var bd = 0.22 + Math.random() * 0.3;
          backPts.push({
            x: Math.random() * W, y: Math.random() * H,
            vx: (0.06 + Math.random() * 0.14) * bd, vy: (0.28 + Math.random() * 0.42) * bd,
            baseVx: (0.06 + Math.random() * 0.14) * bd, baseVy: (0.28 + Math.random() * 0.42) * bd,
            size: 1.0 + Math.random() * 1.7, depth: bd,
            alpha: 0.16 + Math.random() * 0.28, phase: Math.random() * Math.PI * 2,
            shape: bi % 5 === 0 ? 'diamond' : 'dot'
          });
        }
        // 前景：更大、更快，像近处飘雪向下斜掠（depth 0.85..1.35）
        for (var fi = 0; fi < FRONT_COUNT; fi++) {
          var fd = 0.85 + Math.random() * 0.5;
          frontPts.push({
            x: Math.random() * W, y: Math.random() * H,
            vx: (0.14 + Math.random() * 0.24) * fd, vy: (0.55 + Math.random() * 0.65) * fd,
            baseVx: (0.14 + Math.random() * 0.24) * fd, baseVy: (0.55 + Math.random() * 0.65) * fd,
            size: 4.5 + Math.random() * 6.5, depth: fd,
            alpha: 0.5 + Math.random() * 0.32, phase: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 0.55,
            shape: fi % 3 === 0 ? 'cube' : (fi % 3 === 1 ? 'diamond' : 'shard')
          });
        }

        window.addEventListener('pointermove', function (e) {
          if (mouse.lastX > -9000) {
            mouse.vx = Math.max(-18, Math.min(18, e.clientX - mouse.lastX));
            mouse.vy = Math.max(-18, Math.min(18, e.clientY - mouse.lastY));
          }
          mouse.lastX = e.clientX; mouse.lastY = e.clientY;
          mouse.x = e.clientX; mouse.y = e.clientY;
          mouse.active = true;
        }, { passive: true });

        function stepLayer(ctx2, arr, t, scrollDelta, radius, forceMul, isFront) {
          ctx2.clearRect(0, 0, W, H);
          for (var i = 0; i < arr.length; i++) {
            var p = arr[i];
            // 极克制的鼠标轻微散开（仅 115px 范围内柔和让开）
            if (mouse.active) {
              var dx = p.x - mouse.x, dy = p.y - mouse.y;
              var distSq = dx * dx + dy * dy;
              if (distSq < radius * radius && distSq > 1) {
                var dist = Math.sqrt(distSq);
                var force = (1 - dist / radius) * p.depth;
                p.vx += ((dx / dist) * force * forceMul) + mouse.vx * force * 0.032;
                p.vy += ((dy / dist) * force * forceMul) + mouse.vy * force * 0.032;
              }
            }
            p.vx += (p.baseVx - p.vx) * 0.045;
            p.vy += (p.baseVy - p.vy) * 0.045;
            p.x += p.vx + Math.sin(t * 0.8 + p.phase) * 0.22 * p.depth;
            p.y += p.vy - scrollDelta * (isFront ? 0.52 : 0.14) * p.depth;

            if (p.x < -24) p.x = W + 24;
            if (p.x > W + 24) p.x = -24;
            if (p.y < -24) p.y = H + 24;
            if (p.y > H + 24) p.y = -24;

            var speedGlow = Math.min(1, (Math.abs(p.vx) + Math.abs(p.vy)) * 0.22);
            ctx2.fillStyle = isFront
              ? 'rgba(255,255,255,' + Math.min(0.92, p.alpha + speedGlow * 0.2).toFixed(3) + ')'
              : 'rgba(220,228,255,' + Math.min(0.75, p.alpha + speedGlow * 0.3).toFixed(3) + ')';

            if (!isFront) {
              if (p.shape === 'diamond') {
                ctx2.save(); ctx2.translate(p.x, p.y); ctx2.rotate(t * 0.3 + p.phase);
                ctx2.fillRect(-p.size, -p.size, p.size * 2, p.size * 2); ctx2.restore();
              } else {
                ctx2.beginPath(); ctx2.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx2.fill();
              }
            } else {
              // 前景 3D 透视旋转几何体（伪 3D 纵横压缩 + 旋转）
              var scaleX = 0.45 + 0.55 * Math.abs(Math.cos(t * 0.9 + p.phase));
              ctx2.save();
              ctx2.translate(p.x, p.y);
              ctx2.rotate(t * p.spin + p.phase);
              ctx2.scale(scaleX, 1);
              if (p.shape === 'cube') {
                ctx2.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
              } else if (p.shape === 'diamond') {
                ctx2.beginPath();
                ctx2.moveTo(0, -p.size * 0.72); ctx2.lineTo(p.size * 0.55, 0);
                ctx2.lineTo(0, p.size * 0.72); ctx2.lineTo(-p.size * 0.55, 0);
                ctx2.closePath(); ctx2.fill();
              } else {
                ctx2.beginPath();
                ctx2.moveTo(0, -p.size * 0.65); ctx2.lineTo(p.size * 0.6, p.size * 0.5);
                ctx2.lineTo(-p.size * 0.5, p.size * 0.35);
                ctx2.closePath(); ctx2.fill();
              }
              ctx2.restore();
            }
          }
        }

        var rafP = 0;
        var lastScrollP = window.scrollY || 0;
        function drawParticles(now) {
          if (document.hidden) { rafP = 0; return; }
          var t = now * 0.001;
          var curScroll = window.scrollY || 0;
          var scrollDelta = Math.max(-45, Math.min(45, curScroll - lastScrollP));
          lastScrollP = curScroll;
          mouse.vx *= 0.9; mouse.vy *= 0.9;
          stepLayer(bCtx, backPts, t, scrollDelta, 115, 0.14, false);
          stepLayer(fCtx, frontPts, t, scrollDelta, 135, 0.22, true);
          rafP = requestAnimationFrame(drawParticles);
        }
        document.addEventListener('visibilitychange', function () {
          if (!document.hidden && !rafP) rafP = requestAnimationFrame(drawParticles);
        });
        rafP = requestAnimationFrame(drawParticles);
      }
    }

    // 2.6 全局 Web Audio 触感微音效（#56 Rauno Freiberg · 默认静音，可一键开启）
    var audioCtx = null;
    var sfxOn = false;
    try { sfxOn = localStorage.getItem('chein_sfx') === '1'; } catch (e) {}
    window.cyPlayTick = function (kind) {
      if (!sfxOn) return;
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        var now = audioCtx.currentTime;
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        if (kind === 'success') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(523, now);
          osc.frequency.setValueAtTime(659, now + 0.06);
          osc.frequency.setValueAtTime(784, now + 0.12);
          gain.gain.setValueAtTime(0.055, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          osc.start(now); osc.stop(now + 0.25);
        } else if (kind === 'error') {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(92, now + 0.09);
          gain.gain.setValueAtTime(0.04, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
          osc.start(now); osc.stop(now + 0.11);
        } else if (kind === 'open') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(440, now);
          osc.frequency.exponentialRampToValueAtTime(660, now + 0.07);
          gain.gain.setValueAtTime(0.04, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
          osc.start(now); osc.stop(now + 0.1);
        } else {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(620, now);
          osc.frequency.exponentialRampToValueAtTime(240, now + 0.032);
          gain.gain.setValueAtTime(0.035, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
          osc.start(now); osc.stop(now + 0.04);
        }
      } catch (e) {}
    };
    document.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('.cy-btn, .cy-tab, .cy-filter-btn, .cy-nav a, .cy-header__pill')) {
        window.cyPlayTick('tap');
        window.cyHaptic(8);
      }
    });

    // 3. 悬停 120ms 静默 prefetch 站内页面（@shuding_ 秒开优化）
    var prefetched = {};
    var hoverTimer = null;
    document.addEventListener('pointerover', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href^="/"]') : null;
      if (!a) return;
      var href = a.getAttribute('href');
      if (!href || prefetched[href] || href === location.pathname) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(function () {
        prefetched[href] = true;
        var link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = href;
        document.head.appendChild(link);
      }, 120);
    });

    // 4. 全局 Cmd/Ctrl + K 命令面板（支持 ↑/↓/↵ 键盘选择 + `>` 隐藏终端模式）
    var CMD_ITEMS = [
      { label: '探索首页', tag: 'HOME', href: '/' },
      { label: '主题活动商城（按城市筛选）', tag: 'SHOP', href: '/topics.html' },
      { label: '30 天城市探索通行证 ¥39', tag: 'PASS', href: '/pass.html' },
      { label: '创作者地图工作台（发布多章节主题）', tag: 'STUDIO', href: '/creators.html' },
      { label: '商家工作台与入驻申请', tag: 'MERCHANT', href: '/merchant.html' },
      { label: '俱乐部中心与主理人', tag: 'CLUBS', href: '/clubs.html' },
      { label: '五种模式与预制人生', tag: 'IP', href: '/ip.html' },
      { label: '3D 互动实验场（纸飞机 / 记忆粒子 / 探照灯）', tag: 'LABS', href: '/labs.html' },
      { label: '我的订单中心', tag: 'ORDERS', href: '/orders.html' },
      { label: '客服投诉与帮助退款规则', tag: 'SUPPORT', href: '/support.html' }
    ];
    var dlg = document.createElement('dialog');
    dlg.className = 'cy-dialog';
    dlg.setAttribute('closedby', 'any');
    dlg.setAttribute('aria-label', '快捷跳转命令面板');
    dlg.innerHTML =
      '<div class="cy-cmdk-box">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
          '<span style="font-family:\'DM Mono\',monospace;font-size:11px;color:rgba(255,255,255,0.45);letter-spacing:0.1em;">CHEIN OS · QUICK JUMP (输入 > 进入终端)</span>' +
          '<span style="font-family:\'DM Mono\',monospace;font-size:11px;color:rgba(255,255,255,0.45);">↑↓ 选择 · ↵ 进入 · ESC</span>' +
        '</div>' +
        '<input id="cyCmdInput" class="cy-cmdk-input" type="search" placeholder="输入关键词跳转，或输入 > status / > shanghai..." autocomplete="off" />' +
        '<div id="cyCmdList" class="cy-cmdk-list"></div>' +
      '</div>';
    document.body.appendChild(dlg);

    var cmdInput = dlg.querySelector('#cyCmdInput');
    var cmdList = dlg.querySelector('#cyCmdList');
    var selectedIdx = 0;

    function syncSelected() {
      var items = cmdList.querySelectorAll('.cy-cmdk-item');
      items.forEach(function (el, i) { el.classList.toggle('is-selected', i === selectedIdx); });
    }

    function runTerminalCmd(raw) {
      var cmd = raw.slice(1).trim().toLowerCase();
      if (cmd === 'status' || cmd === 'ping') {
        window.cyToast('CHEIN OS v2.6 · 节点在线：上海 / 杭州 / 西安 / 三亚 · 延迟 18ms');
      } else if (cmd === 'shanghai' || cmd === '上海') {
        location.href = '/topics.html?city=' + encodeURIComponent('上海');
      } else if (cmd === 'hangzhou' || cmd === '杭州') {
        location.href = '/topics.html?city=' + encodeURIComponent('杭州');
      } else if (cmd === 'xian' || cmd === '西安') {
        location.href = '/topics.html?city=' + encodeURIComponent('西安');
      } else if (cmd === 'sanya' || cmd === '三亚') {
        location.href = '/topics.html?city=' + encodeURIComponent('三亚');
      } else if (cmd === 'pass') {
        location.href = '/pass.html';
      } else if (cmd === 'audio' || cmd === 'sfx') {
        toggleSfx();
      } else {
        window.cyToast('可用指令：> status · > shanghai · > hangzhou · > xian · > pass · > audio');
      }
      dlg.close();
    }

    function renderCmd(q) {
      var kw = (q || '').trim().toLowerCase();
      selectedIdx = 0;
      if (kw.charAt(0) === '>') {
        cmdList.innerHTML =
          '<button type="button" class="cy-cmdk-item is-selected" data-term="1" style="width:100%;background:none;border:0;text-align:left;cursor:pointer;">' +
            '<span>执行终端指令：' + kw.replace(/[<>&"]/g, '') + '</span><span>EXEC ↵</span>' +
          '</button>' +
          '<div style="padding:8px 12px;font-family:\'DM Mono\',monospace;font-size:11px;color:rgba(255,255,255,0.42);">支持指令：> status / > shanghai / > hangzhou / > xian / > pass / > audio</div>';
        var termBtn = cmdList.querySelector('[data-term]');
        if (termBtn) termBtn.addEventListener('click', function () { runTerminalCmd(kw); });
        return;
      }
      var list = CMD_ITEMS.filter(function (it) {
        return !kw || it.label.toLowerCase().indexOf(kw) !== -1 || it.tag.toLowerCase().indexOf(kw) !== -1;
      });
      cmdList.innerHTML = list.map(function (it, idx) {
        return '<a class="cy-cmdk-item' + (idx === 0 ? ' is-selected' : '') + '" href="' + it.href + '"><span>' + it.label + '</span><span>' + it.tag + '</span></a>';
      }).join('') || '<div style="padding:12px;color:rgba(255,255,255,0.45);font-size:13px;">未找到匹配入口</div>';
    }

    function openCmdK() {
      cmdInput.value = '';
      renderCmd('');
      dlg.showModal();
      cmdInput.focus();
      window.cyPlayTick('open');
    }

    cmdInput.addEventListener('input', function () { renderCmd(cmdInput.value); });
    cmdInput.addEventListener('keydown', function (e) {
      var items = cmdList.querySelectorAll('.cy-cmdk-item');
      if (e.key === 'ArrowDown' && items.length) {
        e.preventDefault();
        selectedIdx = (selectedIdx + 1) % items.length;
        syncSelected();
      } else if (e.key === 'ArrowUp' && items.length) {
        e.preventDefault();
        selectedIdx = (selectedIdx - 1 + items.length) % items.length;
        syncSelected();
      } else if (e.key === 'Enter') {
        var val = cmdInput.value.trim();
        if (val.charAt(0) === '>') {
          e.preventDefault();
          runTerminalCmd(val);
        } else if (items[selectedIdx]) {
          e.preventDefault();
          items[selectedIdx].click();
        }
      }
    });

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (dlg.open) dlg.close();
        else openCmdK();
      }
    });

    // 5. 全站卡片统一鼠标聚光灯追踪（@jh3y） + 磁吸主按钮（使用 CSS 变量 --mx/--my，不覆盖 :active 缩放！）
    if (!reducedMotion && !isTouch) {
      document.addEventListener('pointermove', function (e) {
        var card = e.target && e.target.closest ? e.target.closest('.cy-card') : null;
        if (card) {
          var r = card.getBoundingClientRect();
          card.style.setProperty('--cx', (e.clientX - r.left).toFixed(0) + 'px');
          card.style.setProperty('--cy', (e.clientY - r.top).toFixed(0) + 'px');
        }
        var mag = e.target && e.target.closest ? e.target.closest('.cy-btn--primary, .cy-header__pill') : null;
        if (mag && !mag.disabled) {
          var br = mag.getBoundingClientRect();
          var dx = ((e.clientX - (br.left + br.width / 2)) / (br.width / 2)) * 3.5;
          var dy = ((e.clientY - (br.top + br.height / 2)) / (br.height / 2)) * 2.5;
          mag.style.setProperty('--mx', dx.toFixed(1) + 'px');
          mag.style.setProperty('--my', dy.toFixed(1) + 'px');
        }
      }, { passive: true });
      document.addEventListener('pointerout', function (e) {
        var mag = e.target && e.target.closest ? e.target.closest('.cy-btn--primary, .cy-header__pill') : null;
        if (mag && (!e.relatedTarget || !mag.contains(e.relatedTarget))) {
          mag.style.setProperty('--mx', '0px');
          mag.style.setProperty('--my', '0px');
        }
      });
    }

    // 5.5 全站按钮点击涟漪（Ripple）触感反馈
    if (!reducedMotion) {
      document.addEventListener('pointerdown', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.cy-btn, .cy-header__pill, .UIBtn') : null;
        if (!btn || btn.disabled) return;
        var rect = btn.getBoundingClientRect();
        var size = Math.max(rect.width, rect.height) * 1.8;
        var rip = document.createElement('span');
        rip.className = 'cy-click-ripple';
        rip.style.width = size + 'px';
        rip.style.height = size + 'px';
        rip.style.left = (e.clientX - rect.left) + 'px';
        rip.style.top = (e.clientY - rect.top) + 'px';
        btn.appendChild(rip);
        setTimeout(function () { rip.remove(); }, 440);
      });
    }

    // 5.6 全站跨页幕布转场动画 + 顶部光束（Safari / Chrome 100% 通用，bfcache 秒恢复）
    var navBeam = document.createElement('div');
    navBeam.className = 'cy-nav-beam';
    document.body.appendChild(navBeam);

    var curtain = document.createElement('div');
    curtain.className = 'cy-curtain is-entering';
    curtain.setAttribute('aria-hidden', 'true');
    document.body.appendChild(curtain);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        curtain.classList.remove('is-entering');
      });
    });

    window.addEventListener('pageshow', function () {
      document.documentElement.classList.remove('cy-page-leaving');
      navBeam.classList.remove('is-active');
      curtain.classList.remove('is-leaving', 'is-entering');
    });
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      var rawHref = a.getAttribute('href') || '';
      if (!rawHref || rawHref.charAt(0) === '#' || rawHref.indexOf('javascript:') === 0 || rawHref.indexOf('mailto:') === 0 || rawHref.indexOf('tel:') === 0) return;
      var url;
      try { url = new URL(a.href, location.href); } catch (err) { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      if (reducedMotion) return;
      e.preventDefault();
      navBeam.classList.add('is-active');
      curtain.classList.add('is-leaving');
      document.documentElement.classList.add('cy-page-leaving');
      setTimeout(function () { location.href = url.href; }, 320);
    });

    // 5.7 全站统一滚动编舞引擎（每个页面自动拥有向下/向上滑动浮现 + 轻量双向视差浮动）
    if (!reducedMotion && 'IntersectionObserver' in window) {
      var isHome = Boolean(document.querySelector('.SectionHomepageHero'));
      var lastScrollY = window.scrollY;
      var scrollDir = 1; // 1 = down, -1 = up
      var observedSet = new WeakSet();
      var floatEls = [];

      var io = new IntersectionObserver(function (entries) {
        var batch = 0;
        entries.forEach(function (entry) {
          var el = entry.target;
          if (entry.isIntersecting) {
            el.style.setProperty('--cy-delay', Math.min(batch * 55, 200) + 'ms');
            batch++;
            el.classList.add('is-inview');
            setTimeout(function () { el.classList.add('is-settled'); }, 720);
            io.unobserve(el); // 获奖站原则：揭示后保持常驻清晰，不再回滚闪烁消失
          }
        });
      }, { threshold: 0.05, rootMargin: '0px 0px -24px 0px' });

      function registerRevealTargets(root) {
        if (!root || !root.querySelectorAll) return;
        var sel = isHome
          ? '.cy-footer'
          : 'main .cy-h1, main .cy-lead, main .cy-card, main .cy-topic-card, main section, main article, .AppCard, .cy-footer';
        var nodes = root.querySelectorAll(sel);
        nodes.forEach(function (el) {
          if (observedSet.has(el)) return;
          if (el.closest('dialog') || el.closest('.cy-map-box') || el.closest('.cy-dark-map')) return;
          if (el.classList.contains('reveal') || el.classList.contains('section-reveal') ||
              el.classList.contains('section-reveal-left') || el.classList.contains('section-reveal-right') ||
              el.classList.contains('section-reveal-scale')) return;
          // 避免父子双重嵌套动画造成位移叠加
          if (el.parentElement && el.parentElement.closest('.cy-sr-reveal')) return;
          observedSet.add(el);
          el.classList.add('cy-sr-reveal');
          // 逐行蒙版裁切揭示（对大标题按 <br> 拆行包裹 overflow:hidden）
          if (!isHome && (el.tagName === 'H1' || el.classList.contains('bp-hero') || el.classList.contains('bp-row') || el.classList.contains('bp-cta'))) {
            var headings = el.tagName === 'H1' ? [el] : el.querySelectorAll('h1, h2');
            headings.forEach(function (h) {
              if (h.dataset.cySplitDone || h.querySelector('a, button, input')) return;
              h.dataset.cySplitDone = '1';
              var parts = h.innerHTML.split(/<br\s*\/?>/i).map(function (s) { return s.trim(); }).filter(Boolean);
              if (parts.length) {
                h.innerHTML = parts.map(function (line, idx) {
                  return '<span class="cy-line-mask"><span class="cy-line-inner" style="--cy-line-i:' + idx + '">' + line + '</span></span>';
                }).join('');
              }
            });
          }
          var r = el.getBoundingClientRect();
          if (r.top < window.innerHeight * 0.96 && r.bottom > 0) {
            el.classList.add('is-inview', 'is-settled');
          }
          io.observe(el);
          if (el.classList.contains('cy-card') || el.classList.contains('cy-topic-card') || el.classList.contains('AppCard')) {
            floatEls.push(el);
          }
        });
      }

      registerRevealTargets(document);
      var mainEl = document.querySelector('main');
      if (mainEl && 'MutationObserver' in window) {
        var mo = new MutationObserver(function () { registerRevealTargets(mainEl); });
        mo.observe(mainEl, { childList: true, subtree: true });
      }

      // 5.8 Lenis 级阻尼惯性滚动 + 顶部/底部橡皮筋弹性回弹（Elastic Spring Overscroll）
      if (!isTouch && !reducedMotion && !isGamePage) {
        var inertialTarget = window.scrollY;
        var inertialCurrent = window.scrollY;
        var inertialRaf = 0;
        var isWheelDriving = false;
        var overY = 0;
        var overVel = 0;
        var overReleasing = false;
        var overTimer = null;
        var bounceRoot = document.querySelector('main') || document.body;

        function canElScroll(el, dy) {
          while (el && el !== document.body && el !== document.documentElement) {
            if (el.tagName === 'DIALOG' || el.classList.contains('cy-dark-map') || el.classList.contains('cy-map-box') || el.classList.contains('leaflet-container') || el.classList.contains('fs-rail-list')) {
              return true;
            }
            var st = getComputedStyle(el);
            if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 2) {
              if ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 1)) {
                return true;
              }
            }
            el = el.parentElement;
          }
          return false;
        }

        function tickInertial() {
          var maxY = Math.max(0, Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight);
          inertialTarget = Math.max(0, Math.min(maxY, inertialTarget));
          var delta = inertialTarget - inertialCurrent;
          inertialCurrent += delta * 0.095;
          window.__cyScrollVel = Math.max(-3, Math.min(3, delta * 0.018));

          // 弹簧阻尼回弹（松开滚轮后带弹性回正）
          if (overReleasing && (Math.abs(overY) > 0.25 || Math.abs(overVel) > 0.25)) {
            overVel += -overY * 0.14;
            overVel *= 0.72;
            overY += overVel;
            bounceRoot.style.transform = 'translate3d(0,' + overY.toFixed(1) + 'px,0)';
          } else if (overReleasing && Math.abs(overY) <= 0.25) {
            overY = 0; overVel = 0; overReleasing = false;
            bounceRoot.style.transform = '';
          }

          var scrollingActive = Math.abs(delta) > 0.35;
          var bouncingActive = Math.abs(overY) > 0.25 || Math.abs(overVel) > 0.25;

          if (scrollingActive) {
            window.scrollTo({ top: inertialCurrent, left: 0, behavior: 'instant' });
          } else {
            window.scrollTo({ top: inertialTarget, left: 0, behavior: 'instant' });
            inertialCurrent = inertialTarget;
            window.__cyScrollVel = 0;
          }

          if (scrollingActive || bouncingActive) {
            inertialRaf = requestAnimationFrame(tickInertial);
          } else {
            isWheelDriving = false;
            inertialRaf = 0;
          }
        }

        window.addEventListener('wheel', function (e) {
          if (e.ctrlKey || e.metaKey) return;
          var maxY = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight;
          if (maxY <= 2) return;
          if (canElScroll(e.target, e.deltaY)) return;
          e.preventDefault();
          if (!isWheelDriving) {
            inertialCurrent = window.scrollY;
            inertialTarget = window.scrollY;
            isWheelDriving = true;
          }
          var step = e.deltaY * (e.deltaMode === 1 ? 36 : 1);
          var atTopPull = inertialTarget <= 1 && step < 0;
          var atBotPull = inertialTarget >= maxY - 1 && step > 0;
          if (atTopPull || atBotPull) {
            overReleasing = false;
            var resist = 0.26 / (1 + Math.abs(overY) * 0.016);
            overY = Math.max(-96, Math.min(96, overY - step * resist));
            bounceRoot.style.transform = 'translate3d(0,' + overY.toFixed(1) + 'px,0)';
            clearTimeout(overTimer);
            overTimer = setTimeout(function () {
              overReleasing = true;
              if (!inertialRaf) inertialRaf = requestAnimationFrame(tickInertial);
            }, 95);
          } else {
            if (Math.abs(overY) > 0.2) { overReleasing = true; }
            inertialTarget += step;
          }
          if (!inertialRaf) inertialRaf = requestAnimationFrame(tickInertial);
        }, { passive: false });

        window.addEventListener('scroll', function () {
          if (!isWheelDriving) {
            inertialCurrent = window.scrollY;
            inertialTarget = window.scrollY;
          }
        }, { passive: true });
      }

      // 5.9 多层变速视差引擎（惯性阻尼 + 层级差速 + 画幅窗口视差）
      if (!isHome && !isTouch) {
        var parallaxRaf = 0;
        var smoothScroll = window.scrollY;
        var targetScrollY = window.scrollY;

        function collectParallax() {
          return {
            layers: document.querySelectorAll('[data-parallax-speed]'),
            media: document.querySelectorAll('[data-parallax-media], .bp-stage-wrap, .bp-row-media, .cy-topic-card__cover')
          };
        }

        function tickParallax() {
          var diff = targetScrollY - smoothScroll;
          smoothScroll += diff * 0.12;
          var vh = window.innerHeight || 1;
          var sets = collectParallax();

          // 1) 不同层级按 data-parallax-speed 以不同速度漂移（前景快/中景稳/背景慢）
          for (var l = 0; l < sets.layers.length; l++) {
            var layer = sets.layers[l];
            var lr = layer.getBoundingClientRect();
            if (lr.bottom < -160 || lr.top > vh + 160) continue;
            var speed = parseFloat(layer.getAttribute('data-parallax-speed')) || 0;
            var lNorm = ((lr.top + lr.height * 0.5) / vh - 0.5) * 2; // -1..1
            var py = Math.max(-72, Math.min(72, lNorm * speed * 260));
            layer.style.transform = 'translate3d(0,' + py.toFixed(1) + 'px,0)';
          }

          // 2) 画幅内图片反向窗口视差（1.16x 裁切窗内慢速滑动，产生电影景深）
          for (var m = 0; m < sets.media.length; m++) {
            var box = sets.media[m];
            var img = box.querySelector('img');
            if (!img) continue;
            var mr = box.getBoundingClientRect();
            if (mr.bottom < -100 || mr.top > vh + 100) continue;
            var mNorm = ((mr.top + mr.height * 0.5) / vh - 0.5) * 2;
            var imgY = Math.max(-34, Math.min(34, mNorm * -28));
            img.style.setProperty('--cy-img-y', imgY.toFixed(1) + 'px');
          }

          // 3) 卡片轻微随动
          for (var i = 0; i < floatEls.length; i++) {
            var el = floatEls[i];
            if (!el.isConnected || !el.classList.contains('is-inview')) continue;
            var r = el.getBoundingClientRect();
            if (r.bottom < -40 || r.top > vh + 40) continue;
            var norm = ((r.top + r.height * 0.5) / vh - 0.5) * 2;
            var vy = Math.max(-9, Math.min(9, norm * 9));
            el.style.setProperty('--cy-vy', vy.toFixed(1) + 'px');
          }

          if (Math.abs(diff) > 0.35) {
            parallaxRaf = requestAnimationFrame(tickParallax);
          } else {
            parallaxRaf = 0;
          }
        }

        function kickParallax() {
          targetScrollY = window.scrollY;
          scrollDir = targetScrollY >= lastScrollY ? 1 : -1;
          lastScrollY = targetScrollY;
          if (!parallaxRaf) parallaxRaf = requestAnimationFrame(tickParallax);
        }

        window.addEventListener('scroll', kickParallax, { passive: true });
        window.addEventListener('resize', kickParallax, { passive: true });
        tickParallax();
      }
    }

    // 6. 左下角 Diegetic OS 节点状态与微音效开关
    var dock = document.createElement('div');
    dock.className = 'cy-os-dock';
    dock.setAttribute('aria-label', '城瘾系统状态栏');
    dock.innerHTML =
      '<span class="cy-os-dot" aria-hidden="true"></span>' +
      '<span>SHANGHAI NODE · ONLINE</span>' +
      '<span class="cy-os-sep" aria-hidden="true"></span>' +
      '<button type="button" class="cy-os-btn" id="cySfxToggle" aria-pressed="' + String(sfxOn) + '">SFX:' + (sfxOn ? 'ON' : 'OFF') + '</button>' +
      '<span class="cy-os-sep" aria-hidden="true"></span>' +
      '<button type="button" class="cy-os-btn" id="cyDockCmd">⌘K</button>';
    document.body.appendChild(dock);

    var sfxBtn = dock.querySelector('#cySfxToggle');
    function toggleSfx() {
      sfxOn = !sfxOn;
      try { localStorage.setItem('chein_sfx', sfxOn ? '1' : '0'); } catch (e) {}
      sfxBtn.setAttribute('aria-pressed', String(sfxOn));
      sfxBtn.textContent = 'SFX:' + (sfxOn ? 'ON' : 'OFF');
      if (sfxOn) {
        window.cyPlayTick('success');
        window.cyToast('已开启界面触感微音效');
      } else {
        window.cyToast('已关闭界面微音效');
      }
    }
    sfxBtn.addEventListener('click', toggleSfx);
    dock.querySelector('#cyDockCmd').addEventListener('click', openCmdK);
  }

  function mount() {
    // 带阻尼的滚动（和新页面同一套）；系统设了“减少动态效果”时不启用
    if (!window.__lenis && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) && !document.body.classList.contains('cy-console-mode')) {
      var ls = document.createElement('script');
      ls.src = '/vendor/lenis.min.js';
      ls.onload = function () {
        if (!window.Lenis) return;
        var l = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.4, anchors: true });
        window.__lenis = l;
        (function raf(t) { l.raf(t); requestAnimationFrame(raf); })(0);
      };
      document.head.appendChild(ls);
    }
    if (siteLang() === 'en' && !document.getElementById('cyI18n')) {
      var i18n = document.createElement('script');
      i18n.id = 'cyI18n'; i18n.src = '/site-i18n-en.js';
      document.head.appendChild(i18n);
    }
    var shell = document.body.getAttribute('data-cy-shell') || 'all';
    if (shell !== 'footer' && !document.querySelector('.cy-header')) {
      document.body.insertBefore(buildHeader(), document.body.firstChild);
    }
    var gated = enforceAuthGate();
    if (!gated) {
      mountWorkspaceShell();
      mountSubNav();
    }
    mountMicroCraft();
    var isIpDetail = currentPath() === '/ip.html' && new URLSearchParams(location.search).has('project');
    var isConsole = document.body.classList.contains('cy-console-mode');
    if (shell !== 'header' && !isIpDetail && !isConsole && !document.querySelector('.cy-footer')) {
      document.body.appendChild(buildFooter());
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
