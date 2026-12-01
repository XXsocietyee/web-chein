window.__siteContent = {
  galaxy: {
    title: 'Galactic Core',
    description: 'A real-time WebGL galaxy field with deep-space particles and gravitational motion.',
    brand: 'Galactic Core',
    brandStyle: {
      selector: '.brand, .hud__status, .hud__bottom',
      css: {
        'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
        'font-size': '13px',
        'font-weight': '500',
        'line-height': '1',
        'letter-spacing': '0.02em'
      }
    },
    status: 'Realtime WebGL',
    eyebrow: 'Deep-space gravitational field',
    eyebrowStyle: {
      selector: '.eyebrow',
      css: {
        'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
        'font-size': '11px',
        'font-weight': '600',
        'line-height': '1',
        'letter-spacing': '0.08em',
        'text-transform': 'uppercase'
      }
    },
    heroTitle: 'A galaxy wakes.',
    heroTitleStyle: {
      selector: '#hero-title',
      css: {
        'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
        'font-size': 'clamp(46px, 9vw, 112px)',
        'font-weight': '400',
        'line-height': '0.88',
        'letter-spacing': '0'
      }
    },
    heroCopy: 'A cinematic star system where dust lanes, stellar cores, pointer gravity, and camera drift share one slow orbital pulse.',
    heroCopyStyle: {
      selector: '.hero-panel__copy',
      css: {
        'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
        'font-size': 'clamp(14px, 1.35vw, 17px)',
        'font-weight': '400',
        'line-height': '1.55',
        'letter-spacing': '0'
      }
    },
    triggers: [
      { label: 'Drag gravity', nextScene: 'vex' },
      { label: 'Ignite the core', nextScene: 'asme' },
      { label: 'Compress spacetime', nextScene: 'bloom' }
    ]
  },
  capabilities: {
    pageTitle: '城瘾 · 把城市变成一场真人解谜游戏',

    header: {
      homeTitle: '城瘾首页',
      mobileMenuLabel: 'Open menu',
      nav: ['探索', 'IP', '构建', '联系我们'],
      navStyle: {
        selector: '.Header-nav button',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '20px',
          'font-weight': '500',
          'line-height': '1',
          'letter-spacing': '0.1em',
          'text-transform': 'uppercase'
        }
      },
      sideButtons: ['分享城瘾', '小红书', '微信社群']
    },

    hero: {
      name: '上海像一部旧电影',
      nameStyle: {
        selector: '.Hero-app-name h2 span',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", sans-serif',
          'font-size': '40px',
          'font-weight': '600',
          'line-height': '1.15',
          'letter-spacing': '0',
          'text-transform': 'none'
        },
        media: {
          '(min-width: 768px)': {
            'font-size': '72px'
          }
        }
      },
      category: '城市主题 · ¥29.9 起',
      categoryStyle: {
        selector: '.Hero-hot-badge .font-sans',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '16px',
          'font-weight': '400',
          'line-height': '1.3',
          'letter-spacing': '0.05em',
          'text-transform': 'uppercase'
        }
      },
      hotBadge: 'HOT',
      hotBadgeStyle: {
        selector: '.Hero-hot-badge .font-manuka',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '32px',
          'font-weight': '400',
          'line-height': '0.785',
          'letter-spacing': '0.02em',
          'text-transform': 'uppercase'
        }
      },
      description: '围绕真实地点组织主题、章节、任务与打卡，让一次出门拥有明确目标和可记录的过程。',
      descriptionStyle: {
        selector: '.Hero-description p span',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '12px',
          'font-weight': '400',
          'line-height': '1.3',
          'letter-spacing': '0.24px',
          'text-transform': 'uppercase'
        }
      },
      button: '探索主题',
      buttonStyle: {
        selector: '.UIBtn',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '12px',
          'font-weight': '500',
          'line-height': '1',
          'letter-spacing': '0.1em',
          'text-transform': 'uppercase'
        }
      },
      seeAll: '浏览城市剧情',
      seeAllStyle: {
        selector: '.UILink',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '12px',
          'font-weight': '500',
          'line-height': '1.12',
          'letter-spacing': '0.1em',
          'text-transform': 'uppercase'
        }
      }
    },

    themes: [
          {
                "name": "上海像一部旧电影",
                "category": "上海 · 城市主题 · ¥29.9",
                "description": "老屠宰场、邮政大楼、仓库和纺织厂房组成四个镜头。不是历史考试，只需要认真看一眼城市留下的结构。",
                "image": "/assets/live-covers/tpl-990051.webp",
                "thumb": "/assets/live-covers/tpl-990051.webp",
                "link": "/topic.html?id=990051",
                "color": "#d6d4cb"
          },
          {
                "name": "预制人生",
                "category": "上海 · 剧情主题 · ¥29.9",
                "description": "把通勤、城市模型、百货和步行街重新看一遍。不是批评标准化生活，而是主动选择一次今天的版本。",
                "image": "/assets/live-covers/tpl-990049.webp",
                "thumb": "/assets/live-covers/tpl-990049.webp",
                "link": "/topic.html?id=990049",
                "color": "#a5b9ce"
          },
          {
                "name": "高温末日逃生",
                "category": "上海 · 科幻主题 · ¥29.9",
                "description": "用一点末日幽默，把科技、文明、知识和城市全景装进四座室内方舟。四处任选三处，随时出发。",
                "image": "/assets/live-covers/tpl-990050.webp",
                "thumb": "/assets/live-covers/tpl-990050.webp",
                "link": "/topic.html?id=990050",
                "color": "#a4c4b5"
          },
          {
                "name": "多伦夜稿",
                "category": "上海 · 1931 悬疑解谜 · ¥29.9",
                "description": "1931年初春，窦乐安路上一家小书店。天亮以前，沿着今天的多伦路找回散落的九页文艺周刊手稿。",
                "image": "/assets/live-covers/topic-9914101.jpg",
                "thumb": "/assets/live-covers/topic-9914101.jpg",
                "link": "/topic.html?id=9914101",
                "color": "#c5b5d2"
          },
          {
                "name": "吴山藏画",
                "category": "杭州 · 古道实景解谜 · ¥29.9",
                "description": "从中山中路城楼门洞出发，穿过河坊街与大井巷上吴山，每读懂一处，纸鸦便松开一道折痕。",
                "image": "/assets/live-covers/topic-9914001.jpg",
                "thumb": "/assets/live-covers/topic-9914001.jpg",
                "link": "/topic.html?id=9914001",
                "color": "#b9b7a9"
          },
          {
                "name": "秦淮归名",
                "category": "南京 · 亡魂悬疑漫游 · ¥29.9",
                "description": "你在南京中华门的城门洞下醒来，手里攥着一页空白值夜簿。穿过老门东与夫子庙，找回遗失的名字。",
                "image": "/assets/live-covers/topic-9913901.jpg",
                "thumb": "/assets/live-covers/topic-9913901.jpg",
                "link": "/topic.html?id=9913901",
                "color": "#dbc58c"
          }
    ],

    appsData: [
      {
        name: '城市主题探索',
        category: '主题与章节',
        description: '选择主题和章节，在真实城市中沿路线推进任务与内容。',
        image: '/assets/case-detective/shanghai-native-quarter.jpg',
        thumb: '/assets/case-detective/detective-diary-page.jpg',
        link: '/capabilities.html',
        color: '#ff5a36'
      },
      {
        name: '实时漫游',
        category: '路线与位置',
        description: '在地图与相机视角中查看附近地点、路线进度和当前任务。',
        image: '/assets/case-citywalk/nanjing-road-pedestrians.jpg',
        thumb: '/assets/case-citywalk/nanjing-pedestrian-evening.jpg',
        link: '/capabilities.html',
        color: '#EB8280'
      },
      {
        name: '地点打卡',
        category: '到点确认',
        description: '到达真实地点后完成打卡、互动或内容解锁，进度由服务端结果确认。',
        image: '/assets/chengyin-illustrations/b06.webp',
        thumb: '/assets/chengyin-illustrations/route-core.svg',
        link: '/capabilities.html',
        color: '#EBBF9A'
      },
      {
        name: '俱乐部活动',
        category: '同好与组织',
        description: '加入或创建俱乐部，围绕同一主题组织成员、活动和城市路线。',
        image: '/assets/case-citywalk/bund-walk.jpg',
        thumb: '/assets/case-citywalk/peoples-square-night.jpg',
        link: '/clubs.html',
        color: '#89D0FF'
      },
      {
        name: '商家合作节点',
        category: '场景与合作',
        description: '商家可以成为路线中的地点、互动或权益节点，与城市主题共同运营。',
        image: '/assets/case-citywalk/nanjing-side-street.jpg',
        thumb: '/assets/case-citywalk/fuzhou-henan-road.jpg',
        link: '/build.html#merchant',
        color: '#0054FA'
      },
      {
        name: '成长与徽章',
        category: '记录与激励',
        description: '记录探索进度、地点与徽章，让每次参与沉淀为可回看的城市足迹。',
        image: '/assets/chengyin-illustrations/b11.webp',
        thumb: '/assets/chengyin-illustrations/b12.webp',
        link: '/capabilities.html',
        color: '#00A7FA'
      }
    ],

    spotlight: {
      title: '让你和城市成为乐园的一部分',
      titleStyle: {
        selector: '.Spotlight-text h2',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '30px',
          'font-weight': '400',
          'line-height': '0.785',
          'letter-spacing': '0',
          'text-transform': 'uppercase'
        },
        media: {
          '(min-width: 768px)': {
            'font-size': '80px'
          }
        }
      },
      paragraphs: [
        '给玩家：选择城市主题，沿真实地点推进章节、任务和打卡；可以独自探索，也可以通过俱乐部和组队能力与同伴共同参与。',
        '给俱乐部与商家：围绕活动、地点和真实空间建立合作，让组织者、成员与城市节点进入同一条体验链路。',
        '官网只展示当前产品范围。具体功能、开放城市、活动状态和权益，以城瘾微信小程序相应页面为准。'
      ],
      paragraphStyle: {
        selector: '.Spotlight-text .desc',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '14px',
          'font-weight': '400',
          'line-height': '1.3',
          'letter-spacing': '0.24px'
        },
        media: {
          '(min-width: 768px)': {
            'font-size': '16px',
            'line-height': '1.3'
          }
        }
      },
      launch: '立即查看',
      about: '了解玩法',
      featured: {
        name: '真实城市 · 可参与的主题',
        nameStyle: {
          selector: '.Spotlight-featured-card .card-text h3',
          css: {
            'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
            'font-size': '32px',
            'font-weight': '400',
            'line-height': '1',
            'letter-spacing': '0',
            'text-transform': 'uppercase'
          },
          media: {
            '(min-width: 768px)': {
              'font-size': '48px'
            }
          }
        },
        description: '把主题、路线、地点、俱乐部和商家合作组织在同一套城市探索体验中。',
        descriptionStyle: {
          selector: '.Spotlight-featured-card .card-text p',
          css: {
            'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
            'font-size': '12px',
            'font-weight': '400',
            'line-height': '14px',
            'letter-spacing': '0.05em',
            'text-transform': 'uppercase'
          }
        }
      }
    },

    appsSection: {
      title: '产品能力',
      titleStyle: {
        selector: '.SectionGridCarousel .section-title h2',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '56px',
          'font-weight': '400',
          'line-height': '0.785',
          'letter-spacing': '0',
          'text-transform': 'uppercase'
        },
        media: {
          '(min-width: 768px)': {
            'font-size': '120px'
          }
        }
      },
      seeAll: '查看全部能力',
      browseAll: '浏览产品能力',
      cardCategoryStyle: {
        selector: '.SimpleSlider .pill',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '10px',
          'font-weight': '500',
          'line-height': '1',
          'letter-spacing': '0',
          'text-transform': 'uppercase'
        }
      },
      cardNameStyle: {
        selector: '.SimpleSlider .AppCard-name',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '24px',
          'font-weight': '400',
          'line-height': '1',
          'letter-spacing': '0',
          'text-transform': 'uppercase'
        },
        media: {
          '(min-width: 1024px)': {
            'font-size': '24px',
            'line-height': '29px'
          }
        }
      },
      cardDescriptionStyle: {
        selector: '.SimpleSlider .AppCard-desc',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '10px',
          'font-weight': '400',
          'line-height': '14px',
          'letter-spacing': '0',
          'text-transform': 'uppercase'
        }
      },
      cards: [
        { name: '城市主题探索', category: '主题与章节', description: '沿真实地点推进主题、章节与任务。', image: '/assets/chengyin-illustrations/ip-city-world.svg', background: '#a4c8d8', link: '/capabilities.html' },
        { name: '实时漫游', category: '路线与位置', description: '查看附近地点、路线进度和当前任务。', image: '/assets/chengyin-illustrations/happy-bike.webp', background: '#deb38b', link: '/capabilities.html' },
        { name: '地点打卡', category: '到点确认', description: '到达地点后完成打卡与内容解锁。', image: '/assets/chengyin-illustrations/route-core.svg', background: '#96c2ad', link: '/capabilities.html' },
        { name: '彩蛋收集', category: '探索反馈', description: '在路线中发现并收集隐藏内容。', image: '/assets/chengyin-illustrations/b05.webp', background: '#d8d2c4', link: '/capabilities.html' },
        { name: '线索与提示', category: '任务辅助', description: '围绕当前进度获得线索与提示。', image: '/assets/chengyin-illustrations/b09.webp', background: '#dec779', link: '/capabilities.html' },
        { name: '俱乐部', category: '同好组织', description: '加入或创建俱乐部并组织主题活动。', image: '/assets/chengyin-illustrations/ip-club-world.svg', background: '#9fb9da', link: '/clubs.html' },
        { name: '组队协作', category: '多人参与', description: '邀请伙伴共同参与城市探索。', image: '/assets/chengyin-illustrations/b11.webp', background: '#dba5a1', link: '/clubs.html' },
        { name: '商家合作', category: '城市节点', description: '让真实商家成为主题与路线的一部分，支持在线申请入驻。', image: '/assets/chengyin-illustrations/b03.webp', background: '#92bfbe', link: '/merchant.html' },
        { name: '社区内容', category: '发现与分享', description: '围绕城市、主题与活动发布内容。', image: '/assets/chengyin-illustrations/b10.webp', background: '#b3bce0', link: '/capabilities.html' },
        { name: '成长等级', category: '探索记录', description: '持续记录参与和成长进度。', image: '/assets/chengyin-illustrations/b12.webp', background: '#b9cb94', link: '/capabilities.html' },
        { name: '徽章', category: '成就激励', description: '完成探索后获得对应的成就记录。', image: '/assets/chengyin-illustrations/happy-star.webp', background: '#d7ba8b', link: '/capabilities.html' },
        { name: '优惠与奖励', category: '参与权益', description: '查看并使用活动或商家提供的权益。', image: '/assets/chengyin-illustrations/b07.webp', background: '#c9c4b8', link: '/build.html#merchant' }
      ]
    },

    discover: {
      labels: [
        '主题活动',
        '城市任务',
        '侦探路线',
        '门店节点',
        '组队挑战',
        '内容章节',
        '活动报名',
        '商家联动',
        '俱乐部局',
        '路线图鉴',
        '隐藏权益',
        '城市复访'
      ],
      labelStyle: {
        selector: '.Discover-label',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", sans-serif',
          'font-size': '48px',
          'font-weight': '700',
          'line-height': '1.15',
          'letter-spacing': '0',
          'text-transform': 'none'
        },
        media: {
          '(min-width: 768px)': {
            'font-size': '88px'
          },
          '(min-width: 1024px)': {
            'font-size': 'clamp(72px, 8vw, 120px)'
          }
        }
      }
    },

    footer: {
      brand: '城瘾',
      brandStyle: {
        selector: '.Footer-big-word',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': 'clamp(120px, 26vw, 420px)',
          'font-weight': '400',
          'line-height': '0.78',
          'letter-spacing': '0',
          'text-transform': 'uppercase'
        }
      },
      copyright: '© 2026 城瘾',
      legal: ['服务条款', '隐私政策'],
      legalStyle: {
        selector: '.Footer-bottom-inner',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '12px',
          'font-weight': '400',
          'line-height': '14px',
          'letter-spacing': '0.05em',
          'text-transform': 'uppercase'
        }
      },
      columnTitleStyle: {
        selector: '.Footer-col h4',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '26px',
          'font-weight': '400',
          'line-height': '1',
          'letter-spacing': '0',
          'text-transform': 'uppercase'
        }
      },
      columnLinkStyle: {
        selector: '.Footer-col li a',
        css: {
          'font-family': '"HarmonyOS Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          'font-size': '12px',
          'font-weight': '400',
          'line-height': '14px',
          'letter-spacing': '0.05em',
          'text-transform': 'uppercase'
        }
      },
      columns: [
        {
          title: '玩家入口',
          links: ['主题活动', '城市路线', '活动报名', '路线图鉴']
        },
        {
          title: '合作入口',
          links: ['商家联动', '俱乐部局', '品牌联名', '主理人试跑']
        },
        {
          title: '内容资产',
          links: ['侦探路线', '城市章节', '小红书封面', '隐藏权益']
        }
      ]
    }
  }
};

