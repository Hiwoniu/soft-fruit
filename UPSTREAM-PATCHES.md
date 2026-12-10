# 对原版 index.html 的补丁记录

原版备份见 git 历史（阶段 0 提交）。所有补丁在代码里以 `[手输入补丁]` 或 `[阶段5]` 注释标出。阶段 5 起无参数默认进入俯视水果桌面模式（默认 `grape`），`?classic=1` 完整保留原版 30 捏捏首页菜单（G6）。

| # | 位置（大致） | 改动 | 原因 |
|---|---|---|---|
| 1 | `<style>` 开头 | 新增 `body.hand`（桌面渐变）、`body.hand.ar`、`#arVideo`、手模式隐藏 `#hint*`；手机端 `#tools button` 宽 74→64 | 手输入模式画面；工具栏多了一个按钮，窄屏要放得下 |
| 2 | `#tools` | 新增 `data-tool="grab"` 按钮（✊ 握） | 鼠标也能用新工具，方便手动对照 |
| 3 | `<body>` 开头 | 新增 `<video id="arVideo">` | AR 模式视频底层（由 src/input.js 挂流） |
| 4 | `sounds.js` 之前 | 新增早期脚本：收集 `console.error`/`error`/`unhandledrejection` 到 `window.__pageErrors` | `__fruitTest.errors()` |
| 5 | `TOOLS` | 新增 `TOOLS.grab`（r .17, maxDepth 1, rate 4.5, grip 1, spread .95, sink .46, fingers 5, reach 1.7） | 握工具，仿 pinch |
| 6 | `coarse` 之后 | 新增 `QS/HAND/AR` 常量、`handDrag` 标志、给 body 加 class（阶段 5 改为 `HAND = !QS.has('classic')`） | 正式模式默认进水果，`?classic=1` 回原版菜单 |
| 7 | 托盘创建后 | AR 模式 `plate.visible=false` | 玩具叠在视频上 |
| 8 | `substep` 三处 `feel.fixed`（质心复位、塑性质心）+ `waxUpdate` 中一处 | 改为 `feel.fixed && !handDrag`；锚点弹簧在 `handDrag` 时为 0 | 手抓住时整团可被拖走（原版黏土固定在原地）；松手后恢复原行为 |
| 9 | `substep` 5.5 抓握 | 手触点：抓住阈值 0.85→0.4（阶段4复核后由0.55下调），力度降到 0.2 以下放开；手触点深度逼近速率×1.5；阶段5 按 `effMax = maxDepth × softDepthScale` 比例判断 | 降低攥住延迟；硬柔软度(0)下也能攥住拖动 |
| 10 | `syncMesh` | 计算并保存 `maxPress`（黏弹水果相对初始形状 `q0` 计算凹陷，爆开压扁态保底 `0.65`） | `squishy.state().maxPress` 与桃子留指印 A5.7 |
| 11 | OrbitControls 创建处 | 手模式关闭旋转/缩放/平移/阻尼、minPolarAngle=0；新增 `handCam()` 固定俯视相机 | 固定相机 |
| 12 | `onDown` / `onMove` / `onUp` | 触点增加 `hand/force/tool/startScreen/lastScreen/peelCand/peelLifting`；手触点及 `peelPlates` 水果的 pinch 不设 `touch.fixed`；`onUp` 触发已掀起果皮脱离 | 手控制、可拖动、橘子整片剥皮 |
| 13 | `onDown` 前 | 新增 `buildGrab / toolCfg / switchHandTool`；`aim(f)` 在 `softDepthScale>1` 时防指尖交叉并加深下陷 | 握的手指布局；pinch↔grab 换手指；高柔软度深按 |
| 14 | `advance` | 目标深度乘 `softDepthScale`；分流 `peelPlates` 到 `peelUpdate`；驱动 `juiceUpdate` 与 `fruitTick` | 柔软度控制深度、剥皮、爆浆粒子与 3s 自动复原 |
| 15 | `frame` | 记录物理/渲染耗时（PERF）、帧计数、调用 `onFrame` 回调 | `squishy.onFrame/perf` |
| 16 | `homeCam / enterToy` | 手模式调用 `handCam()`，跳过原版镜头微调和操作提示；`makeThumbs` 在手模式不执行 | 固定相机、直接进玩具 |
| 17 | 文件末尾 | 新增 `window.squishy` 及异步加载 `./src/fruits/index.js`（`registerFruits`）与 `./src/input.js`；默认玩具改为 `'grape'`（内置最小兜底防缺文件报错） | 阶段 3/5 接口与三种水果接入 |
| 18 | `handCam` / `body.hand` / `resize` | 竖屏相机距离按水平视场算（托盘不被裁）；桌面背景改木纹 CSS 渐变 | 复核瑕疵 |
| 19 | `TOOLS.pinch/grab` | 新增 `handReach: 2.2`；`onDown/switchHandTool` 手触点 reach 用 handReach（鼠标仍 0.9）；grab 原 `reach` 键改名 handReach | 双手拉扯能把肉拉长一截 |
| 20 | `substep` 步骤 6 | 手触点存在时（`handActive`）顶点速度夹紧到 40，NaN/Infinity 速度清零 | 双手拉扯防爆 |
| 21 | `advance` 末尾 + `guardVertices/updateStretch` | 每帧：顶点越界/NaN 回滚（`guardCount`）；计算 stretch；支持 `TOYS[toyName].tearThreshold`（桃子 1.8）触发 `triggerFruitTear` 撕口+喷桃汁 | A4 + 桃子双手拉断 A5.6 |
| 22 | `squishy` | 新增 `setTear({enabled,threshold,onTear})`、`vertexFinite()`；`state()` 增 `stretch/tornCount/guardCount/deform`，touches 增 `anchorRest` | A4 |
| 23 | `squishy` | 新增 `fitSpan(px)`（相机 zoom 1~2，手松开 1.5s 后缓回）、`state().shape.extent`、`state().zoom` | 双手相距远时两手都够得着玩具；A4.3 判回原形 |
| 24 | `geo.boundingSphere` | 半径 4→9 | 水果被拖到桌面边缘时射线仍能命中 |
| 25 | `substep` 步骤 6.8 + `applyFeel` + `calcSoftnessParams` | 新增 0~100 柔软度插值（`kShape/damp/vol/spread/gravity/softDepthScale`）与 SLS 黏弹记忆（`viscoK/viscoRelax/viscoCap`）；带壳水果内部果肉设不透明让外层半透明果皮正常透射折射 | A5.1 柔软度对比、A5.7 桃子松手 1s 留指印并缓慢回弹 |
| 26 | `FLUIDS` / `fluidProfile` | 新增 `FLUIDS.water`（低粘自由飞溅水滴，`mcIso:0.42` 让单滴也能被 Marching Cubes 提取成水珠），`fluidProfile` 加兜底 | 葡萄/橘子汁液飞溅粒子渲染 |
| 27 | `waxReset` / `shellUpdate` + `peel*` | 橘子（`peelPlates:10`）：不透明厚果皮；`pinch` 外拉超阈值整片 3D 掀起外翻跟随触点（35% 固定种子概率连带邻片 1~2 小碎片），松手或拉远受重力翻滚掉落，`peeled` 递增；`grab` 不剥皮 | A5.8 橘子整片剥皮、A5.4 握拳不误剥/误爆 |
| 28 | `squishy`（阶段 5 扩展） | 新增 `setSoftness/getSoftness/canBurst/burst/respawn`；鼠标用力长按葡萄 0.35s 也可爆开；爆开/撕开/剥完静置 3.0s 墙钟自动 `respawn()`；`state()` 补齐 `name/softness/peeled/peelTotal/fallenShards/totalShards/burst/burstDir/burstScreenDir/burstTotal/burstEvents/torn/particleCount` | A5.1–A5.12 |
| 29 | `renderer.setPixelRatio` / `key.shadow.mapSize` | 手输入模式 DPR 封顶 2（原版 3），阴影贴图 512×512（原版 2048×2048） | 阶段 6：减轻 iPhone 高分屏 GPU 与软渲染负担，保证稳定 ≥30fps |
| 30 | `GOV / PERF / governSubsteps / advance / squishy` | 新增物理子步数自适应调速器（`curSubsteps` 默认 6，帧率低于 `minFps` 自动逐级降为 `4 → 3 → 2`，充裕时回升；<4 步时加强刚度系数与速度夹紧防爆）；`PERF` 改用真实墙钟帧间隔 `rawDt` 统计 `fps` 与 `substeps`；暴露 `squishy.setPerfGovernor` / `getPerfGovernor` / `state().substeps` | 阶段 6（A6.1 / A6.2） |
| 31 | `AR / squishy.setMode` | `AR` 改为可变状态并优先读取 URL `?facing=`，未传时在摄像头模式下沿用 `localStorage` 的 `soft_fruit_camera_facing`；新增 `squishy.setMode('topdown' \| 'ar')` 无刷新动态切换俯视木桌托盘与后置 AR 透明背景 | 摄像头前后置无刷新切换需求 |
| 32 | `fruitScreenBounds / squishy.down / getBurstSpec / burst` | 新增 `fruitScreenBounds()` 计算水果屏幕半径，`squishy.down` 命中容差扩大到 `1.5×` 水果屏幕半径（握在附近即算抓住）；新增按水果分级爆开规格 `getBurstSpec()` 与 `BURST.progress`（0~1），未剥完橘子用力攥满 1s 带皮崩飞爆开、桃子等攥满 1.2s 爆开 | 真机握拳命中与分级攥爆修复 |
| 33 | `setRest / substep / qBase / vertStiff / restCX` | 新增塑性基准形状 `qBase`（让黏弹回弹以压扁/掰开/挤瘪后的基准为目标）、逐顶点刚度 `vertStiff`（支持西瓜外皮 3.2× 硬、红瓤 0.55× 软的差异化形变与邻边耦合）及双果偏移 `restCX`（左樱桃锚定 `-pairOffset` 且与 `shell` 蜡壳对齐） | Wave B（fruits-8）：西瓜皮硬瓤软、香蕉压扁与柠檬挤瘪持久化、双樱桃并排布局 |
| 34 | `FLUIDS.jelly` / `spawnJuiceSplash` | 新增浓稠软胶流体配置 `FLUIDS.jelly`；`spawnJuiceSplash` 支持 `append` 环形缓冲追加粒子、自定义 `mcR/mcIso` 及初速区间 | Wave B：香蕉果泥浓稠软胶块、草莓/西瓜连续挤汁与柠檬高压细水雾喷射 |
| 35 | `ADDON / clearFruitAddons / addonInitForToy` | 统一管理水果 3D 附属组件（草莓叶蒂 `calyxAddon`、西瓜 16 颗黑籽 `seedsAddon`、双樱桃连 Y 形绿梗 `cherryAddon`），每次 `loadToy` 切换前递归从 `scene` 移除并 `dispose()` 全部几何体/材质/贴图，`respawn` 原地复位 | Wave B（F8.6）：8 种水果高频循环切换零 3D 残留、零内存泄漏 |
| 36 | `calyxUpdate / oozeUpdate` | 草莓 3D 星形绿叶蒂实时贴合果顶皇冠法线，仅 `pinch`（且过滤出画 1 帧残影 `moveCount>=3`）外拉时摘下并受重力抛落盘面（`calyxRemoved`），`grab` 绝不误摘叶蒂；`oozeSpec`（草莓/西瓜）在 `grab` 达标力度时从指缝挤出果汁粒子并染色（`juiceSqueezed`） | Wave B（F8.1 / F8.3）：草莓拔蒂与挤汁、西瓜攥瓤出大量红汁 |
| 37 | `peelMode === 'strip' / squishy.peelAll / bananaSquashUpdate` | 香蕉 5 条纵向长果皮绕 `+Z` 果尾底部铰链从柄端向下外卷垂落；剥完自动切换至高柔软度 `peeledSoftness: 94`；新增 `squishy.peelAll()`；`squashSpec` 仅在剥完皮后允许 `grab` 将香蕉果肉塑性压扁成泥（`flattened`、`flatRatio`） | Wave B（F8.2）：香蕉逐条剥皮与剥后捏扁成泥 |
| 38 | `triggerFruitTear (splitHalves) / watermelonSeedsSync / lemonSquirtUpdate` | 西瓜（`splitHalves: true, tearThreshold: 1.45`）双手拉扯沿中线掰成 V 形左右两半，显露断口两侧 12 颗内层 3D 乌黑西瓜籽（`split`、`exposedSeeds`）；柠檬支持 `forceGate: 0.86` 高门槛抗压与 `squirtSpec` 沿手移动方向喷射黄水珠并逐次累积变瘪（`squirtCount/lastSquirtDir/lastSquirtScreenDir/squirtEvents/deflation`），永不爆开 | Wave B（F8.3 / F8.4）：西瓜掰两半露黑籽、柠檬定向喷水珠变瘪不爆 |
| 39 | `onDown / cherryPairUpdate / squishy.burst / placeAt / startup` | 双樱桃（`cherryPair: true`）支持左右两颗独立射线/容差命中、独立按压形变、`placeAt` 自动对齐未爆果、分步独立捏爆（先爆 1 颗绿梗不掉且 `burst=false`，两颗全爆后 `stemDropped=true` 绿梗脱落落桌并启动 3s 复原）；URL 启动参数兼容 `?toy=` 与 `?fruit=` 并补齐 8 水果内置兜底 | Wave B（F8.5）与 URL 参数兼容 |
