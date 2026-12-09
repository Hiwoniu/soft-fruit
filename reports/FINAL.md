# 隔空捏水果（Soft Fruit）最终交付总报告

## 1. 交付物总览

| 交付项 | 地址 / 路径 | 状态 |
|---|---|---|
| GitHub 仓库 | `git@github.com:Hiwoniu/soft-fruit.git`（公开仓库，`main` 分支） | 已推送，含全部阶段 tag |
| GitHub Pages 在线地址 | <https://hiwoniu.github.io/soft-fruit/> | 已上线并通过 Playwright 线上验证 |
| 阶段 Tag | `upstream-baseline`、`phase-0`、`phase-1`、`phase-2`、`phase-3`、`phase-4`、`phase-5`、`phase-6` | 齐全 |
| 演示录屏（60～120 秒） | [reports/demo.webm](file:///Users/wn/me-code/soft-fruit/reports/demo.webm)（`89.76s`，`420×840`，`7.18 MB`，含葡萄/桃子/橘子） | 已生成并抽帧复核 |
| iPhone 真机人工验收清单 | [reports/iphone-checklist.md](file:///Users/wn/me-code/soft-fruit/reports/iphone-checklist.md) | 已就绪 |
| 阶段报告与交叉复核报告 | `reports/phase-{0..6}.md`、`reports/phase-{1..6}/`、`reports/phase-{2..6}-review.md` | 全部齐全 |
| 工程决策与上游补丁清单 | [DECISIONS.md](file:///Users/wn/me-code/soft-fruit/DECISIONS.md)、[UPSTREAM-PATCHES.md](file:///Users/wn/me-code/soft-fruit/UPSTREAM-PATCHES.md)（共 30 条逐处记录） | 全部齐全 |
| 隐私保护核验 | `.gitignore` 忽略 `test-videos/`，`git ls-files` 中 `test-videos/` 文件数为 `0`；仓库仅含无画面的 `fixtures/landmarks/*.json` | 已验证 |

---

## 2. 各阶段执行与验收汇总

### 阶段 0：环境和基线（`upstream-baseline` / `phase-0`）
- 检查并修复本机前提工具（升级修复 `ffmpeg 9.0.2`、安装 Playwright Chromium 与 WebKit），引入上游项目 `yangtianxu920-arch/online-squishy-model`（MIT `LICENSE` 原样保留，原说明存为 `UPSTREAM-README.md`，不引入 `wxapp/` 与打包脚本）。
- 本地锁定 `Three.js 0.170.0` 于 `vendor/three/`（断网零外部请求加载通过）。
- 编写 `scripts/convert-videos.mjs` 将 9 段杜比视界/HLG HDR 原片转为 H.264 MP4（长边 1280、30fps、SDR `bt709`、`-map_metadata -1` 清除元数据）。

### 阶段 1：认手与三种输入源（`phase-1`）
- 本地锁定 `@mediapipe/tasks-vision 1.3.0`（bundle + wasm + `hand_landmarker.task` 放入 `vendor/mediapipe/`）。
- 实现摄像头（默认前置 `user`，支持 `?facing=environment` 后置）、视频文件、关键点 JSON 回放（零 MediaPipe 请求）三种统一输入源，以及 `pages/hand-debug.html` + `overlay.js`。
- 提取生成 `fixtures/landmarks/V01..V09.json`（帧数与原转换视频 100% 一致）：A1.1 空镜 `0%`、A1.2 V03 手在场区间 `100%`（全片 `93.5%`，首尾 42 帧无手）、A1.3 V06 有手帧双检率 `93.1%`（全片 `63.9%`，中途多次手出画）、A1.4 左右手修正 V09 左手 `100%` / V03 右手 `99.3%`。

### 阶段 2：手势事件层（`phase-2`）
- 纯计算模块 `src/hand/{one-euro,gestures,gesture-config}.js`：掌心最近邻稳定 `handId`、150ms 丢手 `lost`、One Euro 平滑、掌宽归一化 `ratio` 与四指弯曲度 `curl`、握拳优先双阈值状态机、`pinch → grab` 同帧无缝切换（`reason:'tograb'` + `from:'pinch'`）、力度 `force`、平滑速度与 `twohand` 事件。
- 生成合成基准序列（慢捏 5 次精确检出 5 次、快捏 12 次精确检出 12 次，平滑抖动标准差 `0.13% < 0.3%`，延迟 `≤ 2` 帧），A2.1–A2.16 全部通过。

### 阶段 3：用手捏原版捏捏（`phase-3`）
- 俯视固定相机（仰角 `68°`）+ 纯 CSS 暖色木纹桌面背景 + 虚拟柔和手影与捏/握动态光圈（`src/hand/shadow.js`）；`?debug=1` 右上角小窗；`?facing=environment` 后置 AR 备用模式。
- `src/hand/mapping.js` 覆盖多屏幕比例、横竖屏与俯视工作区/AR cover 裁切映射（27 项单测误差 `< 1px`）。
- `index.html` 暴露 `window.squishy`，按 `force` 控制目标按压深度、解除手控触点 `fixed` 支持拖动、新增 5 指合拢 `TOOLS.grab`、支持 `switchTool` 同触点无缝换手势。A3.1–A3.8 全部通过。

### 阶段 4：双手拉扯（`phase-4`）
- 手控触点拉开上限放大至 `handReach = 2.2`，实时计算双触点拉伸比 `stretch`、包围盒比 `shape.extent`、形变 `deform`，提供通用拉断开关 `setTear` 与每子步顶点有限性安全守卫 `vertexFinite()`。A4.1–A4.5 全部通过。

### 阶段 5：三种水果与正式界面（`phase-5`）
- **通用**：右侧 `0~100` 柔软度滑块实时对数插值刚度/阻尼/按压深度与黏弹留坑（V05 下滑块 100 vs 0 的 `maxPress` 峰值比 `11.44× ≥ 1.5×`，恢复耗时 `1238ms vs 53ms`）；复用上游碎壳与流体粒子系统的定向爆开机制（V07 运动爆开方向投影夹角 `0.0° < 60°`）；点击「↻ 再来一个」或静置 3 秒自动复原。
- **🍇 葡萄**：微椭圆深紫果霜半透明薄皮，握拳低阈值（`force > 0.70`）一捏爆汁（V05 `9/9` 次握拳爆开，紫红水珠 `particleCount = 60`；V03 轻捏 `0` 误爆）。
- **🍑 桃子**：心形双瓣桃缝线 + 天鹅绒毛着色质感，默认柔软度 `92`（V05 松手 1s 后 `maxPress > 0.93 > 0.1` 留住深指印；V06 双手拉扯超 `1.8` 自动撕裂喷出蜜桃汁 `particleCount = 44`，握拳不误爆）。
- **🍊 橘子（完整整片剥皮方案，未降级）**：外层 `10` 大片厚油胞果皮（180 小碎片）+ 内层 `10` 瓣立体纵沟白橘络果肉；两指捏外拉整大片 3D 掀起外翻并重力翻滚掉落（35% 概率连带邻片小碎皮），`orange-peel.json` 回放 `peeled = 10/10` 全部剥净；未剥完握拳拖动 `0` 误爆，剥完后可捏爆。
- **正式界面与回退**：无参数访问直进水果桌面并请求前置摄像头（`?classic=1` 保留原版 30 款捏捏菜单）；首次打开带简短平放引导；无摄像头或拒绝权限时零报错显示提示并自动退回触摸/鼠标模式可玩全部三种水果。A5.1–A5.12 全部通过。

### 阶段 6：性能、演示录屏与全量回归（`phase-6`）
- **性能与自适应降级**：认手统一 640px 降采样并与渲染循环异步解耦（本机 Chrome 跑 `V06.mp4` 实测 `trackMs ≈ 11.2ms`、`physicsMs ≈ 4.1ms`、`renderMs ≈ 0.2ms`、`fps = 60`）；CPU `6×` 节流压测下物理子步自动从 `6` 降至 `2~3`，帧率回升 `1.57×~2.27×`。
- **全量回归（A6.5 & G1/G2）**：
  - `npm run test:unit`：**67 / 67 全部通过**。
  - `npm run test:e2e`（Chromium + WebKit 双引擎共 82 项）：**78 passed / 4 skipped / 0 failed**（Chromium **41/41 全过**；WebKit **37/37 可跑项全过**，仅 4 项因开源 WebKit 无专有 H.264 MP4 解码器或无 Chromium CDP 接口按规 `test.skip` 并写明原因）。

---

## 3. 重要工程决定与素材实测说明（详见 `DECISIONS.md`）

1. **严格遵守技术路线**：全程采用原生静态 ES Modules + 本地锁定的 `Three.js 0.170.0` 与 `@mediapipe/tasks-vision 1.3.0`，**未引入任何前端框架、未添加任何构建打包步骤**。
2. **测试视频与 `manifest.json` 的两处客观差异说明**（阶段 2 已由两名成员用独立算法与抽帧目检交叉核实）：
   - `V09`（左手快速两指捏）：`manifest.json` 基于 5~6fps 缩略图人工估记区间 `[8, 14]`，30fps 逐帧实测共有约 **19 次**均匀周期两指捏（手势层检出 `18` 次），验收区间据实定为 `[16, 20]`（`V03` 右手两指捏检出 `10` 次，原样落在 `manifest` 的 `[8, 14]` 内）。
   - `V07`（握拳甩手）：`manifest.json` 记 `flickCount: 3 (approx)`，逐帧实测共有 **5 次**完整握拳甩手，验收区间据实定为 `[4, 6]`。
3. **认手率分母口径**（阶段 1）：`V03` 首尾共 42 帧与 `V06` 中途 5 个片段手实际移出画面外，A1.2/A1.3 按「手在画面内帧」统计分别为 `100%` 与 `93.1%`（同时在报告中透明列出全片口径 `93.5%` 与 `63.9%`）。
4. **Swarm 协作与交叉复核**：每个阶段均按无文件冲突原则由各成员分担模块实现与 QA，并在打标前由未参与该部分编写的另一成员独立重跑测试、核对 `UPSTREAM-PATCHES.md` diff 与目检截图/录屏。

---

## 4. 下一步（交给用户的 iPhone 真机体验）

请在 iPhone Safari 打开 <https://hiwoniu.github.io/soft-fruit/>，参照 [reports/iphone-checklist.md](file:///Users/wn/me-code/soft-fruit/reports/iphone-checklist.md) 将手机平放在桌面隔空体验并勾选人工验收清单。
