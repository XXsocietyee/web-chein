# 样例数据（只在本机开发时用）

`teasers.fixture.json` 是 `teasers.json` 一条写满的例子，用来看“开场 / 人物 / 试听 / 徽章”几段的版式。
只有 `npm run dev` 时加 `?fixture` 才会读到（`/topic.html?id=9913101&fixture`），正式构建里没有这些文件。

- 文字：全部摘自《外滩回执》公开简介，没有新编的内容。徽章名是占位。
- `sample-narration.wav`：脚本合成的 12 秒提示音（不是配音），只为了让播放器和波形有东西可放。本仓库自有，无第三方素材。
- `sample-badge.svg`：手画的占位图形，本仓库自有。

## teasers.json 的写法

```json
{
  "9913101": {
    "opening": "不超过 120 字的第一幕",
    "characters": [{ "name": "名字", "role": "身份", "line": "一句台词" }],
    "narration": { "src": "/assets/….mp3", "seconds": 48 },
    "badge": { "name": "徽章名", "img": "/assets/….webp" }
  }
}
```

每一项都可以不写，写了哪项就出现哪一段。可选的英文：`openingEn`，人物的 `nameEn` / `roleEn` / `lineEn`，徽章的 `nameEn`。
`narration.peaks`（0–1 的数组）可以直接给出波形，不给就由页面读声音文件算出来。
