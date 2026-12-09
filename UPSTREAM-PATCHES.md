# 对原版 index.html 的补丁记录

原版备份见 git 历史（阶段 0 提交）。所有补丁在代码里以 `[手输入补丁]` 注释标出。无 `input/toy/test/facing` 参数时页面行为与原版一致（G6），仅多了不可见的 `window.squishy` / 错误收集。

| # | 位置（大致） | 改动 | 原因 |
|---|---|---|---|
| 1 | `<style>` 开头 | 新增 `body.hand`（桌面渐变）、`body.hand.ar`、`#arVideo`、手模式隐藏 `#hint*`；手机端 `#tools button` 宽 74→64 | 手输入模式画面；工具栏多了一个按钮，窄屏要放得下 |
| 2 | `#tools` | 新增 `data-tool="grab"` 按钮（✊ 握） | 鼠标也能用新工具，方便手动对照 |
| 3 | `<body>` 开头 | 新增 `<video id="arVideo">` | AR 模式视频底层（由 src/input.js 挂流） |
| 4 | `sounds.js` 之前 | 新增早期脚本：收集 `console.error`/`error`/`unhandledrejection` 到 `window.__pageErrors` | `__fruitTest.errors()` |
| 5 | `TOOLS` | 新增 `TOOLS.grab`（r .17, maxDepth 1, rate 4.5, grip 1, spread .95, sink .46, fingers 5, reach 1.7） | 握工具，仿 pinch |
| 6 | `coarse` 之后 | 新增 `QS/HAND/AR` 常量、`handDrag` 标志、给 body 加 class | 区分手输入模式 |
| 7 | 托盘创建后 | AR 模式 `plate.visible=false` | 玩具叠在视频上 |
| 8 | `substep` 三处 `feel.fixed`（质心复位、塑性质心）+ `waxUpdate` 中一处 | 改为 `feel.fixed && !handDrag`；锚点弹簧在 `handDrag` 时为 0 | 手抓住时整团可被拖走（原版黏土固定在原地）；松手后恢复原行为 |
| 9 | `substep` 5.5 抓握 | 手触点：抓住阈值 0.85→0.4（阶段4复核后由0.55下调），力度降到 0.2 以下放开；手触点深度逼近速率×1.5 `held` | 手的力度会连续变化，需要可松开 |
| 10 | `syncMesh` | 计算并保存 `maxPress`（press 属性最大值） | `squishy.state().maxPress` |
| 11 | OrbitControls 创建处 | 手模式关闭旋转/缩放/平移/阻尼、minPolarAngle=0；新增 `handCam()` 固定俯视相机 | 固定相机 |
| 12 | `onDown` | 触点增加 `hand/force/tool` 字段；手触点不设 `touch.fixed`；手 grab 的 reach=cfg.reach；新增 `grab` 分支（`buildGrab`）；pinch 分支记 `touch.n` | 手控制、可拖动、握工具 |
| 13 | `onDown` 前 | 新增 `buildGrab / toolCfg / switchHandTool` | 握的手指布局；同一触点 pinch↔grab 保留锚点换手指 |
| 14 | `advance` | 手触点目标深度 = `force × maxDepth`（原速率逼近）；每帧更新 `handDrag` | 力度控制深度，鼠标不变 |
| 15 | `frame` | 记录物理/渲染耗时（PERF）、帧计数、调用 `onFrame` 回调 | `squishy.onFrame/perf` |
| 16 | `homeCam / enterToy` | 手模式调用 `handCam()`，跳过原版镜头微调和操作提示；`makeThumbs` 在手模式不执行 | 固定相机、直接进玩具 |
| 17 | 文件末尾 | 新增 `window.squishy`（ready/down/move/up/setForce/switchTool/state/placeAt/onFrame/loadToy/perf/errors/mode）；手模式直接进玩具（?toy，缺省 crisp）；动态 `import('./src/input.js')`（失败只 warn） | 阶段 3 接口 |
| 18 | `handCam` / `body.hand` / `resize` | 竖屏相机距离按水平视场算（托盘不被裁）；桌面背景改木纹 CSS 渐变 | 复核瑕疵 |
| 19 | `TOOLS.pinch/grab` | 新增 `handReach: 2.2`；`onDown/switchHandTool` 手触点 reach 用 handReach（鼠标仍 0.9）；grab 原 `reach` 键改名 handReach | 双手拉扯能把肉拉长一截 |
| 20 | `substep` 步骤 6 | 手触点存在时（`handActive`）顶点速度夹紧到 40，NaN/Infinity 速度清零 | 双手拉扯防爆 |
| 21 | `advance` 末尾 + 新增 `guardVertices/updateStretch/heldCenter/ST` | 每帧：顶点出现 NaN/越界(|x|>30)回滚到上一帧好状态（`guardCount`）；计算 stretch（两个手触点被攥住的顶点中心距 / 两者都攥住那一刻的距离，无则 1）；拉断开关 | A4 |
| 22 | `squishy` | 新增 `setTear({enabled,threshold,onTear})`、`vertexFinite()`；`state()` 增 `stretch/tornCount/guardCount/deform`，touches 增 `anchorRest` | A4 |
| 23 | `squishy` | 新增 `fitSpan(px)`（相机 zoom 1~2，保持玩具屏幕位置；手松开 1.5s 后缓回）、`state().shape.extent`（包围盒对角线/原形）、`state().zoom` | 双手相距远时两手都够得着玩具；A4.3 判回原形 |
