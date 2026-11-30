# 视频来源

每一段只用在一个地方。所有视频都去掉了声音。

## 站主提供、来源和授权未确认（上线前必须逐条取得授权或换掉）

2026-11-28 站主从网上找来、放在 ~/Downloads 的片段。没有水印和字幕；按版面裁过画幅、去掉声音，正放接倒放做成循环。
**这些不是我们拍的，也没有授权记录。网站公开上线之前，每一段都要拿到拍摄者的许可，或者换回下面“已授权”的那一版（备份在 vendor/licensed-video/）。**

| 文件 | 用在 | 原文件（~/Downloads） | 画面 |
| --- | --- | --- | --- |
| build-how.mp4 | 构建 · 一张地图，四类人 | 02d71cf312717406f351afc8f5a7ed46.MP4 | 傍晚，几个人在观景台看城市 |
| build-games.mp4 | 构建 · 你的游戏也可以进城 | 36d96cc4060094a25d28ee24fa006ccd.MP4 | 火车窗边，两个人低头看手机 |
| build-spaces.mp4 | 构建 · 真实街区与建筑即舞台 | 265965a33375505dd94b9481192c9d48.MP4 | 香港街头，骑车的人 |
| build-ar.mp4 | 构建 · AI（箭头和全息店主叠在这条街上） | 5abc7953eba9c1c9b12a8d65fe756a42.MP4（11.6–14.1 秒，裁成 1230×528） | 香港雨夜的街口，霓虹招牌 |
| auth-street.mp4 | 登录、注册、找回密码页 | 3f925f098a7a7bde308535c806ac6b51.MP4 | 曼哈顿下城夜景 |

## 已授权（Mixkit Stock Video Free License，可商用，不要求署名）

| 文件 | 用在 | 原片 |
| --- | --- | --- |
| build-architecture.mp4 | 构建 · 多章节地理围栏引擎 | Hands of a person searching a map on his cell phone — mixkit.co/free-stock-video/hands-of-a-person-searching-a-map-on-his-cell-21605/ |
| build-merchant.mp4 | 目前没有用到（构建页那一段现在放的是 AI 角色转台），文件留着备用 | Mixkit 的授权版，原片见 vendor/licensed-video/ |
| build-labs.mp4 | 构建 · 线上游戏，是主题里的一关 | Friends on the street while using cell phones — mixkit.co/free-stock-video/friends-on-the-street-while-using-cell-phones-36036/ |

## 没有用的（站主同一批里的）

- Cyberpunk 2077 的游戏录像（3 段）：游戏画面，版权属于 CD Projekt。
- 带作者水印的（“NOMADIC” 的时代广场雨景、“YuanZhi-art” 的蓝色霓虹城）：不去别人的水印。
- 道顿堀格力高广告牌、几段动画风格的霓虹城：来源不明，且是别人的作品或商标。

## 2026-11-28 晚：撤下的

- 首页那扇窗里的时代广场（21e097cf….MP4 抽的 72 帧）：首页改成一镜到底以后不再用，帧已经移到 vendor/unused-scrub/nyc/，不随网站发布。

## 2026-11-29 上线版：全部换回有授权的片段

上线前检查时定的：公开发布的版本里不放没有授权记录的片段。站主找来的那几段（build-how / build-games / build-spaces /
auth-street / 原来的 build-ar）都移到了 `vendor/owner-clips/`，不随网站发布；拿到拍摄者的许可以后再放回来。
上面“站主提供”那张表说的是它们原来的位置。现在线上用的是：

| 文件 | 用在 | 原片（Mixkit Stock Video Free License，可商用，不要求署名） |
| --- | --- | --- |
| build-how.mp4 / build-games.mp4 / build-spaces.mp4 / auth-street.mp4 | 构建页三段、登录注册页 | 见 `vendor/licensed-video/SOURCES.md` |
| build-ar.mp4 | 构建 · AI（箭头和全息店主叠在这条街上） | Chinatown at night — mixkit.co/free-stock-video/chinatown-at-night-2011/（1.0–5.2 秒，裁成 1230×528，正放接倒放） |

## 2026-11-29 下午：换成电影感更强的城市镜头（都是 Mixkit 的授权片）

站主又给了 17 段上海、北京的城市镜头（~/Downloads，文件名是一串十六进制），说“尽量换成这样的高质量视频”。
那 17 段同样没有授权记录，没有放进网站；按它们的题材和质感，在 Mixkit 里找了同类的授权片换上。
每段都去了声音、压了饱和度（霓虹的洋红收掉）、正放接倒放。原片在 `vendor/licensed-video/*-source-mixkit-<编号>.mp4`。

| 文件 | 用在 | 原片（mixkit.co/free-stock-video/…） |
| --- | --- | --- |
| build-how.mp4 | 构建 · 一张地图，四类人 | shanghai-river-and-city-skyscrapers-20099 |
| build-games.mp4 | 构建 · 你的游戏也可以进城 | beijing-city-grand-avenue-at-night-39454 |
| build-architecture.mp4 | 构建 · 多章节地理围栏引擎 | shanghai-city-skyline-and-river-31042 |
| build-labs.mp4 | 构建 · 线上游戏，是主题里的一关 | shanghai-river-cityscape-at-night-31004 |
| auth-street.mp4 | 登录、注册、找回密码页 | shanghai-urban-landscape-at-night-30983 |

build-spaces.mp4（北京老街夜景）和 build-ar.mp4（唐人街夜景）没有动。

## 2026-11-29 傍晚：换成站主自己拍的片子

站主确认 ~/Downloads 里那 17 段上海、北京的城市镜头是他自己拍的（“yes this is my film”），可以直接用。
下面七处都换成了他的片子：去掉声音，结尾半秒叠化回开头做成循环（`scripts/video/loop-clip.sh`），颜色没有动。
原片在 `vendor/owner-film/`。上午换上的 Mixkit 片子不再用（原片还在 `vendor/licensed-video/`）。

| 文件 | 用在 | 原文件（~/Downloads） | 画面 |
| --- | --- | --- | --- |
| build-how.mp4 | 构建 · 一张地图，四类人 | a660db03….MP4 | 傍晚的外滩，游人望着陆家嘴 |
| build-games.mp4 | 构建 · 你的游戏也可以进城 | a09ac9c9….MP4 | 夜里，一个人举着手机拍车流 |
| build-architecture.mp4 | 构建 · 多章节地理围栏引擎 | 9b0088ef….MP4 | 夜里的高架路 |
| build-spaces.mp4 | 构建 · 真实街区与建筑即舞台 | 49a4551b….MP4 | 外白渡桥的钢梁后面是陆家嘴 |
| build-labs.mp4 | 构建 · 线上游戏，是主题里的一关 | 1c2c4ccc….MP4 | 黄昏的外滩 |
| build-ar.mp4 | 构建 · AI（箭头和全息店主叠在这条街上） | 291d876a….MP4（裁成 1230×528） | 外滩后面的街，尽头是东方明珠 |
| auth-street.mp4 | 登录、注册、找回密码页 | 8060a34e….MP4 | 逆光的江面和天际线 |

还没用上的 10 段：2df992cd、7b8ce293、7fd21fa1、31df311b、19552f19（竖）、83900d1c、b1f1bbb5、b4d2bcfb、dfdbb401（竖）、ec970e10。
之前那一批（61 段，来源不一）站主没有说是自己的，仍然不用（`vendor/owner-clips/`）。
