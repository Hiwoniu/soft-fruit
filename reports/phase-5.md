# 阶段 5 报告：三种水果（柔软度、爆开、葡萄、桃子、橘子、界面）

详细测试数据见 [phase-5/README.md](file:///Users/wn/me-code/soft-fruit/reports/phase-5/README.md)；独立交叉复核（成员 `hand`）见 [phase-5-review.md](file:///Users/wn/me-code/soft-fruit/reports/phase-5-review.md)；接口契约见 [phase-5/CONTRACT.md](file:///Users/wn/me-code/soft-fruit/reports/phase-5/CONTRACT.md)。

## 1. 这一阶段做了什么
1. **通用物理与三种水果引擎**（[index.html](file:///Users/wn/me-code/soft-fruit/index.html)、[UPSTREAM-PATCHES.md](file:///Users/wn/me-code/soft-fruit/UPSTREAM-PATCHES.md) 补丁 24–28）：
   - 柔软度滑块 `0~100` 实时对数插值 `kShape(950→160→22)`、`damp(14→30→340)`、`softDepthScale(0.15→0.85→1.15)` 与黏弹留坑（无需重载玩具）。
   - 通用与按水果开关的爆开机制：复用原版 `waxSt` 碎壳与 `SL` 流体粒子系统（新增 `FLUIDS.water` 水珠参数），屏幕速度通过水平面射线反投生成 3D `burstDir`，支持「↻ 再来一个」与静置 3 秒墙钟自动复原。
   - 桃子双手拉扯 `stretch >= 1.8` 自动撕裂开洞并向两侧喷出桃汁粒子。
   - **橘子整片剥皮（完整方案，未用降级）**：果皮分为 10 大片（180 小碎片），两指捏住外拉过阈值时整大片 3D 掀起外翻跟随触点（35% 固定种子概率连带邻片 1~2 小碎片），松手后重力翻滚掉落并露出底下 10 瓣分瓣果肉；全部剥完后解锁爆开。
2. **三种水果程序化三维造型与贴图**（`src/fruits/`：[index.js](file:///Users/wn/me-code/soft-fruit/src/fruits/index.js)、[grape.js](file:///Users/wn/me-code/soft-fruit/src/fruits/grape.js)、[peach.js](file:///Users/wn/me-code/soft-fruit/src/fruits/peach.js)、[orange.js](file:///Users/wn/me-code/soft-fruit/src/fruits/orange.js)，按葡萄→桃子→橘子顺序实现）。
3. **正式模式 UI、引导与无摄像头回退**（[src/ui.js](file:///Users/wn/me-code/soft-fruit/src/ui.js)、[src/input.js](file:///Users/wn/me-code/soft-fruit/src/input.js)、[src/bridge.js](file:///Users/wn/me-code/soft-fruit/src/bridge.js)、[src/test-api.js](file:///Users/wn/me-code/soft-fruit/src/test-api.js)）：无参数打开直接进入正式水果桌面并请求前置摄像头（`?classic=1` 保留原版 30 捏捏首页）；底部三水果切换、右侧竖向柔软度滑块、右上角再来一个与声音开关、首次简短引导；无摄像头或拒绝权限时零 `console.error` 退回触摸/鼠标模式并显示提示。

## 2. 自动验收结果
| 编号 | 结果 | 关键数值 | 测试文件 |
|---|---|---|---|
| A5.1 | 通过 | V05（桃子）：滑块 0 `maxPress` 峰值 `0.0874`（恢复 `53ms`）vs 滑块 100 峰值 `1.000`（峰值比 **11.44× ≥ 1.5×**，恢复 `1238ms`） | `tests/e2e/phase5-fruits.spec.js` |
| A5.2 | 通过 | V07（`?toy=grape&autoplace=1`）：触发爆开 **5 次**（每次 `burst: true`，与阶段 2 核实的 V07 5 次真实甩手一致） | `tests/e2e/phase5-fruits.spec.js` |
| A5.3 | 通过 | V07 5 次爆开：第 4 次手静止（`speed=0.027`）按规豁免；其余 4 次运动爆开屏幕投影与即时手速夹角均为 **0.0° < 60°** | `tests/e2e/phase5-fruits.spec.js` |
| A5.4 | 通过 | 桃子 V04/V05 `0/0` 次爆开；未剥完橘子 V04/V05 `0/0` 次爆开；葡萄 V03 轻捏 `0` 次爆开 | `tests/e2e/phase5-fruits.spec.js` |
| A5.5 | 通过 | V05（`?toy=grape`）：9 次握拳触发 **9/9 次**爆开，汁液粒子峰值 `particleCount = 60 > 0` | `tests/e2e/phase5-fruits.spec.js` |
| A5.6 | 通过 | V06（`?toy=peach`）：`stretch` 峰值 **7.196 ≥ 1.5**（复核 `3.283`），跨过 `1.8` 自动触发撕开 `2` 次（`particleCount = 44`） | `tests/e2e/phase5-fruits.spec.js` |
| A5.7 | 通过 | V05（`?toy=peach`，默认柔软度 92）：松手满 1 秒后 `maxPress = 0.934~1.000 > 0.1`（指印留得住） | `tests/e2e/phase5-fruits.spec.js` |
| A5.8 | 通过 | 完整整片剥皮方案（未降级）：合成两指捏外拉 `orange-peel.json` 早期 `peeled >= 1`，跑完 **`peeled = 10 / 10`**（脱落碎片 `180/180`） | `tests/e2e/phase5-fruits.spec.js` |
| A5.9 | 通过 | 点击「↻ 再来一个」立即复原；三种水果爆开/撕开/剥完静置 3 秒均自动回到初始状态 | `tests/e2e/phase5-fruits.spec.js` |
| A5.10 | 通过 | 三种水果来回切换 10 轮（30 次）：零报错，JS 堆预热后 `24.80MB → 24.80MB`（增长比 `1.000`） | `tests/e2e/phase5-fruits.spec.js` |
| A5.11 | 通过 | 12 张关键画面截图均已生成并由执行方与复核成员双重看图核验 | `tests/e2e/phase5-fruits.spec.js` |
| A5.12 | 通过 | 拒绝摄像头权限零报错，显示退回提示，鼠标可切换并按压拖动三种水果（`maxPress = 1.0`） | `tests/e2e/phase5-fruits.spec.js` |
| G1–G7 | 通过 | Vitest `67/67`；阶段 3+4+5+smoke+online-g5 Chromium `25/25` 全过，阶段 3/4 零回归；`errors()` 为空；两次回放 300 事件完全一致 | `tests/unit/*`, `tests/e2e/*` |

## 3. 截图路径（`reports/phase-5/`）
- 葡萄：`reports/phase-5/grape-1-intact.png`、`grape-2-pinch.png`、`grape-3-pull.png`、`grape-4-burst.png`
- 桃子：`reports/phase-5/peach-1-intact.png`、`peach-2-pinch.png`、`peach-3-pull.png`、`peach-4-burst.png`
- 橘子：`reports/phase-5/orange-1-intact.png`、`orange-2-pinch.png`、`orange-3-peel.png`、`orange-4-burst.png`

## 4. 新增决定
见 [DECISIONS.md](file:///Users/wn/me-code/soft-fruit/DECISIONS.md)（正式模式无参数直进水果桌面与 `?classic=1` 经典菜单分流、柔软度对数插值与黏弹留坑、射线反投水平面计算 `burstDir`、橘子 10 大片整片掀起剥皮与 `orange-peel.json` 合成数据）。

## 5. 遗留问题和风险
- iPhone 真机帧率、自适应物理子步降级、演示录屏 `reports/demo.webm`、WebKit 回归及人工验收清单在阶段 6 收尾完成。
