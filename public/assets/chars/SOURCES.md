# 角色与场景模型的来源

全部是 Quaternius（https://quaternius.com）的作品，CC0 1.0（公有领域，可商用，不要求署名）。
文件取自整理好的 GLB 合集 huggingface.co/datasets/codepawl/quaternius-glb（其 LICENSES.md 同样写明 CC0-1.0）。

| 文件 | 原名 | 所属素材包 | 用在 |
| --- | --- | --- | --- |
| cyborg.glb | Character | Cyberpunk Game Kit | 首页 AI 一屏的 AI 角色；构建页的角色之一 |
| drone.glb | Enemy_Flying | Cyberpunk Game Kit | AI 向导（飞在前面带路的那一只） |
| platform.glb | Platform_4x4 | Cyberpunk Game Kit | 首页 AI 一屏脚下那块悬浮平台 |
| lamp.glb | Light_Street_1 | Cyberpunk Game Kit | 平台上的路灯 |
| punk.glb | Smooth_Female_Alternative | Animated Women | 构建页可以换的角色 |
| mech.glb | Leela | Animated Mech Pack | 构建页可以换的角色 |
| robot.glb | Robot | Animated Robot | 构建页可以换的角色 |

## 背景和环境光

2026-12-01 起不再用照片：外滩夜景那两张（bund-plate.webp / bund-env.jpg，Poly Haven CC0）已删除。
环境反射改用 three 自带的 RoomEnvironment（一间中性的影棚），背后是暗的底色加雾（`src/site/aichar.js`）。
