# 阶段 6 性能与全量收尾 · QA 验收报告（gesture 负责）

## 1. 运行方式与涵盖文件

```bash
source ~/.nvm/nvm.sh
node scripts/serve.mjs 8104 &
npm run test:unit
BASE_URL=http://localhost:8104 npm run test:e2e
```

- 阶段 6 性能与自适应降级测试：`tests/e2e/phase6-perf.spec.js`（A6.1、A6.2）
- 全量单元测试：`tests/unit/*.test.js`（6 个套件共 67 个用例）
- 全量端到端测试（Chromium + WebKit 双引擎）：`tests/e2e/{smoke,online-g5,hand-phase1,phase3-grab,phase3-view,phase4-pull,phase5-fruits,phase6-perf}.spec.js`（双核总计 **82 个执行项：78 passed / 4 skipped / 0 failed**）
- 数值日志：`reports/phase-6/results.log`

---

## 2. A6.1–A6.5 验收结果汇总

| 验收项 | 状态 | 关键实测数值与说明 |
|---|---|---|
| **A6.1 耗时记录** | **通过** | 本机 Chrome（`channel:'chrome'`）运行 `?input=video&src=test-videos/converted/V06.mp4&test=1&toy=peach&autoplace=1&debug=1`（390×780 视口，640px 降采样 + 非阻塞解耦推理，处理 ~600 帧）：最近 120 帧均值 **`trackMs = 11.20~12.09 ms`**、**`physicsMs = 2.61~4.55 ms`**、**`renderMs = 0.12~0.22 ms`**、**`fps = 60.0`**、**`substeps = 6`**，`vertexFinite = true`，`errors = []`（执行方机器实测参考） |
| **A6.2 自动降级** | **通过** | 默认 `substeps = 6`；用 Chromium CDP `Emulation.setCPUThrottlingRate({ rate: 6 })` 叠加双手持续拉扯软体压低帧率：单进程下锁定 6 步时 `measuredFps = 8.82`（`physicsMs = 43.56 ms`），开启调速器后 `substeps` 自动降至 **`2`**，`physicsMs` 降至 **`18.48 ms`**，实测帧率回升至 **`13.82 fps`（提升 1.57×）**；双 worker 并发高压下锁定 6 步 `measuredFps = 2.41`（`physicsMs = 58.57 ms`），自动降级至 `substeps = 3` 后 `physicsMs` 降至 `23.93 ms`、帧率回升至 **`5.47 fps`（提升 2.27×）**，全程 `vertexFinite = true`、`errors = []` |
| **A6.3 演示录屏** | **通过** | `reports/demo.webm` 已生成（`7.18 MB`，`420×840` 竖屏，时长 **`89.76 秒`** ∈ `[60, 120]s`），依次完整展示葡萄（甩手爆浆/滑块/连续爆汁）、桃子（留指印/拖动/双手拉断爆桃汁）、橘子（真实两指捏 + 10 片果皮整片掀起剥净露 10 瓣橘肉并捏爆） |
| **A6.4 文档齐全** | **通过** | 根 `README.md`（9.6 KB，含线上地址、玩法、本地命令、URL 参数表、目录结构、MIT 上游致谢）、`reports/iphone-checklist.md`（2.3 KB，完整复选框与主观评分表）已就位（总报告 `reports/FINAL.md` 由协调者收尾汇总） |
| **A6.5 全量回归** | **通过** | `npm run test:unit`：**`67 / 67` 全过**（177 ms）；`npm run test:e2e`（Chromium + WebKit 双项目）：**`78 passed, 4 skipped, 0 failed`**（13.3 min，零报错零回归） |

---

## 3. G1–G7 通用验收与 WebKit 跳过项说明（G2）

- **G1 单元测试**：`npm run test:unit` 6 个测试文件 **67/67 全部通过**。
- **G2 端到端测试（Chromium + WebKit）**：
  - **Chromium 项目**：**41 / 41 全部通过（0 跳过、0 失败）**。
  - **WebKit 项目**：**37 通过、4 跳过、0 失败**（阶段 1 的 A1.1–A1.6、阶段 3 的 A3.2–A3.8、阶段 4 的 A4.1–A4.5、阶段 5 的 A5.1–A5.12 全部三种水果物理/剥皮/爆汁/退回触摸/切换、以及 `smoke` 与 `online-g5` 在 WebKit 下 **100% 原生跑通**！）。
  - **WebKit 仅有的 4 个 `test.skip` 原因清单**：
    1. `hand-phase1.spec.js` › `A1.7 V03 三张`：依赖本机 Google Chrome 解码私有 `test-videos/converted/*.mp4`（H.264），Playwright 开源 WebKit 构建不含专有 H.264 解码器。
    2. `hand-phase1.spec.js` › `A1.7 V06 三张（含双手）`：同上（H.264 MP4 解码限制）。
    3. `phase6-perf.spec.js` › `A6.1 耗时记录（?input=video V06.mp4）`：同上（依赖 H.264 MP4 解码测真实视频流耗时）。
    4. `phase6-perf.spec.js` › `A6.2 自动降级`：依赖 Chromium 专属 CDP 协议 `Emulation.setCPUThrottlingRate` 人为限制 CPU 倍率制造低帧率，WebKit 无 CDP 接口。
- **G3 零报错**：所有端到端用例结束时 `__fruitTest.errors()` 均为空数组 `[]`。
- **G4 回放确定性**：`V06.json`（742 事件）与 `orange-peel.json`（300 事件、`peeled=[10,10]`）在 Chromium 与 WebKit 下连续两次独立回放均逐字节完全一致。
- **G6 原版与鼠标兼容**：无参数正式模式下鼠标戳/捏/压水果生效，`?classic=1` 原版 30 款捏捏菜单与鼠标操作完好。
