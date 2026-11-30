# 合作页背景：悬在云海上的城

`hk-central-night.webp` 来自一张真实的照片：

- **View of Central and Sheung Wan from Kowloon Public Pier at night (2)**，Alexkom000 摄于 2024-12-27
- Wikimedia Commons：https://commons.wikimedia.org/wiki/File:2024-12-27_View_of_Central_and_Sheung_Wan_from_Kowloon_Public_Pier_at_night_2.jpg
- 许可：CC BY 4.0（https://creativecommons.org/licenses/by/4.0/）——可商用，须署名并说明做过修改。页面右下角有署名和链接。

做过的修改（`scripts/sky/cut-skyline.py`，原片在 `vendor/sky-source/`）：抹掉天上的一道飞机灯迹；减掉照片自己的天空亮度，
让它变成“黑底上的光”；裁到天际线到水边这一条；四边淡出；塔尖上一处洋红色的灯改成暖白（网站不用粉紫）；压成 4096×2048。
岛下面的岩体、云海、落下去的水雾都是页面里的着色器现画的（`src/site/skyfloat.js`），不是照片的一部分。
这张照片全站只用在这一处。
