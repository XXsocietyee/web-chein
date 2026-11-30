# The homepage city

Built from **manhattan-free-roam** — github.com/huangserva/manhattan-free-roam (the owner chose this project on 2026-11-27).

- Code: MIT (see LICENSE). Changed for chein.ink: an `?embed` mode in `src/main.js` (no start overlay, no pointer lock, no sound, night on, the host page scrubs the camera through the director's shots via `window.__embed`), and asset paths made relative.
- City data (`city.json`): from OpenStreetMap, ODbL 1.0 — © OpenStreetMap contributors.
- Landmark, car, pedestrian and tree models (`models/`): AI-generated with Tripo by the project's authors, CC BY 4.0. Credit: "3D models from manhattan-free-roam, generated with Tripo". The licence does not cover trademark or other rights in the real buildings they depict.
- Camera shots (`shots.json`): the project's `shots/trailer3.json`, MIT.

Full terms: ASSETS.md (copied from the project).
To rebuild: clone the project, re-apply the embed patch, `vite build --base ./`, copy `dist/` here.

## Trimmed for the website (2026-11-27)

Only the seven landmark models that the homepage's camera shots show are shipped here
(Empire State, Chrysler, Met Life Tower, New York Life, Madison Square Garden, One Vanderbilt, One Times Square).
The other 38 are kept, unbuilt, in `vendor/city-full-models/landmarks/` with the full manifest
(`manifest.full.json`). To restore them, move the files back and replace `manifest.json`.
Buildings without a model fall back to the project's ordinary generated towers.

## 一镜到底（2026-11-28）

`shots.json` 里第 10 个镜头换成了我们自己编的一条连续的镜头（“chein one take”）：从高空俯冲 → 绕帝国大厦 →
对准同一条大街往下落 → 贴着街面一直走到箱子跟前，中间没有剪辑。首页只用这一个镜头。原项目的其它镜头没有动。

## 一镜到底，接着往下（2026-11-28 晚）

这条镜头现在一直拍到首页结束：街面 → 斜穿第六大道走上东侧人行道（46 街和 47 街之间）→ 贴着店面往前走 →
拔起来升到楼顶之上 → 在高空垂直往下看，接回首页的地球。前 11 个关键帧没有改，只是时间压到了前 60%。

`src/chein.js`（我们写的，随 `?embed` 生效）加了这些：
- 夜里的薄雾（远处的楼融进空气里）和 150 米以上楼顶的红色航空障碍灯；
- “AI 那一层”，画在那一段人行道上：琥珀色的导航箭头、岔出去的第二条朱红色路线（剧情分支）、
  店门口的全息店主（模型是 Quaternius 的 CC0 角色 `/assets/chars/cyborg.glb`，会转向走近的人、会挥手）和门框标记；
- 天气：雨、雪、雾（空气变厚变色，雨丝和雪片落在镜头周围）；
- 首页通过 `window.__embed.ai / focus / weather` 控制，并从 `window.__embed.out` 读回几处的屏幕位置来摆字。
另外：店面橱窗在夜里原来亮得发白，调暗了（`src/shaders.js` 里 `inShop` 那一行）；箱子改成悬在路中间上方。
重新构建：`vendor/manhattan-free-roam-src` 里 `vite build --config vite.build.config.js`，把 `dist/assets` 和 `dist/index.html` 拷到这里
（开发时用 `vite --config vite.dev.config.js --port 4175`，`public/` 里是指回这里的软链接）。
