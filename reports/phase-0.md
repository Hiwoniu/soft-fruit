# 阶段 0 报告：环境和基线

## 做了什么
引入原版捏捏（index.html、sounds.js、LICENSE，README→UPSTREAM-README.md），three.js 0.170.0 本地化到 vendor/three/，配好 Vitest + Playwright，写 scripts/convert-videos.mjs 并转换 9 段测试视频，tag `upstream-baseline`。

## A0.1 前提条件
- Node v24.14.1 / npm：满足
- git + SSH 推送 Hiwoniu/soft-fruit：满足
- ffmpeg：原先因 libx265.215 缺失无法运行，已用 `HOMEBREW_NO_AUTO_UPDATE=1 brew reinstall ffmpeg` 修复（9.0.2）：满足
- Playwright 1.65.2 + Chromium + WebKit：已 `npx playwright install chromium webkit`：满足
- test-videos/ 9 段视频 + manifest.json：满足

## 验收
| 编号 | 结果 | 说明 |
|---|---|---|
| A0.2 | 通过 | tests/e2e/smoke.spec.js：canvas#stage 像素方差 > 50，无 console 报错；线上见下 |
| A0.3 | 通过 | 同一测试拦截所有外部请求，外部请求数 0，页面正常 |
| A0.4 | 通过 | 9 段全部转换，见下表 |
| A0.5 | 通过 | `git ls-files` 无 test-videos/ 下文件（仅 plan/ 里的示例 manifest 文件名含该词） |
| G1 | 通过 | npm run test:unit 通过 |
| G2/G3 | 通过 | Chromium 2/2 通过，无报错（WebKit 见阶段 6 回归） |
| G6 | 通过 | 鼠标按压/拖动冒烟 |

### 转换结果（H.264 MP4，30fps，SDR bt709，元数据已清）
| 视频 | 分辨率 | 时长 | 帧数 |
|---|---|---|---|
| V01 | 1280x720 | 11.4s | 342 |
| V02 | 720x1280 | 23.9s | 717 |
| V03 | 720x1280 | 21.47s | 644 |
| V04 | 720x1280 | 11.57s | 347 |
| V05 | 720x1280 | 21.63s | 649 |
| V06 | 720x1280 | 20.4s | 612 |
| V07 | 720x1280 | 14.87s | 446 |
| V08 | 720x1280 | 12.17s | 365 |
| V09 | 720x1280 | 21.2s | 636 |

色彩：原片 HLG/bt2020，本机 ffmpeg 无 zscale，用 colorspace 过滤器转换，抽帧肉眼检查肤色、背景正常（见 DECISIONS.md）。

## 遗留
- WebKit 的 e2e 在后续阶段补跑。
- G5/A0.2 线上：BASE_URL=https://hiwoniu.github.io/soft-fruit/ 跑同一冒烟测试，2/2 通过。
