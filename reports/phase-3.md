# 阶段 3 报告：用手捏原版捏捏

详细数值见 [phase-3/README.md](phase-3/README.md)；交叉复核（成员 hand）见 [phase-3-review.md](phase-3-review.md)；接口约定见 [phase-3/CONTRACT.md](phase-3/CONTRACT.md)。

## 做了什么
- `index.html` 最小补丁 18 条（UPSTREAM-PATCHES.md）：`window.squishy` 接口、手控制触点按 force 定深度、不设 fixed 可拖动、新增「握」工具 `grab`、pinch↔grab 同触点换工具、俯视固定相机（仰角 68°）、纯 CSS 木纹桌面、AR 备用模式（`?facing=environment`）。
- `src/input.js`、`src/bridge.js`、`src/hand/shadow.js`（虚拟手影/光圈）、`src/test-api.js`（`window.__fruitTest`）。

## 验收（Chromium 全量 e2e 22/22，vitest 65/65）
| 编号 | 结果 | 关键数值 |
|---|---|---|
| A3.1 | 通过 | mapping 27 个单测 |
| A3.2 | 通过 | V03 10/10 次 pinch 触点，maxPress 峰值 1.0（玩具用 cake；crisp 在 force=1 仅 ≈0.35，见 DECISIONS） |
| A3.3 | 通过 | V05 grab 5 指；depth-force 相关 0.764 |
| A3.4 | 通过 | V04 锚点方向夹角中位 1.4°；质心位移 3.8 |
| A3.5 | 通过（已按复核改严） | 松手满 2s 读数 ≤ max(0.05, 静置基线+0.02)；直接 API：pinch/grab 2s 后 0.0531/0.0530，基线 0.0535 |
| A3.6 | 通过 | 捏空 0 触点无报错 |
| A3.7 | 通过 | 截图 reports/phase-3/A3.7-*.png；默认无摄像头画面、俯视、手影、光圈；debug 有小窗；AR 不报错 |
| A3.8 / G6 | 通过 | 18 条补丁，复核成员 diff 核对 35 处 hunk 全覆盖；鼠标 maxPress 0.61 |
| G3 / G4 | 通过 | errors 为空；V06 两次回放 742 个事件逐字节一致 |

## 与计划的出入
- 为适配真实数据，gesture 把 pinch 的 force 映射改成 0.3~1（原映射对真实 ratio 恒≈0），已入 DECISIONS。
- WebKit 本阶段未跑（阶段 6 回归补）。

## 遗留 / 风险
- 手影视觉、手感都要 iPhone 实测。
- `?autoplace=1` 为测试用，每次抓取都 placeAt。
