#!/usr/bin/env python3
"""生成 构建 / 合作 两个内页的静态 HTML（共用顶栏与页脚）。改文案改这里，然后运行：python3 scripts/gen-inner-pages.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def head(title, title_en, desc, path):
    return f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <link rel="canonical" href="https://chein.ink/{path}" />
  <title>{title}</title>
  <meta name="title-en" content="{title_en}" />
  <meta name="description" content="{desc}" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="manifest" href="/site.webmanifest" />
  <meta name="theme-color" content="#04060b" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="城瘾" />
  <meta property="og:title" content="{title}" />
  <meta property="og:description" content="{desc}" />
  <meta property="og:url" content="https://chein.ink/{path}" />
  <script>document.documentElement.classList.add('js')</script>
  <link rel="stylesheet" href="/assets/fonts/fonts.css" />
  <link rel="stylesheet" href="/src/home/home.css" />
  <link rel="stylesheet" href="/src/site/site.css" />
</head>'''

def header(cur):
    def a(href, zh, en, key):
        c = ' aria-current="page"' if key == cur else ''
        e = f' data-en="{en}"' if en else ''
        return f'<a href="{href}"{c}{e}>{zh}</a>'
    return f'''  <header class="hd" id="hd">
    <a class="hd__logo" href="/" aria-label="城瘾首页" data-en-label="Chein home">
      <img src="/assets/logo-header.png" width="41" height="36" alt="城瘾" />
    </a>
    <nav class="hd__nav" aria-label="主导航" data-en-label="Main">
      {a('/', '首页', 'Home', 'home')}
      {a('/topics.html', '主题', 'Themes', 'topics')}
      {a('/ip.html', '模式', 'Modes', 'ip')}
      {a('/build.html', '构建', 'Build', 'build')}
      {a('/about.html', '合作', 'Partner', 'about')}
    </nav>
    <div class="hd__side">
      <button type="button" class="hd__lang" id="langBtn" aria-label="Switch language">EN</button>
      <a class="hd__login" id="authLink" href="/login.html" data-en="Sign in">登录</a>
    </div>
  </header>'''

FOOTER = '''  <footer class="ft">
    <div class="ft__cols">
      <div>
        <p class="ft__brand" data-en="Chein">城瘾</p>
        <p class="ft__tag" data-en="Turn the city into a real-world mystery game.">把城市变成一场真人解谜游戏。</p>
      </div>
      <nav aria-label="页脚导航" data-en-label="Footer" class="ft__nav">
        <div>
          <h3 data-en="Play">玩</h3>
          <a href="/topics.html" data-en="City themes">城市主题</a>
          <a href="/pass.html" data-en="30-day pass">30 天通行证</a>
          <a href="/ip.html" data-en="Modes">五种模式</a>
          <a href="/preset-life.html" data-en="Script: “Preset Life”">剧本《预制人生》</a>
        </div>
        <div>
          <h3 data-en="Partner">合作</h3>
          <a href="/build.html" data-en="How a theme is built">主题怎么做</a>
          <a href="/about.html" data-en="Partner">合作入口</a>
          <a href="/login.html?redirect=%2Fworkspace.html" data-en="Creator and merchant console">创作者与商家后台</a>
        </div>
        <div>
          <h3 data-en="Help">帮助</h3>
          <a href="/about.html#company" data-en="Contact and company details">联系我们与企业公示</a>
          <a href="/support.html" data-en="Support and complaints">客服与投诉举报</a>
          <a href="/help.html" data-en="Help and refund rules">帮助与退款规则</a>
        </div>
        <div>
          <h3 data-en="Legal">条款</h3>
          <a href="/terms.html" data-en="Terms of service">服务条款</a>
          <a href="/privacy.html" data-en="Privacy policy">隐私政策</a>
        </div>
      </nav>
    </div>
    <div class="ft__legal">
      <span>&copy; 2026 上海城瘾科技有限公司</span>
      <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">沪ICP备2026043558号-1</a>
      <span data-en="Value-added telecom licence ICP / EDI (application in progress)">增值电信业务经营许可证 ICP / EDI（申报中）</span>
    </div>
  </footer>'''

# 构建页：每一段旁边配一段和这段文字对得上的实拍（public/assets/video/，来源见同目录 SOURCES.md；每一段只用一次）。
# App 还没做完，暂时不放界面截图。版式：pr 画面在右 / ptr 文字靠右、画面在左 / wide 通栏标题，画面是下面一条宽幅
# 段落 id → (版式, 视频文件名, 画面里是什么（给看不到画面的人）, 英文)
SHOW = {
    'how': ('pr', 'build-how', '傍晚的外滩，游人望着对岸的陆家嘴', 'The Bund at dusk, visitors looking across at Lujiazui'),
    'ai': ('wide', 'AR', '', ''),         # 实景 + AI 那一层（见 ARVIEW）
    'games': ('ptr', 'build-games', '夜里，一个人举着手机拍脚下的车流', 'At night, someone films the traffic below on a phone'),
    'merchant': ('pr', None, '', ''),     # 配的是可以换人、换颜色的 AI 角色转台（见 AICFG）：商家可以配置自己的 AI 形象
    'labs': ('wide', 'build-labs', '黄昏的外滩，天际线亮成金色', 'The Bund at golden hour, the skyline lit gold'),
}

# 构建页 AI 一段旁边的组件：一个转台，上面的 AI 角色可以换人、换颜色，向导和天气可以开关（src/site/aichar.js 的 config 模式）。
# 尽量不用字：左右箭头换人，四个色块换颜色，两个图标开关向导和天气。
AICFG = '''<figure class="aicast rv" data-aicast aria-label="配置你的 AI 角色：换人、换颜色，开关向导和天气" data-en-label="Configure your AI character: change the figure and colour, switch the guide and weather">
        <div class="aicast__stage"></div>
        <button type="button" class="aicast__nav aicast__nav--prev" data-step="-1" aria-label="上一个角色" data-en-label="Previous character"><svg viewBox="0 0 20 20"><path d="M12.5 4l-6 6 6 6"/></svg></button>
        <button type="button" class="aicast__nav aicast__nav--next" data-step="1" aria-label="下一个角色" data-en-label="Next character"><svg viewBox="0 0 20 20"><path d="M7.5 4l6 6-6 6"/></svg></button>
        <div class="aicast__bar">
          <div class="aicast__sw" role="group" aria-label="颜色" data-en-label="Colour">
            <button type="button" data-color="signal" class="is-on" style="--c:#ffc857" aria-label="琥珀" data-en-label="Amber"></button>
            <button type="button" data-color="lamp" style="--c:#ff5a36" aria-label="朱红" data-en-label="Vermilion"></button>
            <button type="button" data-color="jade" style="--c:#4fd6a8" aria-label="青" data-en-label="Jade"></button>
            <button type="button" data-color="paper" style="--c:#f1ede4" aria-label="纸白" data-en-label="Paper white"></button>
          </div>
          <div class="aicast__dots" aria-hidden="true"></div>
          <div class="aicast__tg">
            <button type="button" data-toggle="guide" class="is-on" aria-pressed="true" aria-label="AI 向导" data-en-label="AI guide" title="AI 向导"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="4.2"/><circle cx="10" cy="10" r="1.4"/><path d="M3 6l3 2M17 6l-3 2M10 14.2V17"/></svg></button>
            <button type="button" data-toggle="weather" aria-label="天气" data-en-label="Weather" title="天气"><svg viewBox="0 0 20 20"><path d="M5.5 11.5a3.5 3.5 0 0 1 .6-6.9 4.6 4.6 0 0 1 8.7 1.3 2.9 2.9 0 0 1-.3 5.6z"/><path d="M7 14l-1 3M10.5 14l-1 3M14 14l-1 3"/></svg></button>
          </div>
        </div>
      </figure>'''

# 构建页 AI 一段的画面：一条真实的街（实拍），上面叠着游戏的那一层——AI 导航在路面上画出往前的箭头，
# 一位 AI 店主（全息人，Blender 渲染的一小段挥手：scripts/blender/npc-sprite.py）站在店门口跟你打招呼。
ARVIEW = '''<figure class="arv rv" aria-label="实景上的 AI：路面上的导航箭头，店门口的 AI 店主" data-en-label="AI over the real street: navigation arrows on the road and an AI shopkeeper at the door">
        <video muted loop playsinline preload="none" poster="/assets/video/build-ar.jpg" data-play><source src="/assets/video/build-ar.mp4" type="video/mp4" /></video>
        <svg class="arv__nav" viewBox="0 0 1230 528" preserveAspectRatio="none" aria-hidden="true"><polyline style="--i:0" points="558.0,540.0 640.0,505.6 722.0,540.0" stroke-width="11.0"/><polyline style="--i:1" points="559.1,525.2 632.2,494.5 705.4,525.2" stroke-width="9.9"/><polyline style="--i:2" points="560.2,510.5 624.5,483.5 688.8,510.5" stroke-width="8.8"/><polyline style="--i:3" points="561.4,495.8 616.8,472.5 672.1,495.8" stroke-width="7.8"/><polyline style="--i:4" points="562.5,481.0 609.0,461.5 655.5,481.0" stroke-width="6.7"/><polyline style="--i:5" points="563.6,466.2 601.2,450.4 638.9,466.2" stroke-width="5.6"/><polyline style="--i:6" points="564.8,451.5 593.5,439.4 622.2,451.5" stroke-width="4.5"/><polyline style="--i:7" points="565.9,436.8 585.8,428.4 605.6,436.8" stroke-width="3.5"/><polyline style="--i:8" points="567.0,422.0 578.0,417.4 589.0,422.0" stroke-width="2.4"/><path class="arv__door" d="M392 288 h22 M392 288 v22 M506 288 h-22 M506 288 v22 M392 452 h22 M392 452 v-22 M506 452 h-22 M506 452 v-22"/></svg>
        <div class="arv__npc" aria-hidden="true"><i class="arv__sprite"></i><span class="arv__voice"><i></i><i></i><i></i><i></i><i></i></span></div>
      </figure>'''

# 每段的三个要点：图标 + 几个字（原来写在段落里）。图标是手画的细线图标。
IC = {
    'check': '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    'sync': '<path d="M5 9a7.500 7.500 0 0 1 13-2.500M19 15a7.500 7.500 0 0 1-13 2.500"/><path d="M18 3v4h-4M6 21v-4h4"/>',
    'refund': '<path d="M9 7L5 11l4 4"/><path d="M5 11h9a5 5 0 0 1 0 10h-3"/>',
    'film': '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 5v14M16 5v14M4 9.500h4M4 14.500h4M16 9.500h4M16 14.500h4"/>',
    'tag': '<path d="M4 12.500V5h7.500L20 13.500 13.500 20z"/><circle cx="8.500" cy="9" r="1.300"/>',
    'doc': '<rect x="5.500" y="3.500" width="13" height="17" rx="2"/><path d="M9 8.500h6M9 12.500h6M9 16.500h3"/>',
    'scan': '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4M7.500 12h9"/>',
    'grid': '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>',
    'bot': '<rect x="6" y="8" width="12" height="10" rx="3"/><path d="M12 8V4.500M9.500 13v1M14.500 13v1M3.500 12.500v3M20.500 12.500v3"/>',
    'pin': '<path d="M12 21s6.500-5.600 6.500-10.500a6.500 6.500 0 0 0-13 0C5.500 15.400 12 21 12 21z"/><circle cx="12" cy="10.500" r="2.300"/>',
    'branch': '<circle cx="7" cy="5.500" r="2"/><circle cx="7" cy="18.500" r="2"/><circle cx="17" cy="9" r="2"/><path d="M7 7.500v9M17 11c0 3.500-10 2-10 5.500"/>',
    'wave': '<path d="M4 12h2M8 7v10M12 4v16M16 8v8M20 11v2"/>',
    'city': '<path d="M4 20V9l5-3v14M9 20V4l7 3v13M16 20v-8l4 2v6M3 20h18"/>',
    'people': '<circle cx="9" cy="8" r="3"/><path d="M3.500 19a5.500 5.500 0 0 1 11 0"/><circle cx="17" cy="9.500" r="2.300"/><path d="M15.500 14.200a4.500 4.500 0 0 1 5 4.800"/>',
    'pad': '<path d="M7 8h10a4 4 0 0 1 4 4v1a3.500 3.500 0 0 1-6.300 2H9.300A3.500 3.500 0 0 1 3 13v-1a4 4 0 0 1 4-4z"/><path d="M7.500 11v3M6 12.500h3M15.500 11.500h.01M17.500 13.500h.01"/>',
    'code': '<path d="M9 8l-4 4 4 4M15 8l4 4-4 4M13 5.500l-2 13"/>',
}
FACTS = {
    'how': [('sync', '官网和小程序同步在售', 'On sale on the website and the mini-program alike'), ('refund', '没开玩可以申请退款', 'Refund on request before you start')],
    'ai': [('pin', 'AI 导航：路面上带路', 'AI guide: arrows on the road'), ('bot', 'AI 店主：在店门口等你', 'AI shopkeeper: waiting at the door'), ('wave', '天气和时段会改变剧情', 'Weather and time of day change the plot'), ('scan', '拍照识别线索', 'Photo recognition of clues'), ('doc', '剧本持续修订', 'Scripts keep being revised')],
    'games': [('film', '影视、游戏、品牌', 'Films, games, brands'), ('tag', '独立定价上架', 'Listed at its own price'), ('doc', '合作按项目商定', 'Terms agreed per project')],
    'merchant': [('pin', '玩家走到 300–500 米内，点“我已到达”', 'Players come within 300–500 m and tap “I’m here”'), ('check', '不用店员核验', 'No staff check'), ('grid', '后台管店铺与订单', 'Shop and orders in the console'), ('bot', '可配置游戏关卡和 AI 形象', 'Configure a game level and AI avatar')],
    'labs': [('pad', '六款示例可以直接玩', 'Six samples you can play now'), ('code', '开源作品，作者与许可已注明', 'Open source, authors and licences credited')],
}

def row(no, id_, label, label_en, h, h_en, p, p_en, link, link_zh, link_en, img, alt):
    lay, vid, alt_zh, alt_en = SHOW[id_]
    facts = ('<ul class="pg-facts">' + ''.join(f'<li><svg viewBox="0 0 24 24" aria-hidden="true">{IC[ic]}</svg><span data-en="{en}">{zh}</span></li>' for ic, zh, en in FACTS[id_]) + '</ul>') if FACTS[id_] else ''
    text = f'''<div class="pg-txt rv">
        <h2 data-en="{h_en}">{h}</h2>
        <p class="pg-one" data-en="{p_en}">{p}</p>{facts}
        <a class="pg-link" href="{link}"><span data-en="{link_en}">{link_zh}</span><i aria-hidden="true">→</i></a>
      </div>'''
    shelf = AICFG if vid is None else ARVIEW if vid == 'AR' else f'''<figure class="pg-vid pg-vid--{lay} rv"><video muted loop playsinline preload="none" poster="/assets/video/{vid}.jpg" aria-label="{alt_zh}" data-en-label="{alt_en}" data-play><source src="/assets/video/{vid}.mp4" type="video/mp4" /></video></figure>'''
    body = f'{shelf}\n      {text}' if lay == 'ptr' else f'{text}\n      {shelf}'
    return f'''    <section class="pg-row pg-row--{lay}" id="{id_}" data-no="{no}">
      {body}
    </section>'''

# 构建页第二屏：一个主题怎么做出来（地点 → 章节 → 玩法 → 发布）。左边一张示意地图跟着右边四步一步步长出来
# （src/build-motion.js 切换 is-1 … is-4；样式在 src/styles/build-motion.css）。
# 每一步的说法都来自创作者工作台（creators.html）里真实有的东西：地图打点、章节标题与开场剧情、
# 点位的谜题 / 打卡要求 / 剧情提示、须到点打卡或纯线上剧情、手机端试玩、票价、组队人数上限、商家承接、先审后发。
MK_NODES = [  # x, y, 第几章, 须到点打卡?
    (60, 420, 1, True), (150, 330, 1, True), (240, 330, 1, False),
    (330, 240, 2, True), (420, 240, 2, False),
    (330, 150, 3, True), (510, 60, 3, True),
]
MK_PATHS = ['M60 420H150V330H240', 'M240 330V240H420', 'M420 240V150H330V60H510']
MK_STEPS = [
    ('地点', 'Places',
     '在地图上点一下，落一个点位。每个点位有名字、地址、坐标和停留时间。',
     'Tap the map to drop a stop. Each stop has a name, an address, coordinates and a stay time.'),
    ('章节', 'Chapters',
     '把点位编进章节。每一章有标题，和一段进入时给玩家看的开场剧情。',
     'Group the stops into chapters. Each chapter has a title and an opening story shown as players enter.'),
    ('玩法', 'Play',
     '给每个点位写谜题、打卡要求或剧情提示。可以要求到点打卡，也可以是纯线上剧情。写完先在手机上试玩。',
     'Give each stop a puzzle, a check-in task or a story hint. A stop can require being there, or stay online-only. Then test-play it on a phone.'),
    ('发布', 'Publish',
     '定票价和组队人数上限，选择是否开放给商家承接。提交后先审核，通过再上线。',
     'Set the ticket price and the team size, and choose whether businesses can host stops. Every theme is reviewed before it goes live.'),
]

def make():
    streets = ''.join(f'<path d="M{x} -40V520"/>' for x in range(-30, 600, 90)) + ''.join(f'<path d="M-60 {y}H630"/>' for y in range(-30, 520, 90))
    nodes = ''.join(
        f'<g class="mk-nd mk-nd--c{c}{"" if on else " mk-nd--off"}" style="--i:{i}" transform="translate({x} {y})">'
        f'<circle class="mk-nd__fence" r="26"/><circle class="mk-nd__dot" r="7"/><rect class="mk-nd__off" x="-7" y="-7" width="14" height="14" transform="rotate(45)"/></g>'
        for i, (x, y, c, on) in enumerate(MK_NODES))
    paths = ''.join(f'<path class="mk-ch mk-ch--c{i + 1}" pathLength="1" d="{d}"/>' for i, d in enumerate(MK_PATHS))
    full = MK_PATHS[0] + ''.join(p[p.index('V'):] if p[0] == 'M' else p for p in MK_PATHS[1:])
    rail = ''.join(f'<a href="#make-{i + 1}" data-en="{en}">{zh}</a>' for i, (zh, en, _, _) in enumerate(MK_STEPS))
    steps = ''.join(
        f'<li class="mk__step" id="make-{i + 1}"><h3><i aria-hidden="true">{i + 1}</i><span data-en="{en}">{zh}</span></h3><p data-en="{p_en}">{p}</p></li>'
        for i, (zh, en, p, p_en) in enumerate(MK_STEPS))
    return f"""    <section class="mk is-1 is-2 is-3 is-4" id="make">
      <h2 class="mk__h rv" data-en="How a theme is built">一个主题怎么做出来</h2>
      <div class="mk__body">
        <div class="mk__stage">
          <svg class="mk__map" viewBox="-20 -10 600 500" role="img" aria-label="一条路线的示意图：七个点位，分成三章" data-en-label="Diagram of a route: seven stops in three chapters">
            <g class="mk-streets">{streets}<path class="mk-river" d="M-60 150C120 110 180 250 330 420S560 470 640 400"/></g>
            <g class="mk-chs">{paths}</g>
            <g class="mk-nds">{nodes}</g>
            <circle class="mk-run" r="6" style="offset-path:path('{full}')"/>
          </svg>
          <nav class="mk__rail" aria-label="四步" data-en-label="Four steps">{rail}</nav>
        </div>
        <ol class="mk__steps">{steps}</ol>
      </div>
      <a class="pg-link mk__go rv" href="/login.html?redirect=%2Fworkspace.html"><span data-en="Open the creator console">打开创作者工作台</span><i aria-hidden="true">→</i></a>
    </section>"""

GAMES = 6  # 小游戏数量，改了 games-catalog.js 记得同步

BUILD_ROWS = [
  ('01', 'how', '我们怎么运转', 'How we work',
   '一张地图，四类人一起把它做满', 'One map, filled in by four kinds of people',
   '创作者写路线，商家提供地点，俱乐部带队，玩家去走。',
   'Creators write the routes, businesses provide the places, clubs lead the groups, and players walk them.',
   '/ip.html', '看五种模式', 'See the five modes', '/assets/editorial/row-01-creator-studio.webp', '创作者在地图上编排路线'),
  ('02', 'ai', 'AI', 'AI',
   'AI 写进了每一个故事', 'AI is written into every story',
   '真实的街是底，AI 是叠在上面的一层。',
   'The real street is the base; AI is the layer on top.',
   '/topics.html', '去一个故事里见见他们', 'Meet them in a story', '', ''),
  ('02', 'games', '和其他游戏合作', 'Working with other games',
   '你的游戏，也可以进城', 'Your game can come into the city too',
   '玩法规则不变，故事换成你的。',
   'The rules stay the same; the story becomes yours.',
   '/ip.html#ip', 'IP 怎么进城', 'How an IP enters the city', '/assets/editorial/row-03-urban-club.webp', '城市里的一场线下活动'),
  ('03', 'merchant', '商家与门店接入', 'Merchants and shops',
   '让你的店成为故事里的一站', 'Make your shop a stop in the story',
   '入驻后，你的店出现在地图上，可以被主题路线选为一站。',
   'Once you join, your shop appears on the map and a theme route can pick it as a stop.',
   '/login.html?redirect=%2Fmerchant.html', '登录商家后台，开始入驻', 'Sign in to the merchant console', '/assets/editorial/row-02-merchant-space.webp', '一家合作门店的室内'),
  ('06', 'labs', '游戏关卡', 'Game levels',
   '线上游戏，是主题里的一关', 'An online game is a level inside a theme',
   '商家可以给自己的店配一关。',
   'A business can set up a level for its own shop.',
   '/labs.html', '去玩示例关卡', 'Play the sample levels', '/assets/editorial/row-04-reality-labs.webp', '暗调混凝土美术馆中的棱镜光束装置'),
]

def build():
    rows = '\n\n'.join(row(f'{i + 1:02d}', *r[1:]) for i, r in enumerate(BUILD_ROWS))   # 编号按顺序重新排
    return head('构建 · 城瘾', 'Build · Chein',
                '一个城瘾主题怎么做出来：在地图上落点位，编成章节，写玩法，审核后发布。也讲 AI 角色、其他游戏与 IP 的合作、门店接入。', 'build.html') + f'''
<body class="pg-video pg-quiet">
  <a class="skip" href="#make" data-en="Skip to the content">跳到正文</a>
  <div class="pg-bgv" aria-hidden="true"></div>
{header('build')}

  <main class="pg pg--signal" data-clip="traffic">
    <section class="pg-hero">
      <h1 class="pg-title" aria-label="让每一条街道，成为可以参与的故事" data-en-label="Make every street a story you can take part in">
        <span aria-hidden="true" data-en="Make every street">让每一条街道</span>
        <span aria-hidden="true" data-en="a story you can take part in">成为可以参与的故事</span>
      </h1>
      <div class="pg-foot">
        <p class="pg-lead" data-en="Chein is a platform for games played on real streets.">城瘾是一个实景游戏平台，游戏在真实的街道上进行。</p>
        <div class="pg-cta">
          <a class="btn btn--lamp" href="#make" data-en="How a theme is built">主题怎么做</a>
          <a class="btn btn--line" href="/topics.html" data-en="All themes">看全部主题</a>
        </div>
      </div>
    </section>

{make()}

{rows}

    <section class="pg-end rv" data-shot="river" data-side="center" data-dim="0.45">
      <h2 data-en="Want to publish a theme, join as a merchant&lt;br&gt;or start a city club?">想发布主题、成为合作商家<br />或发起城市俱乐部？</h2>
      <div class="pg-cta">
        <a class="btn btn--lamp" href="/login.html?redirect=%2Fworkspace.html" data-en="Open the console">进入工作台</a>
        <a class="btn btn--line" href="/about.html" data-en="Partner">合作入口</a>
      </div>
    </section>
  </main>

{FOOTER}
  <script type="module" src="/src/site/page.js"></script>
  <script type="module" src="/src/build-motion.js"></script>
</body>
</html>
'''

CITIES = [('上海', 'Shanghai'), ('杭州', 'Hangzhou'), ('南京', 'Nanjing'), ('天津', 'Tianjin'), ('西安', 'Xi’an'), ('厦门', 'Xiamen')]

def about():
    cities = ''.join(f'<a href="/topics.html?city={zh}" data-en="{en}">{zh}</a>' for zh, en in CITIES)
    return head('合作 · 城瘾', 'Partner · Chein',
                '写主题、让门店成为路线上的一站、带俱乐部：合作入口、小程序二维码和企业公示都在这里。', 'about.html') + f'''
<body data-sky="1">
  <a class="skip" href="#contact" data-en="Skip to the content">跳到正文</a>
  <!-- 背景：悬在空中的城（src/site/skycity.js）。文字在哪一边，旁边就压暗一些 -->
  <canvas id="sky" class="field" aria-hidden="true"></canvas>
  <div class="sky-shade" aria-hidden="true"></div>
{header('about')}

  <main class="pg">
    <section class="pg-hero" data-shot="bund" data-side="left" data-dim="0">
      <h1 class="pg-title" aria-label="把你的店和队伍接进这张地图" data-en-label="Connect your shop, your team and your story">
        <span aria-hidden="true" data-en="Connect your shop,">把你的店和队伍</span>
        <span aria-hidden="true" data-en="your team and your story">接进这张地图</span>
      </h1>
      <div class="pg-foot">
        <p class="pg-lead" data-en="Write a theme, make your shop a stop on a route, or lead a club.">写一个主题，让门店成为路线上的一站，或者带一支俱乐部。</p>
        <div class="pg-cta">
          <a class="btn btn--lamp" href="#contact" data-en="Ways in">合作入口</a>
          <a class="btn btn--line" href="/build.html" data-en="How a theme is built">主题怎么做</a>
        </div>
      </div>
    </section>

    <section class="pg-two" id="contact" data-shot="street" data-side="center" data-dim="0.6">
      <div class="rv">
        <h2 data-en="Ways in">合作入口</h2>
        <div class="pg-doors">
          <a href="/login.html?redirect=%2Fworkspace.html"><strong data-en="Creators: publish a theme">创作者：发布主题</strong><i aria-hidden="true">→</i></a>
          <a href="/merchant.html"><strong data-en="Businesses: join and run your shop">商家：入驻与店铺后台</strong><i aria-hidden="true">→</i></a>
          <a href="/clubs.html"><strong data-en="Clubs and hosts">俱乐部与主理人</strong><i aria-hidden="true">→</i></a>
          <a href="/support.html"><strong data-en="Support and complaints">客服与投诉</strong><i aria-hidden="true">→</i></a>
        </div>
      </div>
      <div class="rv">
        <h2 data-en="Cities already open">已经开放的城市</h2>
        <div class="pg-cities">{cities}</div>
      </div>
    </section>

    <section class="pg-two pg-two--contact" id="company" data-shot="river" data-side="center" data-dim="0.65">
      <div class="rv">
        <h2 data-en="Contact">联系</h2>
        <div class="pg-qr">
          <img src="/assets/miniprogram-qr.png" width="168" height="168" alt="城瘾小程序二维码" data-en-alt="QR code of the Chein mini-program" />
          <p data-en="Scan with WeChat to open the Chein mini-program.">微信扫码，打开城瘾小程序。</p>
        </div>
      </div>
      <div class="rv">
        <dl class="pg-facts">
          <div><dt data-en="Operator">运营主体</dt><dd>上海城瘾科技有限公司</dd></div>
          <div><dt data-en="Website">网站</dt><dd>chein.ink</dd></div>
          <div><dt data-en="ICP filing">ICP 备案号</dt><dd><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">沪ICP备2026043558号-1</a></dd></div>
          <div><dt data-en="Telecom licence">增值电信业务许可</dt><dd data-en="ICP / EDI licence (application in progress)">ICP / EDI 经营许可证（申报中）</dd></div>
        </dl>
      </div>
    </section>
  </main>

{FOOTER}
  <script type="module" src="/src/site/page.js"></script>
</body>
</html>
'''

for name, fn in (('build.html', build), ('about.html', about)):
    with open(os.path.join(ROOT, name), 'w') as f:
        f.write(fn())
    print('wrote', name)
