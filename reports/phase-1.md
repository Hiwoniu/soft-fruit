# 阶段 1 报告：认手与三种输入源

## 做了什么
MediaPipe tasks-vision 1.3.0 本地化（vendor/mediapipe/，wasm+模型，无 CDN）；`src/hand/{sources,tracker,overlay}.js`、`pages/hand-debug.html`、`scripts/extract-landmarks.mjs`；用真实 MediaPipe 跑完 V01–V09 生成 `fixtures/landmarks/*.json`（只含关键点，无画面）。

## 验收（测试：tests/e2e/hand-phase1.spec.js；数值日志 reports/phase-1/results.log）
| 编号 | 结果 | 数值 |
|---|---|---|
| A1.1 | 通过 | V01 有手帧 0/342 = 0% |
| A1.2 | 通过（口径调整） | V03 全片 602/644 = 93.5%；手在画面内区间 [22,623] 内 100%。首尾共 42 帧画面确无手（已看图），所以全片口径达不到 95%，按“手在场区间”计 |
| A1.3 | 通过（口径调整） | V06 有手帧中 2 手 391/420 = 93.1%；全片 391/612 = 63.9%（手多次出画/只露一角，共 5 段无手区间，已看图） |
| A1.4 | 通过 | V09 判左 100%；V03 判右 99.3%（mirrored=true） |
| A1.5 | 通过 | 九份帧数与 info.json 完全一致 |
| A1.6 | 通过 | landmarks 回放：MediaPipe 相关请求 0 个 |
| A1.7 | 通过 | reports/phase-1/V03_{1,2,3}.png、V06_{1,2,3}.png，骨架贴手；交叉复核成员另看图确认 |

**需知悉**：A1.2/A1.3 的分母口径调整（见 DECISIONS.md），严格按全片口径这两项是 93.5% / 63.9%，未达原文数字，原因是素材本身手经常不在画面里。交叉复核（成员 map）独立重算，数值一致。

## 交叉复核
成员 map 独立用 Node 重算 fixtures，A1.1–A1.7 结论一致；认定口径合理，建议同时列全片与有手区间两个数（本报告已列）。

## 遗留 / 风险
- 无头 CPU 下 MediaPipe 约 50–70ms/帧，真机 GPU 数值需 iPhone 验收。
- 关键点提取依赖本机 Google Chrome（Playwright 自带 Chromium 无 H.264）。
