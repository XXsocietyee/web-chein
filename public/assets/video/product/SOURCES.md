# Product clips (silent loops)

8-second silent excerpts (1920 px, H.264 ≤3.5 Mbit/s) from 城瘾's own finished product films (上海城瘾科技有限公司, 2026-10; project folder `chein-video-production`).
`*-en` are cut from the English masters (`最终英文/`), `*-zh` from the Chinese masters (`06-最终中文/`), at the same moment.
Footage in those films is Pexels / Mixkit stock (licences allow use inside edited productions; the clips are not offered as stock).
Audio is removed: some films used temporary music or internal-review voices.

| file | film |
|---|---|
| create | 做自己的模板 chein-9 r11 (EN) / 主题与模板 r26 (ZH) |
| modules | 游戏模组 chein-5 r10 |
| collect | 成长与收藏 chein-8 r27 |
| library | 模板库 chein-5 r26 |
| weekend | 周末品牌片 chein-10 r10 |
| club | 城市玩法俱乐部 chein-6 r26 (EN) / r25 (ZH) |
| merchant | 商家玩法 chein-7 r38 (EN) / r37 (ZH) |
| roam | 城市漫游 chein-3 r11 |

## Where each clip is used (2026-12-01)

The on-screen text is burned in, so pages load `*-zh` by default and swap to `*-en` when the visitor picks English
(`data-en-src` / `data-en-poster`, swapped in `src/site/chrome.js`; `src/site/auth-bg.js` picks the file itself).

| clip | used on |
|---|---|
| create | 构建 · 给主题加上你自己的东西 (video); 合作 · 创作者 (poster as a still) |
| collect | 构建 · 玩家在每一站留下东西 |
| modules | 构建 · 用现成的玩法模组搭一关 |
| library | 构建 · 商家和俱乐部可以直接用模板 |
| weekend | 合作 · first screen, full-bleed |
| merchant | 合作 · 商家 |
| club | 合作 · 俱乐部 |
| roam | 登录 / 注册 / 找回密码 background |

## create-zh was re-cut on the branch (2026-12-01)

The `create-zh.mp4` first committed here (9.8 MB, from 主题与模板 r26) showed particle figures and the logo, not the editor that
`create-en.mp4` shows. It was replaced with the Chinese editor screen (“让主题更好玩 · D20 检定”) that sits at 5.7–8.0 s of
`modules-zh.mp4`, played forward then backward (4.6 s loop), and `create-zh.jpg` is a frame of it.
It is a stopgap: the proper fix is a fresh 8-second cut from the Chinese master at the same moment as the English one.

## stills/

| file | from |
|---|---|
| stills/club-fallback.jpg | `weekend-en.mp4` at 4.5 s, cropped to the two players (no on-screen text) — the cover for a club that has no image of its own (`clubs.html`) |
