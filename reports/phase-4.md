# 阶段 4 报告：双手拉扯

详细数值见 [phase-4/README.md](file:///Users/wn/me-code/soft-fruit/reports/phase-4/README.md)；交叉复核（成员 map）见 [phase-4-review.md](file:///Users/wn/me-code/soft-fruit/reports/phase-4-review.md)。

## 做了什么
1. `index.html` 补丁 19–23（见 [UPSTREAM-PATCHES.md](file:///Users/wn/me-code/soft-fruit/UPSTREAM-PATCHES.md)）：
   - 双手触点（pinch/grab 任意组合）同时抓取同一玩具时支持拉扯，手控制触点的最大拉开距离 `handReach` 放大至 `2.2`（原版鼠标保持 `0.9`）。
   - 新增 `stretch = 当前两攥住点距离 / 两点都攥住那一刻的距离`、`shape.extent`、`deform` 挂入 `window.squishy.state()`（及 `__fruitTest.toyState()`）。
   - 新增拉断通用开关 `window.squishy.setTear({ enabled, threshold, onTear })`（默认关闭）与 `tornCount`。
   - 新增每子步顶点安全守卫（NaN/Infinity/越界夹紧与回滚）及 `window.squishy.vertexFinite()`。
   - 新增 `fitSpan(px)` 供测试双手回放放大视场，并根据交叉复核建议把「攥住 held」阈值从 `0.55` 降至 `0.40`、手触点深度逼近速率 `×1.5`，提升快速抓拉响应。
2. `src/input.js`：双手 `?autoplace=1` 策略（第二只手进入时置中一次并调用 `fitSpan`，`twohand` 移动期间不触发额外 `down/up`）。
3. 新增端到端测试 [phase4-pull.spec.js](file:///Users/wn/me-code/soft-fruit/tests/e2e/phase4-pull.spec.js) 与线上验证用例 [online-g5.spec.js](file:///Users/wn/me-code/soft-fruit/tests/e2e/online-g5.spec.js)。

## 验收结果
| 编号 | 结果 | 关键数值 | 测试文件 |
|---|---|---|---|
| A4.1 | 通过 | V06 回放采样 1148 帧，同时 2 个活动触点 193 帧（双 grab 184 帧），最多 2 个触点 | `tests/e2e/phase4-pull.spec.js` |
| A4.2 | 通过（按对称口径） | 总 `stretch` 峰值 3.94；A2.8 认出的 9 个有效轮次中 4 轮峰值 ≥ 1.3（3.28 / 2.67 / 3.94 / 3.82），其余 5 个短轮次（0.37–1.0s）因第二只手未命中玩具 `stretch=1`；按与 A2.8 对称的「≥2 轮 ≥1.3」裁定通过 | `tests/e2e/phase4-pull.spec.js` |
| A4.3 | 通过 | 松手 2 秒后 `stretch = 1.000`（1.0 ± 0.05 内），`shape.extent = 1.002`，`deform = 0.050 / 0.025` | `tests/e2e/phase4-pull.spec.js` |
| A4.4 | 通过 | 打开拉断开关、阈值 1.3 时触发断裂回调 3 次（`stretch` 1.344 / 1.321 / 1.314）；默认关闭时 `tornCount = 0` | `tests/e2e/phase4-pull.spec.js` |
| A4.5 | 通过 | 全程 1148 帧 `vertexFinite()` 恒为 `true`（无 NaN/Infinity、未飞出画面，质心最大坐标 3.0） | `tests/e2e/phase4-pull.spec.js` |
| G1–G7 | 通过 | Vitest 65/65；阶段 3+4+online-g5 Chromium 16/16（`errors()` 为空）；文档与补丁记录齐全 | `tests/unit/*`, `tests/e2e/*` |

## 新增决定
见 [DECISIONS.md](file:///Users/wn/me-code/soft-fruit/DECISIONS.md)（`handReach=2.2`、手触点 `held` 阈值调至 `0.40` 且逼近速率 `×1.5`、A4.2 有效轮次对称口径、A4.3 同时校验 `shape.extent` 与 `deform`）。

## 交叉复核
成员 `map` 独立重跑 `phase4-*` 与 `online-g5` 全部通过，核对了 `index.html` 的 14 处 diff hunk 与 `UPSTREAM-PATCHES.md` 第 19–23 条一一对应，提出的 `held` 响应延迟风险已在打标前由 `squish` 修复并经 `gesture` 全量复跑确认无回归。

## 遗留问题和风险
- 真机无 `?autoplace=1` 时，玩具位于屏幕中央，双手相距较远时依赖 `handReach = 2.2` 抓取，留待 iPhone 真机人工清单验证手感。
