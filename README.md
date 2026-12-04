# 一秒三十格 · 暗潮灵能 Galgame

![V7 黑白漫画分镜，灵能者展开环绕牌阵](docs/manga-v7.jpg)

Josef0464 制作的《みむかゥわナイストライ》黑白漫画 MV，定稿 **V7**。全片 3 分 03.967 秒，5,519 帧，30 fps。原始 1080p 母版和 720p 分享版见 [V7 成片下载](https://github.com/q6666666q/psyker-manga-galgame-mv/releases/tag/v7)。

## 一键导出

需要 Node.js 22.15 或更新版本、Python 3.10 或更新版本，以及 `PATH` 中的 FFmpeg 和 FFprobe。用于定稿复现的版本为 Node.js 24.11.1、Playwright Core 1.64.1、Chromium Headless Shell 156.0.8078.4（构建 1248）和 FFmpeg 9.0.2（含 libx264）。

```sh
npm ci
npx playwright-core install chromium --only-shell
npm run render
```

从源码目录运行，输出 `render/full_v7_1080p.mp4` 和 `render/full_v7_720p.mp4`。全部画稿、字形、时间轴和最终混音随仓库提供。默认四路取帧，与母版一致。

想边改边看时，可运行 `python -m http.server 8000 --bind 127.0.0.1`，在浏览器访问 `http://127.0.0.1:8000/film/full/?frame=0`。`frame` 是从 0 起算的帧号，空格键可以播放和暂停。`npm run verify` 会遍历 5,519 帧，检查素材引用、对白越界、对白遮脸和定格。

## 这支片怎么做的

| 制作部分 | 定稿实现 |
| --- | --- |
| 原画 | 50 张漫画画稿加 2 张定格图，使用黑墨轮廓、网点和黑白分格。灵能、好感度和重点字用青蓝或粉色，负责引导视线。第 2 轮约 1:14 的环绕牌阵使用 V7 重绘的左手。画稿见 `film/img_full/`，构图记录见 `docs/FULL_ART_LIST.json`。 |
| 卡点 | `film/full/beats_full.json` 固定拍点、拍手、段落和音轨长度。`dialogue_full.json` 排 70 条唱词；字的入场时间、静止和退场随帧号计算。两次裂框各踩三次拍手，结尾留 9 帧纯黑。 |
| 动画 | `film/full/film_full.js` 编排漫画分格与切镜，`art_full.js` 处理画稿和牌，`motion_fx.js` 处理牌阵、聚光与碎框，`ui_full.js` 画恋爱游戏对话框、选择和好感度。Chromium 按帧调用同一份 Canvas 2D 合成。 |
| 声音 | 48 kHz、24-bit 立体声 WAV `audio/full_mix.wav` 锁定歌曲、音效和停顿。牌击、翻页和排字的声音跟画面对到同一时间轴。定稿响度为 −14.0 LUFS-I，真峰值为 −1.9 dBTP。 |
| 编码 | Chromium 以 JPEG 质量 95 取帧，FFmpeg 以 H.264 CRF 14 编码 1080p，再用 320 kb/s AAC 封装声音。720p 使用 Lanczos 缩放并保留同一 AAC 音轨。 |

## 原版文件校验

完整重渲与定稿的 5,519 个帧时间逐一对齐，AAC 音轨逐包一致。1080p 重渲画面的全片 SSIM 为 0.998197。重编码带来细微像素差异，需要逐字节一致时请下载 Release 中的原片。

| V7 成片 | SHA-256 |
| --- | --- |
| 1080p | `c81f89aa4f446acac5daba21ba547255cb7615f584f8cb102c98157a527be999` |
| 720p | `c3c955e1f0f301efb240103d4e8f0a5de9c339761f1ed134bbc31c810af811d6` |

## 署名与许可

画面和剪辑由 Josef0464 制作，工程代码采用 [MIT](LICENSE)。漫画分格源于 Lemo-Opuscar 的 `manga-panels`，本工程修改了项目的装载方式并沿用其取帧工具。 [Lemo-Opuscar by Lemomo (LemoLab)](https://github.com/lemomo-ai/lemo-opuscar) · [上游许可](template/LICENSE)

字体许可随 `film/full/fonts/` 内的字体提供。原曲《みむかｩわナイストライ》的词曲为ぬぬぬぬぬぬ…，主唱为初音未来，原曲相关素材获准在本项目 GitHub 仓库公开分发。画稿为非官方同人作品，《战锤40K：暗潮》及 UNO 相关标识和设定归各自权利人。 [官方 MV](https://www.youtube.com/watch?v=Ljr2wMSBHqU) · [原作者二次创作条款](https://nunununununununu.wixsite.com/memememememememe)