(function() {
  function getValue(path) {
    return path.split('.').reduce(function(acc, key) {
      return acc && acc[key] !== undefined ? acc[key] : undefined;
    }, window.__siteContent);
  }

  function setHTML(selector, value, root) {
    const el = (root || document).querySelector(selector);
    if (el && value != null) el.innerHTML = String(value);
  }

  function setText(selector, value, root) {
    const el = (root || document).querySelector(selector);
    if (el && value != null) el.textContent = String(value);
  }

  function setLabelPair(selector, value) {
    document.querySelectorAll(selector).forEach(function(el) {
      el.textContent = String(value);
    });
  }

  function cssBlock(selector, css) {
    if (!selector || !css) return '';
    const declarations = Object.keys(css).map(function(prop) {
      return '  ' + prop + ': ' + css[prop] + ';';
    }).join('\n');
    return selector + ' {\n' + declarations + '\n}';
  }

  function injectStyleRules(id, rules) {
    const filtered = (rules || []).filter(Boolean);
    if (!filtered.length) return;

    const existing = document.getElementById(id);
    if (existing) existing.remove();

    const blocks = [];
    filtered.forEach(function(rule) {
      const base = cssBlock(rule.selector, rule.css);
      if (base) blocks.push(base);

      if (rule.media) {
        Object.keys(rule.media).forEach(function(query) {
          const mediaBlock = cssBlock(rule.selector, rule.media[query]);
          if (mediaBlock) {
            blocks.push('@media ' + query + ' {\n' + mediaBlock + '\n}');
          }
        });
      }
    });

    if (!blocks.length) return;

    const style = document.createElement('style');
    style.id = id;
    style.textContent = blocks.join('\n\n');
    document.head.appendChild(style);
  }

  function galaxyStyleRules(content) {
    return [
      content.brandStyle,
      content.eyebrowStyle,
      content.heroTitleStyle,
      content.heroCopyStyle
    ];
  }

  function capabilitiesStyleRules(content) {
    return [
      content.header.navStyle,
      content.hero.nameStyle,
      content.hero.categoryStyle,
      content.hero.hotBadgeStyle,
      content.hero.descriptionStyle,
      content.hero.buttonStyle,
      content.hero.seeAllStyle,
      content.spotlight.titleStyle,
      content.spotlight.paragraphStyle,
      content.spotlight.featured.nameStyle,
      content.spotlight.featured.descriptionStyle,
      content.appsSection.titleStyle,
      content.appsSection.cardCategoryStyle,
      content.appsSection.cardNameStyle,
      content.appsSection.cardDescriptionStyle,
      content.discover.labelStyle,
      content.footer.brandStyle,
      content.footer.legalStyle,
      content.footer.columnTitleStyle,
      content.footer.columnLinkStyle
    ];
  }

  function hydrateDataKeys() {
    document.querySelectorAll('[data-content-key]').forEach(function(el) {
      const value = getValue(el.getAttribute('data-content-key'));
      if (value == null || typeof value === 'object') return;

      const tag = el.tagName;
      if (tag === 'META') {
        el.setAttribute('content', String(value));
        return;
      }

      if (tag === 'TITLE' || tag === 'BUTTON' || tag === 'SPAN' || tag === 'P' || tag === 'H1' || tag === 'H2' || tag === 'A' || tag === 'DIV') {
        el.innerHTML = String(value);
      }
    });
  }

  function hydrateApechainHome() {
    const content = window.__siteContent && window.__siteContent.capabilities;
    if (!content || !document.querySelector('.Hero-content-grid')) return;

    injectStyleRules('site-content-capabilities-styles', capabilitiesStyleRules(content));

    if (content.pageTitle) document.title = content.pageTitle;

    const hamburger = document.querySelector('.hamburger-btn');
    if (hamburger && content.header.mobileMenuLabel) {
      hamburger.setAttribute('aria-label', content.header.mobileMenuLabel);
    }
    document.querySelectorAll('.mobile-logo, .Header-logo').forEach(function(link) {
      if (content.header.homeTitle) link.setAttribute('title', content.header.homeTitle);
    });
    document.querySelectorAll('.Header-nav button').forEach(function(button, index) {
      if (content.header.nav[index] != null) button.textContent = content.header.nav[index];
    });
    document.querySelectorAll('.Hero-side-buttons .UIBtnIcon').forEach(function(button, index) {
      if (content.header.sideButtons[index] != null) button.setAttribute('aria-label', content.header.sideButtons[index]);
    });
    setText('.Hero-hot-badge .font-manuka', content.hero.hotBadge);
    setLabelPair('.Hero-description .UIBtn .label-inner', content.hero.button);
    setLabelPair('.Hero-right-col .UILink .UILink-inner span', content.hero.seeAll);
    document.querySelectorAll('.Hero-thumb img').forEach(function(img, index) {
      const app = content.themes[index];
      if (!app) return;
      img.setAttribute('src', app.thumb || app.image);
      img.setAttribute('alt', app.name);
      img.closest('button')?.setAttribute('aria-label', '查看主题：' + app.name);
      img.style.backgroundColor = app.color;
      img.style.objectFit = app.contain ? 'contain' : 'cover';
    });

    setHTML('.Spotlight-text h2', content.spotlight.title);
    document.querySelectorAll('.Spotlight-text .desc p').forEach(function(el, index) {
      if (content.spotlight.paragraphs[index] != null) {
        el.innerHTML = content.spotlight.paragraphs[index];
      }
    });
    setLabelPair('.Spotlight-cta .UIBtn.primary .label-inner', content.spotlight.launch);
    setLabelPair('.Spotlight-cta .UIBtn.secondary .label-inner', content.spotlight.about);
    setText('.Spotlight-featured-card .card-text h3', content.spotlight.featured.name);
    setText('.Spotlight-featured-card .card-text p', content.spotlight.featured.description);
    document.querySelectorAll('.Spotlight-bg-card img').forEach(function(img, index) {
      const app = content.appsData[index % content.appsData.length];
      if (!app) return;
      img.setAttribute('src', app.image);
      img.setAttribute('alt', '');
    });
    const spotlightImage = document.querySelector('.Spotlight-featured-card img');
    if (spotlightImage && content.appsData[0]) {
      spotlightImage.setAttribute('src', content.appsData[0].image);
      spotlightImage.setAttribute('alt', content.appsData[0].name);
    }

    setText('.SectionGridCarousel .section-title h2', content.appsSection.title);
    setLabelPair('.SectionGridCarousel .section-see-all .UILink-inner span', content.appsSection.seeAll);
    setLabelPair('.SectionDiscoverApps .UIBtn.secondary .label-inner', content.appsSection.browseAll);

    document.querySelectorAll('.SimpleSlider .AppCard').forEach(function(card, index) {
      const app = content.appsSection.cards[index];
      if (!app) {
        card.hidden = true;
        return;
      }
      card.style.setProperty('--card-background', app.background);
      setText('.pill', app.category, card);
      setText('.AppCard-name', app.name, card);
      setText('.AppCard-desc', app.description, card);
      const img = card.querySelector('img');
      if (img) {
        if (app.image) img.setAttribute('src', app.image);
        img.setAttribute('alt', app.name);
      }
      if (app.link) card.setAttribute('href', app.link);
    });
    document.querySelectorAll('.SimpleSlider-group').forEach(function(group) {
      const visibleCards = Array.from(group.querySelectorAll('.AppCard')).some(function(card) { return !card.hidden; });
      group.hidden = !visibleCards;
    });

    document.querySelectorAll('.Discover-label').forEach(function(label, index) {
      const value = content.discover.labels[index];
      if (value == null) return;
      label.querySelectorAll('.label__inner').forEach(function(el) {
        el.textContent = value;
      });
      const image = label.querySelector('img');
      const app = content.appsSection.cards[index % content.appsSection.cards.length];
      if (image && app) {
        image.setAttribute('src', app.image);
        image.setAttribute('alt', '');
      }
    });

    document.querySelectorAll('.Footer-col').forEach(function(column, columnIndex) {
      const data = content.footer.columns[columnIndex];
      if (!data) return;
      setText('h4', data.title, column);
      column.querySelectorAll('li a').forEach(function(link, linkIndex) {
        if (data.links[linkIndex] != null) link.textContent = data.links[linkIndex];
      });
    });
    setText('.Footer-big-word', content.footer.brand);
    setText('.Footer-bottom-inner > span', content.footer.copyright);
    document.querySelectorAll('.Footer-bottom nav a').forEach(function(link, index) {
      if (content.footer.legal[index] != null) link.textContent = content.footer.legal[index];
    });
  }

  function hydrateGalaxyHome() {
    const content = window.__siteContent && window.__siteContent.galaxy;
    if (!content || !document.querySelector('.hud')) return;

    injectStyleRules('site-content-galaxy-styles', galaxyStyleRules(content));
  }

  function hydrate() {
    hydrateDataKeys();
    hydrateGalaxyHome();
    hydrateApechainHome();
    document.documentElement.classList.add('cy-content-ready');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hydrate, { once: true });
  } else {
    hydrate();
  }
})();
