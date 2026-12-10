# STATUS

当前：**全部阶段（阶段 0 ～ 阶段 6）及「切换摄像头」增量需求已完成、全量回归通过并在 GitHub Pages 线上生效**

- 在线地址：<https://hiwoniu.github.io/soft-fruit/>
- 最终总报告：[reports/FINAL.md](file:///Users/wn/me-code/soft-fruit/reports/FINAL.md)
- iPhone 真机验收清单：[reports/iphone-checklist.md](file:///Users/wn/me-code/soft-fruit/reports/iphone-checklist.md)（已包含前后置切换核对项）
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

## 增量更新：正式界面「🔄 切换摄像头」按钮（已线上验证生效）

- **功能提交**：`1f77322`（右上角声音开关旁新增 `#fruit-cam-switch`「🔄 切换摄像头」按钮；仅摄像头模式且检出 `≥ 2` 个摄像头时显示；点击先停旧视频流再按 `{ exact: facingMode }` 重新 `getUserMedia`，无刷新同步切换 `user` 俯视桌面 / `environment` 后置 AR、`mirrored` 与 `mapping`；选择记入 `localStorage(soft_fruit_camera_facing)` 且 URL `?facing=` 优先；切换失败提示并自动回退原摄像头，零 `console.error`）。
- **本地全量回归**：`npm run test:unit` **71/71 全过**；`npm run test:e2e`（Chromium + WebKit 共 88 项）**84 passed / 4 skipped / 0 failed**。
- **GitHub Pages 线上验证**：已确认 <https://hiwoniu.github.io/soft-fruit/> 部署生效，`BASE_URL=https://hiwoniu.github.io/soft-fruit/ npx playwright test camera-switch.spec.js online-g5.spec.js smoke.spec.js`（Chromium + WebKit 双核）**12/12 全部通过**。
