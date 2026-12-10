# STATUS

当前：**真机握拳分级攥爆优先修复已全量回归通过并在 GitHub Pages 线上生效；正在并行开发 5 种新水果（`fruits-8`：草莓、香蕉、西瓜、柠檬、樱桃）**

- 在线地址：<https://hiwoniu.github.io/soft-fruit/>
- 最终总报告：[reports/FINAL.md](file:///Users/wn/me-code/soft-fruit/reports/FINAL.md)
- iPhone 真机验收清单：[reports/iphone-checklist.md](file:///Users/wn/me-code/soft-fruit/reports/iphone-checklist.md)
- 演示录屏：[reports/demo.webm](file:///Users/wn/me-code/soft-fruit/reports/demo.webm)（`89.76s`，含葡萄、桃子、橘子）

## 阶段进度表

| 阶段 | 状态 | tag | 阶段报告 | 交叉复核 |
|---|---|---|---|---|
| 0 | 完成 | `upstream-baseline` / `phase-0` | `reports/phase-0.md` | 协调者核验 |
| 1 | 完成 | `phase-1` | `reports/phase-1.md` | `map` 独立复核 |
| 2 | 完成 | `phase-2` | `reports/phase-2.md` | `hand` (`reports/phase-2-review.md`) |
| 3 | 完成 | `phase-3` | `reports/phase-3.md` | `hand` (`reports/phase-3-review.md`) |
| 4 | 完成 | `phase-4` | `reports/phase-4.md` | `map` (`reports/phase-4-review.md`) |
| 5 | 完成 | `phase-5` | `reports/phase-5.md` | `hand` (`reports/phase-5-review.md`) |
| 6 | 完成 | `phase-6` | `reports/phase-6.md` | `map` (`reports/phase-6-review.md`) |

## 增量更新记录

1. **正式界面「🔄 切换摄像头」按钮（已线上生效）**：提交 `1f77322`，双摄像头下无刷新热切换前置俯视/后置 AR，`localStorage` 记忆、URL `?facing=` 优先、失败自动回退。
2. **【优先】真机五指合拢握拳分级攥爆修复（已线上生效）**：
   - 提交 `3b8537e`：重标定 `grab` 力度映射（`grabLo=0.55, grabHi=0.82` + 五指指尖聚拢弯曲补偿，正常握拳即达 `≥ 0.90 ~ 1.0`）；
   - 命中容差扩大到 **`1.5×` 水果屏幕半径**（手影光圈同步放大，握在附近即算抓住，移动中也可补抓）；
   - 手影光圈外圈新增随爆开进度动态填满的 **SVG 环形进度条**（填满即爆）；
   - 按水果分级攥爆：葡萄最易（`force > 0.60` 持续 `300ms` 即爆），未剥皮橘子用力攥满 `1 秒` 带皮崩飞爆开（剥完 `350ms`），桃子需攥更久更狠（`force > 0.75` 持续 `1.2 秒`）；
   - `?debug=1` 实时显示 `ratio / curl / force / hit / burstProg`；
   - 全量回归：Vitest `71/71` 全过，Playwright Chromium + WebKit `84 passed / 4 skipped / 0 failed`；GitHub Pages 线上核验 `3/3` 全过。
3. **进行中：新增 5 种特色水果（`fruits-8`）**：🍓 草莓、🍌 香蕉、🍉 西瓜（三角瓣）、🍋 柠檬（只喷汁不爆）、🍒 樱桃（双颗连梗）及 8 水果横向滑动栏正在并行开发中。
