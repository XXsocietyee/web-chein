/* 英文版：给仍用旧站壳（site-shell.js）的页面用。
   只在访客选了 English 时加载。按“整段中文 → 英文”查表替换文字节点和几个属性；
   表里没有的句子保持中文（法律条款、剧本、商家与创作者后台暂未翻译）。 */
(function () {
  var D = {
    // ── 2026-11-30 创作者 / 商家 / 俱乐部介绍页，新顶栏和页脚 ──
    '主题': 'Themes',
    '切换到中文': 'Switch to Chinese',
    '创作者': 'Creators',
    '商家': 'Shops',
    '把城市变成一场真人解谜游戏。': 'Turn the city into a real-world mystery game.',
    '想去哪一页': 'Where to?',
    '没有这一页': 'No such page',
    '快捷跳转': 'Jump to a page',
    '音效 开': 'Sound on',
    '音效 关': 'Sound off',
    '链接已复制': 'Link copied',
    '这一页登录后才能看。': 'Sign in to see this page.',
    '注册': 'Sign up',
    '适合谁': 'Who it is for',
    '你得到什么': 'What you get',
    '三步开始': 'Three steps',
    '扫码看看小程序，': 'Scan to open the mini-program,',
    '或者现在登录': 'or sign in now',
    '城瘾小程序码': 'Chein mini-program code',
    '用手机号登录，打开编辑器。': 'Sign in with your phone number and open the editor.',
    '创作者 · 城瘾': 'Creators · Chein',
    '把一条街': 'Turn a street',
    '写成一场游戏': 'into a game',
    '在真实地图上放点位，分章节写剧情和谜题。审核通过后，玩家就能去走。': 'Place stops on a real map and write the story and puzzles chapter by chapter. Once it passes review, players can walk it.',
    '登录，开始创作': 'Sign in and start writing',
    '城瘾小程序里的主题编辑页': 'The theme editor in the Chein mini-program',
    '熟悉一片街区的人': 'People who know a neighbourhood well',
    '会写故事、会出谜题的人': 'People who write stories and set puzzles',
    '想把作品带进城市的影视、游戏和品牌团队': 'Film, game and brand teams who want their work in the city',
    '地图编辑器': 'Map editor',
    '在地图上点一下，就是一个点位。拖动可以改位置。': 'Click the map to add a stop. Drag to move it.',
    '分章节写': 'Write in chapters',
    '每一章有开场剧情，每个点位有自己的谜题。': 'Each chapter opens with a scene. Each stop has its own puzzle.',
    '手机试玩': 'Phone preview',
    '发布前，先在手机画面里走一遍。': 'Walk through it on a phone screen before you publish.',
    '草稿不丢': 'Drafts stay safe',
    '草稿自动存在本机，也可以导出和导入。': 'Drafts save on your device. You can export and import them too.',
    '放点位，写章节': 'Place stops, write chapters',
    '给每个点位写上剧情和谜题。': 'Give every stop its story and puzzle.',
    '提交审核': 'Submit for review',
    '通过后在官网和小程序上架。城市路线属于平台内容。': 'Once approved it goes live on the website and the mini-program. City routes are platform content.',
    '商家 · 城瘾': 'Shops · Chein',
    '让你的店': 'Make your shop',
    '成为故事里的一站': 'a stop in the story',
    '入驻后，你的店出现在地图上，可以被主题路线选为一站。': 'Once you join, your shop appears on the map and a theme route can pick it as a stop.',
    '登录，申请入驻': 'Sign in and apply',
    '玩家走到门店 300 到 500 米内，点“我已到达”': 'A player walks to within 300–500 m of the shop and taps “I’m here”',
    '500 米': '500 m',
    '300 米': '300 m',
    '你的店': 'Your shop',
    '我已到达': 'I’m here',
    '咖啡馆、茶饮店和餐厅': 'Cafés, tea shops and restaurants',
    '书店、手作店和艺术空间': 'Bookshops, craft shops and art spaces',
    '有营业执照、有实体门店或固定场地的经营者': 'Licensed businesses with a physical shop or a fixed venue',
    '出现在地图上': 'On the map',
    '玩家在游戏里看到你的店，自己走过来。': 'Players see your shop in the game and walk over.',
    '不用配合': 'Nothing to set up',
    '不用培训店员，也不用店员核验。': 'No staff training, and no staff check.',
    '到店怎么算': 'What counts as a visit',
    '玩家走到门店 300–500 米内，点一下“我已到达”。': 'The player comes within 300–500 m of the shop and taps “I’m here”.',
    '钱怎么结': 'How money is settled',
    '玩家在店里的消费，和你当面结算。': 'Whatever players spend in your shop is settled with you in person.',
    '用手机号登录，打开入驻申请。': 'Sign in with your phone number and open the application.',
    '填店铺信息': 'Add your shop details',
    '店名、地址、营业执照。': 'Shop name, address and business licence.',
    '等审核': 'Wait for review',
    '通过后，你的店出现在地图上。': 'Once approved, your shop appears on the map.',
    '俱乐部 · 城瘾': 'Clubs · Chein',
    '带一队人': 'Take a team',
    '去走一座城': 'out into the city',
    '建一个俱乐部，发起自由探索，带成员出门。': 'Start a club, set up a free-explore session and take your members out.',
    '登录，建俱乐部': 'Sign in and start a club',
    '城瘾小程序里的俱乐部页': 'A club page in the Chein mini-program',
    '已经在带队的跑团和城市漫步社群': 'Running crews and city-walk groups that already go out together',
    '周末想约朋友出门的人': 'Anyone who wants to get friends out at the weekend',
    '有固定成员的兴趣小组': 'Hobby groups with regular members',
    '自由探索怎么分': 'How free explore is split',
    '主理人': 'Host',
    '平台': 'Platform',
    '成员在店里的消费，和店家当面结算。': 'Whatever members spend in a shop is settled with the shop in person.',
    '自己的俱乐部': 'Your own club',
    '成员申请加入，由你审批。一个账号最多建 2 个。': 'Members apply and you approve them. One account can run up to 2 clubs.',
    '没有固定路线': 'No fixed route',
    '自由探索没有顺序，想先去哪家店都行。': 'Free explore has no order. Go to any shop first.',
    '到店不用等人': 'No waiting at the door',
    '走到店铺 300–500 米内，点一下“我已到达”。': 'Come within 300–500 m of the shop and tap “I’m here”.',
    '店家不用配合': 'Shops need do nothing',
    '店家不需要特别配合，也不用店员核验。': 'Shops need no special arrangement, and no staff check.',
    '用手机号登录，创建俱乐部。': 'Sign in with your phone number and create a club.',
    '发起一场自由探索': 'Set up a free-explore session',
    '定好时间，成员报名。': 'Pick a time. Members sign up.',
    '带队出发': 'Head out',
    '到一家，点亮一家。': 'Each shop you reach lights up.',
    '编辑器': 'Editor',
    '我发布的主题': 'My themes',
    '创作规范': 'Guidelines',
    '还没有俱乐部。': 'No clubs yet.',
    '入驻申请': 'Apply',
    '可承接的主题': 'Open themes',
    // ── 站壳：导航、账号菜单、页脚 ──
    '首页': 'Home', '示例游戏关卡': 'Sample game levels', '全部形态': 'All formats', '城市主题': 'City themes', '游戏关卡': 'Game levels', '搜索城市或主题': 'Search cities or themes', '没有找到。换一座城市，或者清空搜索词试试。': 'Nothing found. Try another city, or clear the search.', '去玩 →': 'Play →', '← 全部主题': '← All themes', '正在打开这个主题…': 'Opening this theme…', '用语音听一遍这个故事的开场': 'Hear the opening of this story read aloud', '怎么玩': 'How to play', '选主题，在线下单': 'Choose a theme and order online', '走到那条街': 'Walk to that street', '在合作商家核销': 'Redeem at partner shops', '留下记录': 'Keep the record', '单个主题': 'single theme', '购买这个主题': 'Buy this theme', '30 天通行证 ¥39，全部主题都能玩': '30-day pass ¥39: play every theme', '随时出发，可以中途暂停，一个人或组队': 'Start any time, pause midway, solo or as a team', '退款': 'Refunds', '运营': 'Operator', '上海城瘾科技有限公司（自营）': 'Shanghai Chengyin Technology Co., Ltd.', '分享给队友': 'Share with teammates', '每个主题都写在真实的地点上。一个人能玩，最多四个人一起；全程约 90 分钟，可以随时暂停。': 'Every theme is written onto real places. Play alone or with up to four; about 90 minutes, and you can pause at any time.', '我的': 'Mine', '一起做': 'Build with us', '工作台': 'Console', '发布主题': 'Publish a theme', '我的店铺': 'My shop', '俱乐部': 'Clubs', '订单与通行证': 'Orders and passes', '已登录': 'Signed in', '← 回到官网': '← Back to the site', '账号与安全': 'Account and security', '注销账号': 'Delete account', '去挑一个主题 →': 'Pick a theme →', '暂时连不上服务器，请稍后再试。': 'Can’t reach the server right now. Please try again shortly.', '模式': 'Modes', '五种模式': 'Modes', '构建': 'Build', '合作': 'Partner', '登录': 'Sign in', '我的 ▾': 'Me ▾', '我的家': 'My home',
    '← 返回': '← Back', '返回上一页': 'Go back', '菜单': 'Menu', '主导航': 'Main', '城瘾首页': 'Chein home',
    '发布主题工作台': 'Theme creator console', '商家入驻与店铺后台': 'Merchant onboarding and shop console',
    '俱乐部与主理人后台': 'Clubs and hosts console', '我的订单中心': 'My orders', '账号与安全设置': 'Account and security',
    '退出登录': 'Sign out', '城瘾': 'Chein',
    '把城市变成一场真人解谜游戏。城市探索 · 3D & VR 互动 · 商家与俱乐部生态。': 'Turn the city into a real-world mystery game. City walks · web games · merchants and clubs.',
    '玩': 'Play', '联系与支持': 'Contact and support', '政策': 'Legal', '网站政策': 'Site policies',
    '联系我们与企业公示': 'Contact and company details', '客服与投诉举报': 'Support and complaints', '帮助与退款规则': 'Help and refund rules',
    '服务条款': 'Terms of service', '隐私政策': 'Privacy policy', '城市主题': 'City themes', '30 天通行证': '30-day pass',
    'IP 与玩法': 'IP and ways to play', '我们怎么运转': 'How we work', '合作与联系': 'Partner and contact',
    '工作台总览': 'Console overview', '我的订单与通行证': 'My orders and passes', '成为商家与店铺后台': 'Become a merchant · shop console',
    '成为俱乐部与主理人': 'Start a club · become a host', '个人资料与安全设置': 'Profile and security',

    // ── 登录 / 注册 / 重置 ──
    '登录 · 城瘾': 'Sign in · Chein', '欢迎回来': 'Welcome back', '一个账号，通用于官网、小程序与 App。': 'One account for the website, the mini-program and the app.', '登录后接入城瘾控制台': 'Sign in to Chein',
    '同一账号打通创作者地图工作台、实体门店入驻与核销后台、城市俱乐部主理人运营及个人订单中心。': 'One account covers the creator map console, shop onboarding and redemption, club hosting and your own orders.',
    'SIGN IN · 短信验证码登录': 'Sign in with a text code', '进入城瘾': 'Enter Chein',
    '输入手机号并获取 6 位验证码即可登录，未注册手机号请先': 'Enter your phone number and the 6-digit code to sign in. New here?',
    '创建账号': 'Create an account', '手机号': 'Phone number', '请输入 11 位手机号': '11-digit mobile number',
    '短信验证码': 'Text code', '6 位验证码': '6-digit code', '获取验证码': 'Send code', '立即登录 →': 'Sign in →',
    '登录即表示同意': 'By signing in you agree to the', '与': 'and', '· HTTPS 加密传输': '· sent over HTTPS',
    '忘记 / 重置密码': 'Forgot or reset password', '没有账号？去注册 →': 'No account? Register →',
    '请输入正确的 11 位手机号': 'Enter a valid 11-digit mobile number', '短信验证码已发送，请注意查收': 'Code sent. Check your messages.',
    '验证码发送失败，请稍后重试': 'Could not send the code. Try again shortly.', '请输入 6 位短信验证码': 'Enter the 6-digit code',
    '登录中...': 'Signing in…', '登录成功，正在带你回家...': 'Signed in. Taking you home…', '验证码错误或已过期': 'That code is wrong or has expired',
    '注册账号 · 城瘾': 'Register · Chein', '创建一个现实世界探索代号': 'Create your explorer name',
    '一次注册即可在官网、微信小程序与 iOS App 同步足迹、订单、主题创作与商家合作权限。': 'Register once and your footprints, orders and creator or merchant access sync across the website, the WeChat mini-program and the iOS app.',
    'REGISTER · 创建账号': 'Create an account', '创建城瘾账号': 'Create a Chein account',
    '填写手机号与验证码，30 秒完成注册并自动进入控制台。': 'Enter your phone number and code. It takes about 30 seconds.',
    '昵称（2–20 字）': 'Nickname (2–20 characters)', '给自己起个探索代号': 'Pick an explorer name',
    '设置密码（≥8 位，含字母与数字）': 'Password (8+ characters, letters and numbers)', '至少 8 位字母和数字组合': 'At least 8 letters and numbers',
    '我已阅读并同意': 'I have read and agree to the', '《服务条款》': 'Terms of service', '《隐私政策》': 'Privacy policy',
    '同意协议并注册 →': 'Agree and register →', '已有账号？前往登录 →': 'Have an account? Sign in →',
    '短信验证码已发送': 'Code sent', '发送失败': 'Could not send', '请先阅读并勾选协议': 'Please read and tick the agreement first',
    '昵称至少 2 个字': 'Nickname needs at least 2 characters', '密码需至少 8 位且同时包含字母与数字': 'Password needs 8+ characters with letters and numbers',
    '正在注册...': 'Registering…', '注册成功，正在进入控制台...': 'Registered. Taking you in…', '注册失败，请稍后重试': 'Registration failed. Try again shortly.',
    '重置密码 · 城瘾': 'Reset password · Chein', 'SECURITY · 密码找回': 'Password recovery', '重置账号密码': 'Reset your password',
    '通过绑定手机号接收短信验证码，设置新的登录密码。': 'Get a text code on your registered phone and set a new password.',
    '新密码（≥8 位，含字母与数字）': 'New password (8+ characters, letters and numbers)', '请输入新密码': 'New password',
    '确认重置密码': 'Reset password', '返回登录 →': 'Back to sign in →', '验证码已发送': 'Code sent', '请输入短信验证码': 'Enter the text code',
    '新密码至少 8 位，且需含字母和数字': 'New password needs 8+ characters with letters and numbers',
    '密码重置成功，即将跳转登录页...': 'Password reset. Taking you to sign in…', '重置失败': 'Reset failed',

    // ── 主题列表 / 主题详情 ──
    '游戏与城市主题 · 城瘾': 'Games and city themes · Chein', 'EXPLORE · 互动游戏与城市主题目录': 'Games and city themes', '游戏与城市主题': 'Games and city themes',
    '左侧自由切换浏览器原生 3D 互动游戏与真实城市探索主题。点主题看详情介绍，点游戏直接进入全屏舞台开玩。': 'Switch on the left between web games and real city themes. Open a theme to read about it; open a game to play it.',
    '全屏启动 3D 游戏舞台 →': 'Open the mini-games →', '30 天通行证 ¥39': '30-day pass ¥39', '搜索游戏、城市或主题...': 'Search games, cities or themes…',
    'TYPE · 类型切换': 'Type', '全部': 'All', '在线 3D & VR 游戏': 'Web games', '城市实景主题': 'City themes', 'CITY · 城市': 'City', '全部城市': 'All cities',
    '上海': 'Shanghai', '杭州': 'Hangzhou', '南京': 'Nanjing', '天津': 'Tianjin', '西安': 'Xi’an', '厦门': 'Xiamen',
    'FORMAT · 玩法形态': 'Format', '全部形态': 'All formats', '单节点玩法': 'Single point', '剧情包': 'Story pack', '店铺 IP 包': 'Shop IP pack', '店铺IP包': 'Shop IP pack',
    '加载更多': 'Load more', '暂无匹配项，试试切换左侧「全部」或清空搜索词。': 'Nothing matches. Try “All” on the left, or clear the search.',
    '灵活时长': 'Flexible length', '1-4人': '1–4 players', '真实城市节点探索体验，含线上线索与打卡任务。': 'An on-site city route with online clues and check-in tasks.',
    '主题详情 · 城瘾': 'Theme · Chein', '面包屑导航': 'Breadcrumb', '探索': 'Explore', '主题商城': 'Themes', '任务档案': 'Mission file',
    '正在加载主题任务档案...': 'Loading the mission file…', '约 60-180 分钟': 'About 60–180 minutes', '▶ 试听任务简报': '▶ Hear the briefing', '■ 停止简报': '■ Stop',
    '围绕真实城市地点设计的主题路线，含线上剧情线索、实景打卡与商家联动节点。': 'A themed route built around real places, with online story clues, on-site check-ins and partner shops.',
    '当前浏览器暂不支持语音合成试听': 'This browser cannot play the spoken briefing', '已破译 ✓': 'Decoded ✓', '未找到该主题': 'Theme not found',
    '单次自玩票价': 'Single ticket', '通行证权益': 'Pass benefit',

    // ── 通行证 ──
    '30 天城市探索通行证 · 城瘾': '30-day city pass · Chein', 'MEMBERSHIP · 付费信息服务': 'Membership', '城瘾 30 天城市探索通行证': 'Chein 30-day city pass',
    '明码标价的平台信息与玩法通行服务。一次性直购 30 天有效，绝不默认勾选或自动续费。': 'Clearly priced access to the platform’s themes. A single purchase lasts 30 days. Nothing is pre-ticked and nothing renews by itself.',
    '/ 30 天直购 · 不自动续费': '/ 30 days · no auto-renewal',
    '玩 2 个主题单买 ¥59.8，开通 30 天通行证仅 ¥39，立省 ¥20.8。一次性直购，到期自动失效，无任何隐形扣费。': 'Two themes bought singly cost ¥59.8; the 30-day pass is ¥39, saving ¥20.8. One purchase, expires by itself, no hidden charges.',
    '30 天内畅玩平台自营城市探索主题与剧情包': 'Play the platform’s own city themes and story packs for 30 days',
    '解锁全部在线路线线索、GPS 节点打卡与数字图鉴': 'Unlocks all online route clues, GPS check-ins and the digital collection',
    '支持单人自玩或发起好友小队协作': 'Play alone or start a squad with friends', '不自动续费': 'No auto-renewal', '：开通起 30 个自然日内有效': ': valid for 30 calendar days from purchase',
    '立即开通 30 天通行证 ¥39': 'Get the 30-day pass · ¥39', '单次体验 · 自玩票': 'Single play', '按主题购买': 'Buy by theme', '/ 单主题': '/ per theme',
    '适合单次体验特定城市或特定 IP 路线，按单个主题明码标价购买。': 'For one visit to a particular city or IP route. Each theme is priced on its own page.',
    '解锁所选单个主题全部章节与路线任务': 'Unlocks every chapter and route task of the chosen theme', '支持线下实景打卡与商家联动节点体验': 'Includes on-site check-ins and partner shop points',
    '自由探索票在主题有效期内未使用可申请全额退': 'An unused Free Roam ticket can be refunded in full while the theme is valid', '俱乐部领队场次按场次时间单独结算': 'Club-led sessions are charged per session',
    '去挑选单次主题 →': 'Choose a theme →', '权益对照表': 'What you get', '服务项目': 'Item', '30 天通行证（¥39）': '30-day pass (¥39)', '单主题自玩票（¥29.9 起）': 'Single theme (from ¥29.9)',
    '平台自营主题库访问': 'Access to the platform’s themes', '30 天内不限次畅玩': 'Unlimited for 30 days', '仅限所购单个主题': 'The purchased theme only',
    '线上线索与实时位置打卡': 'Online clues and live location check-ins', '全部包含': 'All included', '仅限所购主题': 'Purchased theme only',
    '自动续费声明': 'Auto-renewal', '无自动续费（一次性直购）': 'None (single purchase)', '一次性购买': 'Single purchase', '有效期说明': 'Validity',
    '开通之日起 30 个自然日': '30 calendar days from purchase', '以主题详情页标注为准': 'As stated on the theme page', '退款规则': 'Refunds',
    '未核销前按《帮助中心》退款规则全额退；已核销/已开玩不支持退款': 'Full refund before redemption under the Help centre rules; none once redeemed or started',
    '购买与退款口径声明': 'Purchase and refund terms',
    '1. 本通行证由上海城瘾科技有限公司提供，支付前可清晰核对价格、有效期及服务范围。': '1. This pass is provided by Shanghai Chengyin Technology Co., Ltd. Price, validity and scope are shown before you pay.',
    '2. 退款遵循平台统一规则：未核销、未使用的订单支持在线申请全额退款；已核销或错过约定集合/有效时间不支持退款。详见': '2. Refunds follow the platform rules: unredeemed, unused orders can be refunded in full online; redeemed orders, or ones past their meeting or validity time, cannot. See',
    '《帮助中心 · 退款规则》': 'Help centre · Refund rules', '3. 如遇支付或权益异常，请通过': '3. If a payment or benefit goes wrong, use', '客服与投诉入口': 'Support and complaints', '提交工单。': 'to open a ticket.',

    // ── 我的家 ──
    '我的家 · 城瘾': 'My home · Chein', '欢迎回家，': 'Welcome home,', '玩家': 'player', '你的俱乐部、里程、徽章和常驻的城市，都收在这里。': 'Your club, miles, badges and home city are all kept here.',
    '我的城瘾': 'My Chein', '我的俱乐部': 'My club', '正在查看你加入的俱乐部': 'Looking up your club', '里程': 'Miles', '走过的路会从小程序和 App 同步过来': 'Distance walked syncs from the mini-program and the app',
    '徽章': 'Badges', '完成路线、点亮门店后自动获得': 'Earned by finishing routes and lighting shops', '家的位置': 'Home city', '在小程序或 App 里设置常驻城市后显示': 'Shown once you set a home city in the mini-program or app',
    '基础资料': 'Profile', '昵称': 'Nickname', '加载中...': 'Loading…', '绑定手机': 'Phone', '账号 ID': 'Account ID', '注册时间': 'Registered', '我的订单': 'My orders', '修改密码': 'Change password',
    '账号注销（合规通道）': 'Delete account', '注销前系统会校验是否存在未完成订单或资金结算，提交申请后进入冷静期，冷静期内可随时撤销。': 'Before deletion we check for open orders or pending settlements. After you apply there is a cooling-off period during which you can cancel.',
    '正在查询注销状态...': 'Checking status…', '1. 发起注销前校验': '1. Run the pre-check', '2. 确认申请注销': '2. Confirm deletion', '撤销注销申请': 'Cancel the deletion request',
    'PHYGITAL VAULT · 城市探索徽章展柜': 'Badge cabinet', '我的实景节点徽章': 'My city badges', '去解锁更多城市节点 →': 'Unlock more city points →', '可解锁': 'Available', '待解锁': 'Locked',
    'DANGER ZONE · 注销确认': 'Confirm deletion', '确认申请注销账号吗？': 'Delete this account?', '再想想': 'Not now', '确认提交注销': 'Yes, delete',
    '提交后账号将进入冷静期，冷静期内可随时撤销；注销完成后个人资料、未使用通行证及积分将不可恢复。': 'The account enters a cooling-off period and you can cancel during it. Once deleted, your profile, unused passes and points cannot be recovered.',
    '点进去看活动和成员': 'Open it to see events and members', '还没有加入俱乐部，去找一支同路的队伍': 'No club yet. Find a team going your way.', '城瘾玩家': 'Chein player', '已实名注册': 'Registered',
    '按你买过的主题计；步行里程从小程序和 App 同步': 'Counted from the themes you have bought; walking distance syncs from the mini-program and app',

    // ── 404 ──
    '404 · 坐标信号丢失 · 城瘾': '404 · Signal lost · Chein', '当前城市坐标信号未接入或页面已迁移。你可以返回首页，或按': 'This page is not connected or has moved. Go back home, or press',
    '快捷跳转任意频道。': 'to jump anywhere.', '返回探索首页': 'Back to home', '主题活动商城': 'Themes', '联系客服': 'Contact support',

    // ── 下单 / 支付 / 订单 ──
    '确认订单 · 城瘾': 'Checkout · Chein', '确认订单': 'Checkout', '下单进度': 'Progress', '01 · 核对商品与参与人': '01 · Check item and player', '02 · 微信扫码支付': '02 · Pay with WeChat', '03 · 获取任务密函': '03 · Get your mission pass',
    'CHECKOUT · 确认订单': 'Checkout', '确认订单信息': 'Confirm your order', '请核对商品价格与参与人联系信息。提交后将生成订单并进入微信 Native 扫码支付。': 'Check the price and the player’s contact details. Submitting creates the order and opens WeChat scan-to-pay.',
    '商品与价格明细': 'Item and price', '商品名称': 'Item', '服务形式': 'Format', '线上数字内容 + 线下节点打卡': 'Online content plus on-site check-ins', '单价': 'Price', '应付总额': 'Total',
    '参与人信息': 'Player details', '参与人姓名': 'Player name', '用于核销与活动联系': 'Used for redemption and contact', '联系手机号': 'Mobile number', '电子邮箱（可选，用于接收电子凭证）': 'Email (optional, for the receipt)',
    '提交订单并去支付': 'Place order and pay', '请填写参与人姓名': 'Enter the player’s name', '请输入正确的 11 位联系手机号': 'Enter a valid 11-digit mobile number', '正在创建订单...': 'Creating the order…',
    '城瘾 30 天城市探索通行证（不自动续费）': 'Chein 30-day city pass (no auto-renewal)', '《退款规则》': 'Refund rules',
    '订单支付 · 城瘾': 'Payment · Chein', '支付进度': 'Progress', '01 · 已确认订单': '01 · Order confirmed', 'PAYMENT · 微信扫码支付': 'Pay with WeChat', '等待扫码支付': 'Waiting for payment',
    '请使用微信“扫一扫”在': 'Scan with WeChat within', '内完成付款。未核销订单支持全额原路退款。': 'to pay. Unredeemed orders can be refunded in full to the original method.',
    '订单编号': 'Order number', '应付金额': 'Amount due', '正在生成支付二维码...': 'Generating the QR code…', '我已完成支付，刷新状态': 'I have paid. Refresh.', '前往订单中心': 'Go to my orders',
    '支付已确认！正在前往订单中心...': 'Payment confirmed. Taking you to your orders…', '订单当前仍为待支付状态，如刚完成付款请稍候再试。': 'The order still shows as unpaid. If you have just paid, try again in a moment.',
    '我的订单 · 城瘾': 'My orders · Chein', 'ORDERS · 交易与履约': 'Orders', '管理你的城市主题报名、通行证订单、继续支付与退款申请。': 'Your theme bookings and pass orders, with payment and refund requests.',
    '继续选购主题': 'Browse themes', '待支付': 'Unpaid', '待使用': 'Ready to use', '已完成': 'Done', '已取消': 'Cancelled', '正在加载订单...': 'Loading orders…', '正在查询订单...': 'Loading orders…',
    '任务密函电子凭证': 'Mission pass', 'MISSION PASS · 任务密函': 'Mission pass', '关闭': 'Close', '订单状态': 'Status', '支付金额': 'Paid', '下单时间': 'Ordered', '处理中': 'Processing',
    '申请取消并退款': 'Cancel and refund', '重新报名': 'Book again', '订单已取消': 'Order cancelled', '退款申请已提交，款项将原路退回': 'Refund requested. The money returns to the original payment method.', '操作失败': 'That did not work',

    // ── 其他 ──
    '。': '.',
    'd20 判定 · 城瘾': 'D20 roll · Chein', 'GAME · 判定': 'Game · roll', 'd20 判定': 'D20 roll', '城市任务里的一次掷骰——点击骰子,看命运怎么落点。': 'One roll inside a city task. Click the die and see where fate lands.', '← 返回应用列表': '← Back',
    '客服与投诉举报 · 城瘾': 'Support and complaints · Chein', '在线提交工单': 'Open a ticket', '提交工单': 'Submit', '问题类型': 'Type', '问题描述': 'Description',
    '城市俱乐部与主理人工作台': 'City clubs and hosts',
    '加入同城城市探索俱乐部与同好组队开玩，或在线成为主理人、创建并管理自己的俱乐部。': 'Join a city-walking club near you and play as a team, or become a host and run your own club.',
    '正在加载城市俱乐部...': 'Loading clubs…'
  };

  // 带数字或名字的句子
  var RX = [
    [/^订单 #(\S+)$/, 'Order #$1'], [/^(\d+) 分钟$/, '$1 min'], [/^(.+) · 城瘾$/, '$1 · Chein'], [/^主题 #(\S+)$/, 'Theme #$1'],
    [/^(\d+)\s*段故事$/, '$1 stories'], [/^任务代号 (\S+) 已激活$/, 'Mission name $1 activated']
  ];
  var CJK = /[一-鿿]/;
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];

  function tr(s) {
    var k = s.replace(/\s+/g, ' ').trim();
    if (!k || !CJK.test(k)) return null;
    if (Object.prototype.hasOwnProperty.call(D, k)) return D[k];
    for (var i = 0; i < RX.length; i++) if (RX[i][0].test(k)) return k.replace(RX[i][0], RX[i][1]);
    return null;
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { text(root); return; }
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT|IFRAME|CANVAS)$/.test(root.tagName) || root.hasAttribute('data-noi18n')) return;
    for (var a = 0; a < ATTRS.length; a++) {
      var v = root.getAttribute(ATTRS[a]);
      if (v) { var t = tr(v); if (t) root.setAttribute(ATTRS[a], t); }
    }
    if ((root.tagName === 'INPUT' && /^(button|submit)$/.test(root.type)) && root.value) { var tv = tr(root.value); if (tv) root.value = tv; }
    for (var c = root.firstChild; c; c = c.nextSibling) walk(c);
  }
  function text(n) {
    var t = tr(n.nodeValue);
    if (t === null) return;
    var lead = /^\s/.test(n.nodeValue) ? ' ' : '', tail = /\s$/.test(n.nodeValue) ? ' ' : '';
    var out = lead + t + tail;
    if (n.nodeValue !== out) n.nodeValue = out;
  }
  function run() {
    document.documentElement.lang = 'en';
    document.documentElement.classList.add('en');
    var tt = tr(document.title); if (tt) document.title = tt;
    walk(document.body);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'characterData') text(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) run(); else document.addEventListener('DOMContentLoaded', run);
})();
