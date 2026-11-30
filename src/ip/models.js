// IP 页的五张卡片：四种玩法 + IP 入城。city 是背景用哪座城市的真实地图；follow 表示镜头跟着真实路线走。
//中文和英文并排写，原来 IP 页上的文字都收在这里。
// block 类型：steps（编号步骤）/ table（三列）/ prose（段落）/ case（案例）

export const MODELS = [
  {
    id: 'orient', no: '01', tone: '#ff5a36', mode: 0, city: 'shanghai', follow: true, from: 'street', to: 'bund', side: 1, tilt: 0,
    img: '/assets/ip-cards/city-story-bund-postcard.webp',
    credit: ['外滩明信片，约 1930 年代', 'Postcard of the Bund, c. 1930s'],
    zh: {
      name: '城市定向',
      one: '跟着一个故事，一站一站走完一条真实的路线。',
      lead: '每个主题都是一部写在真实地点上的剧本。人到了地方，下一段才解锁；扫码、拍照、答题、对暗号，找到的线索决定结局。',
      facts: [['32', '个主题，八座城市'], ['90', '分钟左右，1–4 人'], ['¥29.9', '单个主题，或 30 天通行证 ¥39']],
      blocks: [
        { type: 'steps', h: '从组队到结案，一夜怎么玩', items: [
          ['单人或组队', '一个人也能加入，也可以邀请朋友拼一支 1–6 人的小队。'],
          ['领取身份', '进入故事后各自拿到角色与任务，有人读线索，有人盯时间。'],
          ['跟着城市走', 'App 用定位和时间逐站解锁剧情，从静安别墅一路推进到外滩。'],
          ['现场取证', '扫码、拍照、答题、对暗号，把门牌、倒影、传呼代码变成线索。'],
          ['队友协作', '进度实时共享，不同人看到不同信息，需要拼在一起才完整。'],
          ['结算', '线索完整度与排时间的顺序，决定你们的结局、排名和成就。'],
        ] },
        { type: 'case', h: '案例 · 那一夜，我们一起当警察', sub: '一条 6.2 公里的上海夜行，把整座城市变成案发现场',
          p: ['你和朋友组成一支临时小队，沿南京西路一路走到外滩。线索藏在门牌、橱窗、路牌和传呼机代码里。', '走到哪、看见什么、怎么把时间重新排好，决定你们解开的是哪一个版本的结局。'],
          meta: [['类型', '城市主题 · 实景叙事'], ['人数', '1–6 人'], ['时长', '约 3 小时'], ['路线', '上海 · 静安 → 外滩 6.2 KM']] },
        { type: 'table', h: 'App 怎么撑起这场城市游戏', rows: [
          ['找队友', '邀请 · 匹配 · 队伍房间', '从建队到全员准备，在一个房间里集合。'],
          ['到现场', 'LBS · 地图 · 路线导航', '任务点和距离实时变化，带你走到下一站。'],
          ['收线索', '扫码 · 拍照 · 答题 · 口令', '多种验证方式，只有到了现场才能触发。'],
          ['推剧情', '任务状态 · 分支条件 · AI 角色', '你的每个选择都在改变下一步走向。'],
          ['协作', '队员状态 · 共享物品 · 分工任务', '不同玩家看到不同信息，缺一不可。'],
          ['完成', '结算 · 排行榜 · 成就 · 奖励', '给出结果，也给出继续游玩的入口。'],
        ] },
        { type: 'prose', h: '写故事的人', p: [
          '你可以在城瘾中创建或选择你喜欢的剧情。在路线的探索过程中，每一条街道、每一条路线，都是一次新的故事体验。',
          '我们汇集了大量剧本杀、MMORPG 的创作者，尽可能创作出有趣的、完整的、可以交互的剧情，希望在相同的现实道路中有不同的故事体验：魔幻现实主义的，超现实主义的，侦探，恐怖。',
          '一条街道，留下了多少故事，留下曾经的历史。鲁迅在这里书写，胡适在这里对话。在《暗长安》中，你可以和唐玄宗聊天，走过他走过的路，与杨贵妃聊天，也可以与唐僧聊聊，在去西天之前，还要准备什么。',
          '在《浮生若梦》这个主题中，我们尝试了一种新的玩法，将龙与地下城的随机属性加入到整个主题中。路线中有随机的各种故事情节和线上 NPC 等待你解锁，多种开放性结局让你在同一条道路上可以有更加完整的体验，或许只有三周目之后，才完整地解锁故事的结局。',
          '我们也有简单、并不复杂剧情的城市路线：《百年老店》主题串联城市多家老字号，探访老奶奶的非遗文化；《五十六分之一》串联城市多种民族文化店铺；《人间技艺课》可以带你免费体验多个技能。你可以和你的亲朋好友一起，在城市中发掘有趣的主题，让你上瘾！让城市上瘾！',
        ] },
      ],
      links: [['看全部主题', '/topics.html?type=themes', 1], ['读一段剧本：《预制人生》', '/preset-life.html']],
      readout: p => `路线已到 ${Math.min(5, 1 + Math.floor(p * 4.2))} / 5 站`,
    },
    en: {
      name: 'City Orienteering',
      one: 'Follow one story down a real route, stop by stop.',
      lead: 'Every theme is a script written onto real places. The next chapter unlocks only when you arrive; scan, photograph, answer, give the password. The clues you find decide the ending.',
      facts: [['32', 'themes across eight cities'], ['90', 'minutes or so, 1–4 players'], ['¥29.9', 'per theme, or ¥39 for a 30-day pass']],
      blocks: [
        { type: 'steps', h: 'One night, from team-up to case closed', items: [
          ['Solo or team', 'Join alone, or invite friends and form a squad of 1–6.'],
          ['Take a role', 'Each player gets a character and a task: someone reads clues, someone watches the clock.'],
          ['Follow the city', 'The app unlocks the story stop by stop using location and time, from Jing’an Villa to the Bund.'],
          ['Collect evidence', 'Scan, photograph, answer, give passwords. Door plates, reflections and pager codes become clues.'],
          ['Work together', 'Progress is shared live. Each player sees different information, and it only makes sense combined.'],
          ['Results', 'How complete your clues are, and the order you put events in, decide your ending, rank and achievements.'],
        ] },
        { type: 'case', h: 'Case · The Night We All Played Police', sub: 'A 6.2 km night walk that turns Shanghai into a crime scene',
          p: ['You and your friends form a temporary squad and walk West Nanjing Road all the way to the Bund. Clues hide in door plates, shop windows, street signs and pager codes.', 'Where you go, what you notice and how you put the timeline back together decide which version of the ending you solve.'],
          meta: [['Type', 'City theme · on-site story'], ['Players', '1–6'], ['Length', 'About 3 hours'], ['Route', 'Shanghai · Jing’an → the Bund, 6.2 km']] },
        { type: 'table', h: 'How the app holds the game together', rows: [
          ['Find teammates', 'Invites · matching · team room', 'From forming a team to everyone ready, in one room.'],
          ['Get there', 'Location · map · route guidance', 'Task points and distances update live and lead you to the next stop.'],
          ['Collect clues', 'Scan · photo · quiz · password', 'Several ways to verify, all of which only work on site.'],
          ['Move the plot', 'Task state · branches · AI characters', 'Each choice changes what happens next.'],
          ['Cooperate', 'Team status · shared items · split tasks', 'Players see different information; nobody is spare.'],
          ['Finish', 'Results · leaderboard · achievements · rewards', 'An outcome, and a way into the next game.'],
        ] },
        { type: 'prose', h: 'The people who write the stories', p: [
          'In Chein you can create a story or choose one you like. Along the way every street and every route is a new story.',
          'We have gathered many writers from murder-mystery games and MMORPGs to make stories that are fun, complete and interactive, so the same real road can carry different experiences: magical realism, surrealism, detective, horror.',
          'How many stories has one street kept, and how much history? Lu Xun wrote here; Hu Shih talked here. In “Dark Chang’an” you can chat with Emperor Xuanzong and walk the road he walked, talk with Yang Guifei, or ask the monk Tang Sanzang what he still needs to pack before the journey west.',
          'In “A Floating Life” we tried something new: the random attributes of Dungeons & Dragons run through the whole theme. Random plot events and online characters wait along the route, and several open endings give the same road a fuller life. You may need a third playthrough to unlock the whole ending.',
          'We also have simple routes with lighter plots: “Century-Old Shops” links the city’s time-honoured brands and visits a grandmother keeping a heritage craft alive; “One of Fifty-Six” links shops from many ethnic cultures; “Lessons in Everyday Craft” lets you try several skills for free. Bring friends and family and find the themes worth getting hooked on.',
        ] },
      ],
      links: [['See all themes', '/topics.html?type=themes', 1], ['Read a script: “Preset Life”', '/preset-life.html']],
      readout: p => `Route at stop ${Math.min(5, 1 + Math.floor(p * 4.2))} of 5`,
    },
  },
  {
    id: 'free', no: '02', tone: '#ffc857', mode: 1, city: 'shanghai', follow: false, from: 'lanes', to: 'blocks', side: -1, tilt: 0.35,
    img: '/assets/ip-cards/play-together-nanking-road.webp',
    credit: ['南京路，约 1930 年代', 'Nanking Road, c. 1930s'],
    zh: {
      name: '自由探索',
      one: '没有路线，只有一包门店卡，想先去哪家都行。',
      lead: '买一张探索通行证，得到一组真实门店的卡片。到店扫码、拍照，店员核销，这家店就点亮了。先去哪家，由你决定。',
      facts: [['0', '条固定路线，顺序自由'], ['3', '步到店：扫码、拍照、核销'], ['每一次', '点亮都经过店员核销']],
      blocks: [
        { type: 'steps', h: '到店三步', items: [
          ['扫码', '到了店里，扫一下门店的码。'],
          ['拍照', '拍一张现场的照片，留下你来过的证据。'],
          ['店员核销', '店员确认后，这家店在你的地图上点亮。'],
        ] },
        { type: 'prose', h: '定向，还是自由', p: [
          '你现在可以选择城市定向主题：在规定的时间有俱乐部和你一起玩；也可以选择自由探索主题：自己在规定时间内，任意自己探索，或和朋友组队！',
          '没有固定顺序，想先去哪家都行。',
        ] },
        { type: 'prose', h: '对门店意味着什么', p: [
          '商家看到的不是曝光量，而是核销过的真实客流：谁来了，什么时候来的，店员亲手确认过。',
        ] },
      ],
      links: [['看上海的主题', '/topics.html?type=themes&city=%E4%B8%8A%E6%B5%B7', 1], ['30 天通行证 ¥39', '/pass.html'], ['门店怎么接入', '/build.html#merchant']],
      readout: p => `已点亮 ${Math.round(p * 23)} 家店`,
    },
    en: {
      name: 'Free Roam',
      one: 'No route. Just a pack of shop cards, in any order you like.',
      lead: 'An explorer pass gives you a set of cards for real shops. Scan and photograph at the shop, staff confirm, and the shop is lit. The order is yours.',
      facts: [['0', 'fixed routes; any order'], ['3', 'steps on site: scan, photo, confirm'], ['Every', 'lit card is confirmed by staff']],
      blocks: [
        { type: 'steps', h: 'Three steps at the shop', items: [
          ['Scan', 'At the shop, scan its code.'],
          ['Photograph', 'Take one photo on site as proof you were there.'],
          ['Staff confirm', 'Once staff confirm, the shop lights up on your map.'],
        ] },
        { type: 'prose', h: 'Orienteering or free roam', p: [
          'You can choose a City Orienteering theme, where a club plays with you at a set time. Or choose Free Roam: explore however you like within the time limit, alone or with friends.',
          'There is no fixed order. Go to whichever shop you like first.',
        ] },
        { type: 'prose', h: 'What it means for a shop', p: [
          'A merchant sees verified footfall, not impressions: who came, when, and confirmed by their own staff.',
        ] },
      ],
      links: [['See themes in Shanghai', '/topics.html?type=themes&city=%E4%B8%8A%E6%B5%B7', 1], ['30-day pass, ¥39', '/pass.html'], ['How shops join', '/build.html#merchant']],
      readout: p => `${Math.round(p * 23)} shops lit`,
    },
  },
  {
    id: 'monopoly', no: '03', tone: '#4fd6a8', mode: 2, city: 'xian', follow: false, from: 'blocks', to: 'river', side: 1, tilt: 0.15,
    img: '/assets/ip-cards/monopoly-shanghai-map-1932.webp',
    credit: ['《上海市市街图》，1932 年', 'Street map of Shanghai, 1932'],
    zh: {
      name: '城市大富翁',
      one: '把城市当棋盘，和别的队伍争地盘。',
      lead: '真实的街区就是格子。到现场拍照加定位，占下一块地；地盘越多，积分越高。适合俱乐部和朋友组队。',
      facts: [['1', '张照片加定位，占下一块地'], ['0', '现金，只结算积分'], ['80 m', '以内，本人到场才能领奖']],
      blocks: [
        { type: 'steps', h: '一局怎么打', items: [
          ['组一支队', '和朋友或俱乐部组成一队。'],
          ['走到现场占地', '人到了，拍照加定位，这一格就归你们。'],
          ['和对手抢', '别的队伍也在占地。地盘越多，积分越高。'],
          ['按积分结算', '只算积分，不涉及现金；奖励要本人到场领取。'],
        ] },
        { type: 'table', h: '不止占地：七种可以套用的对局', note: '城瘾不止一个故事，而是一套能反复组合的城市玩法。同一座城市，可以是一个人的安静探索，也可以是几十人的阵营对抗。每一种模式都规定了人数、时长、目标和结算方式；换一个主题，就能复用同一套玩法。', rows: [
          ['单人探索', '1 人 · 30–60 分钟', '独自完成路线、线索与隐藏任务。'],
          ['组队协作', '2–6 人 · 1–2 小时', '队员分工、共享信息、共同解锁。'],
          ['限时竞速', '多队 · 约 1 小时', '多支队伍在时限内抢完成同一条任务链。'],
          ['阵营对抗', '2 阵营 · 1–2 小时', '争夺区域、资源或积分。'],
          ['城市寻宝', '1–6 人 · 1–3 小时', '靠地标、门店与实物线索一路推进。'],
          ['D20 判定', '全员 · 任意', '用随机判定改变任务风险与剧情结果。'],
          ['排行榜挑战', '多队 · 赛季', '按速度、线索完整度、团队表现结算。'],
        ] },
        { type: 'steps', h: '从选择模式到开始游戏', items: [
          ['挑一个模式', '按人数、时间和想要的节奏，选探索、竞速、对抗或寻宝。'],
          ['套上主题', '同一套模式可以换不同城市主题，规则不变、故事换皮。'],
          ['开局', '系统按模式分发目标、路线和角色，队伍即时成形。'],
          ['结算', '按速度、线索完整度或团队表现排名，决定下一局怎么开。'],
        ] },
      ],
      links: [['看西安的主题', '/topics.html?type=themes&city=%E8%A5%BF%E5%AE%89', 1], ['找一个俱乐部', '/clubs.html'], ['试试 D20 判定', '/d20.html']],
      readout: p => `红队 ${Math.round(2 + p * 21)} 块 · 绿队 ${Math.round(2 + p * 17)} 块`,
    },
    en: {
      name: 'City Tycoon',
      one: 'The city is the board. Fight other teams for territory.',
      lead: 'Real blocks are the squares. A photo with your location, taken on site, claims one; more territory means more points. Made for clubs and groups of friends.',
      facts: [['1', 'photo plus location claims a block'], ['0', 'cash; points only'], ['80 m', 'or closer, in person, to collect a prize']],
      blocks: [
        { type: 'steps', h: 'How a match goes', items: [
          ['Form a team', 'Team up with friends or a club.'],
          ['Walk there and claim', 'Once you are on site, a photo plus your location makes the block yours.'],
          ['Race the others', 'Other teams are claiming blocks too. More territory, more points.'],
          ['Settle by points', 'Points only, no cash. Prizes are collected in person.'],
        ] },
        { type: 'table', h: 'More than territory: seven reusable match types', note: 'Chein is a set of city game formats that can be recombined, more than a single story. The same city can be one person’s quiet walk or a faction battle between dozens. Each format fixes player count, length, goal and scoring; change the theme and the same format works again.', rows: [
          ['Solo exploration', '1 player · 30–60 min', 'Finish the route, clues and hidden tasks alone.'],
          ['Team co-op', '2–6 players · 1–2 h', 'Split roles, share information, unlock together.'],
          ['Timed race', 'Several teams · about 1 h', 'Teams race to finish the same task chain in time.'],
          ['Faction battle', '2 factions · 1–2 h', 'Fight over areas, resources or points.'],
          ['City treasure hunt', '1–6 players · 1–3 h', 'Advance through landmarks, shops and physical clues.'],
          ['D20 checks', 'Everyone · any length', 'Random rolls change task risk and plot outcomes.'],
          ['Leaderboard challenge', 'Several teams · a season', 'Scored on speed, clue completeness and teamwork.'],
        ] },
        { type: 'steps', h: 'From choosing a format to starting', items: [
          ['Pick a format', 'By player count, time and pace: explore, race, battle or hunt.'],
          ['Add a theme', 'One format can wear different city themes. Same rules, new story.'],
          ['Start', 'The system hands out goals, routes and roles, and teams form at once.'],
          ['Results', 'Ranked by speed, clue completeness or teamwork, which sets up the next match.'],
        ] },
      ],
      links: [['See themes in Xi’an', '/topics.html?type=themes&city=%E8%A5%BF%E5%AE%89', 1], ['Find a club', '/clubs.html'], ['Try a D20 roll', '/d20.html']],
      readout: p => `Red ${Math.round(2 + p * 21)} blocks · Green ${Math.round(2 + p * 17)}`,
    },
  },
  {
    id: 'fog', no: '04', tone: '#cfd8dc', mode: 3, city: 'hangzhou', follow: true, from: 'river', to: 'skyline', side: -1, tilt: 0.5,
    img: '/assets/ip-cards/fog-cloudy-mountains-mi-youren.webp',
    credit: ['米友仁《云山图》，1130 年', 'Mi Youren, Cloudy Mountains, 1130'],
    zh: {
      name: '迷雾探索',
      one: '地图一开始盖着雾，你走到哪里，哪里才亮。',
      lead: '不用买票，不用组队，出门就开始。走过的街道从雾里露出来，沿途的门店、俱乐部和游戏节点随之出现。',
      facts: [['1', '个人就能玩，零门槛'], ['0', '元，不用买票'], ['∞', '走多远，亮多远']],
      blocks: [
        { type: 'steps', h: '出门就开始', items: [
          ['打开 App，出门', '不用选主题，也不用约人。'],
          ['走过的街道亮起来', '雾只为你走过的地方散开。'],
          ['沿途冒出节点', '门店、俱乐部和小游戏，跟着你走亮的地图出现。'],
        ] },
        { type: 'prose', h: '一张只属于你的地图', p: [
          '你的足迹只属于你自己。第一次出门就有收获；走得越多，这座城市在你手里就越完整。',
        ] },
      ],
      links: [['看杭州的主题', '/topics.html?type=themes&city=%E6%9D%AD%E5%B7%9E', 1], ['回首页，先破解一条信号', '/#signal'], ['玩几个小游戏', '/labs.html']],
      readout: p => `已走亮 ${Math.round(6 + p * 58)}%`,
    },
    en: {
      name: 'Fog Walk',
      one: 'The map starts under fog. It clears only where you have walked.',
      lead: 'No ticket, no team. Step outside and it starts. Streets you walk come out of the fog, and the shops, clubs and game points along them appear too.',
      facts: [['1', 'person is enough; nothing to learn'], ['¥0', 'no ticket needed'], ['∞', 'walk further, light further']],
      blocks: [
        { type: 'steps', h: 'It starts when you leave the house', items: [
          ['Open the app and go out', 'No theme to pick, nobody to arrange.'],
          ['Walked streets light up', 'The fog clears only where you have been.'],
          ['Points appear on the way', 'Shops, clubs and mini-games show up on the map you have lit.'],
        ] },
        { type: 'prose', h: 'A map that is only yours', p: [
          'Your footprints belong to you alone. The first walk already gives you something; the more you walk, the more of the city you hold.',
        ] },
      ],
      links: [['See themes in Hangzhou', '/topics.html?type=themes&city=%E6%9D%AD%E5%B7%9E', 1], ['Back home: crack a signal first', '/#signal'], ['Play a few mini-games', '/labs.html']],
      readout: p => `${Math.round(6 + p * 58)}% walked clear`,
    },
  },
  {
    id: 'ip', no: '05', tone: '#f1ede4', mode: 4, city: 'shanghai', follow: false, from: 'pearl', to: 'towers', side: 1, tilt: 0.3,
    img: '/assets/ip-cards/ip-in-the-city-street-angel-1937.webp',
    credit: ['电影《马路天使》海报，1937 年', 'Poster for the film Street Angel, 1937'],
    zh: {
      name: 'IP 入城',
      one: '熟悉的影视、游戏、角色与品牌，走进真实城市，变成可玩的体验。',
      lead: '影视、游戏与品牌的故事，可以用以上任何一种玩法进城。活动结束后，内容仍可作为城市档案保留，随时再玩。',
      facts: [['4', '种玩法都能承载 IP'], ['限定', '或长期，按活动'], ['地标', '商圈与门店成为节点']],
      blocks: [
        { type: 'steps', h: '作为玩家，你会怎么遇见它', items: [
          ['选一个 IP 事件', '从正在进行的影视、游戏或品牌事件里挑一个进城。'],
          ['在城市里接任务', '熟悉的剧情和角色变成你身边的路线与节点。'],
          ['与 IP 互动', '和 AI 角色对话、完成限定任务、触发隐藏剧情。'],
          ['解锁限定与收藏', '线上身份、成就或收藏，解锁线下专属内容。'],
        ] },
        { type: 'table', h: 'IP 如何走进城市', rows: [
          ['影视剧情', '线下化', '剧情变成城市路线和章节任务。'],
          ['游戏角色', '城市化', '角色成为 AI 角色、任务发布者或你的队友。'],
          ['品牌世界观', '任务化', '变成限定事件、隐藏任务和收藏内容。'],
          ['地标门店', '节点化', '展览、商圈与门店成为故事节点。'],
        ] },
      ],
      links: [['看全部主题', '/topics.html?type=themes', 1], ['谈一次合作', '/about.html'], ['和其他游戏合作', '/build.html#games']],
      readout: p => `${Math.min(3, 1 + Math.floor(p * 2.6))} / 3 个入口已打开`,
    },
    en: {
      name: 'IP in the City',
      one: 'Films, games, characters and brands you know walk into the real city and become something you can play.',
      lead: 'Stories from films, games and brands can enter the city through any of the four ways to play. After an event ends, the content can stay as a city archive and be replayed.',
      facts: [['4', 'ways to play can all carry an IP'], ['Limited', 'or long-running, per event'], ['Landmarks', 'malls and shops become story points']],
      blocks: [
        { type: 'steps', h: 'How you meet it as a player', items: [
          ['Pick an IP event', 'Choose one from the film, game or brand events now running.'],
          ['Take tasks in the city', 'Familiar plots and characters become routes and points near you.'],
          ['Interact with the IP', 'Talk to AI characters, finish limited tasks, trigger hidden plots.'],
          ['Unlock limited items', 'Online identity, achievements or collectibles unlock offline exclusives.'],
        ] },
        { type: 'table', h: 'How an IP enters the city', rows: [
          ['Film plots', 'Go offline', 'The plot becomes city routes and chapter tasks.'],
          ['Game characters', 'Move into the city', 'Characters become AI characters, quest givers or teammates.'],
          ['Brand worlds', 'Become tasks', 'Limited events, hidden tasks and collectibles.'],
          ['Landmarks and shops', 'Become points', 'Exhibitions, malls and shops become story points.'],
        ] },
      ],
      links: [['See all themes', '/topics.html?type=themes', 1], ['Talk about a partnership', '/about.html'], ['Working with other games', '/build.html#games']],
      readout: p => `${Math.min(3, 1 + Math.floor(p * 2.6))} of 3 gates open`,
    },
  },
]
