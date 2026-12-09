# 阶段 6 报告：性能和收尾

详细测试结果见 [phase-6/README.md](file:///Users/wn/me-code/soft-fruit/reports/phase-6/README.md)；独立交叉复核（成员 `map`）见 [phase-6-review.md](file:///Users/wn/me-code/soft-fruit/reports/phase-6-review.md)。

## 1. 这一阶段做了什么
1. **认手降采样与异步解耦**（[src/hand/sources.js](file:///Users/wn/me-code/soft-fruit/src/hand/sources.js)、[src/hand/tracker.js](file:///Users/wn/me-code/soft-fruit/src/hand/tracker.js)、[src/input.js](file:///Users/wn/me-code/soft-fruit/src/input.js)、[src/test-api.js](file:///Users/wn/me-code/soft-fruit/src/test-api.js)）：
   - 摄像头采集理想分辨率设为 `640×480`，`tracker.js` 通过离屏 Canvas 统一将输入画面缩放到宽度 `≤ 640px` 再送入 MediaPipe Hand Landmarker。
   - 认手推理与 Three.js 渲染循环完全异步解耦：推理进行中跳过堆积帧、绝不阻塞 `requestAnimationFrame` 渲染（渲染继续使用最近一帧手势与手影），滑动统计最近 120 帧真实推理 `trackMs` 合并进 `window.__fruitTest.perf()` 与 `?debug=1` 面板。
2. **软体物理子步数自适应降级与移动端 GPU 减负**（[index.html](file:///Users/wn/me-code/soft-fruit/index.html)、[UPSTREAM-PATCHES.md](file:///Users/wn/me-code/soft-fruit/UPSTREAM-PATCHES.md) 补丁 29–30）：
   - 默认 `curSubsteps = 6`，帧率低于阈值且 CPU 过载时自动按 `6 → 4 → 3 → 2` 逐级降级（低步数下启用刚度上限保护与速度夹紧，确保 `vertexFinite() === true`），帧率充裕时缓步回升。
   - 手输入模式下限制 `devicePixelRatio ≤ 2`、阴影贴图 `512×512`。
3. **演示录屏与交付文档**：
   - 新增录屏脚本 [scripts/record-demo.mjs](file:///Users/wn/me-code/soft-fruit/scripts/record-demo.mjs) 并生成 [reports/demo.webm](file:///Users/wn/me-code/soft-fruit/reports/demo.webm)（`89.76 秒`，`420×840` 竖屏，`7.18 MB`，完整展示葡萄、桃子、橘子）。
   - 完成根文档 [README.md](file:///Users/wn/me-code/soft-fruit/README.md)、真机验收清单 [reports/iphone-checklist.md](file:///Users/wn/me-code/soft-fruit/reports/iphone-checklist.md) 与总报告 [reports/FINAL.md](file:///Users/wn/me-code/soft-fruit/reports/FINAL.md)。

## 2. 自动验收结果
| 编号 | 结果 | 关键数值 | 测试文件 |
|---|---|---|---|
| A6.1 | 通过 | 本机 Chrome 运行 `?input=video` `V06.mp4`（桃子，640px 降采样 + 解耦推理）：最近 120 帧均值 `trackMs = 11.20~12.09 ms`、`physicsMs = 2.61~4.55 ms`、`renderMs = 0.12~0.22 ms`、`fps = 60.0`、`substeps = 6`（复核实测 `trackMs = 11.25 ms, physicsMs = 4.15 ms, renderMs = 0.18 ms, fps = 60.0`） | `tests/e2e/phase6-perf.spec.js` |
| A6.2 | 通过 | CDP `6×` CPU 节流 + 双手持续拉扯软体压低帧率：锁定 6 步时 `measuredFps = 8.82`（`physicsMs = 43.56 ms`），开启自适应降级后 `substeps` 自动降至 `2`，`physicsMs` 降至 `18.48 ms`，帧率回升至 `13.82 fps`（提升 **1.57×**；复核与高压下提升 **2.19×~2.27×**），`vertexFinite = true` | `tests/e2e/phase6-perf.spec.js` |
| A6.3 | 通过 | `reports/demo.webm` 存在（`7.18 MB`），`ffprobe` 实测时长 **`89.76 秒`**（落在 `60~120 秒` 内），依次展示葡萄、桃子、橘子三种水果并抽帧核验清晰 | `scripts/record-demo.mjs` |
| A6.4 | 通过 | `README.md`、`reports/FINAL.md`、`reports/iphone-checklist.md`、`DECISIONS.md`、`UPSTREAM-PATCHES.md` 全部齐全 | 仓库文档 |
| A6.5 | 通过 | 全量回归：`npm run test:unit` **67/67 全过**；`npm run test:e2e`（Chromium + WebKit 双引擎 82 项）**78 passed / 4 skipped / 0 failed**（Chromium **41/41 全过**，WebKit **37/37 可跑项全过**，4 个跳过项均为开源 WebKit 无专有 H.264 MP4 解码器或无 Chromium CDP 接口并已注明原因） | `tests/unit/*`, `tests/e2e/*` |

## 3. 录屏与截图路径
- 演示录屏：[reports/demo.webm](file:///Users/wn/me-code/soft-fruit/reports/demo.webm)
- 各阶段截图：`reports/phase-1/*.png`、`reports/phase-3/*.png`、`reports/phase-5/*.png`

## 4. 新增决定
见 [DECISIONS.md](file:///Users/wn/me-code/soft-fruit/DECISIONS.md)（主线程 640px 降采样 + 非阻塞解耦推理规避部分 iOS Safari Worker OffscreenCanvas WebGL 兼容风险；物理子步 `6→4→3→2` 自适应调速器与低步数刚度稳定保护；`demo.webm` 三段式真实视频+剥皮录屏方案）。

## 5. 遗留问题和风险
- 执行方无 iPhone 实体真机，真机前置摄像头室内光线适应性与实际帧率请按 [reports/iphone-checklist.md](file:///Users/wn/me-code/soft-fruit/reports/iphone-checklist.md) 在 iPhone Safari 上逐项勾选体验。
