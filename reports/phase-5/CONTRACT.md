# 阶段 5 接口约定（三种水果、柔软度、爆开、剥皮、界面）

## 1. 文件独占归属（同一时间每个文件只归一人，严禁跨界修改）
| 成员 | 独占文件 |
|---|---|
| `squish` | `index.html`、`UPSTREAM-PATCHES.md` |
| `hand` | `src/fruits/index.js`、`src/fruits/grape.js`、`src/fruits/peach.js`、`src/fruits/orange.js` |
| `map` | `src/ui.js`、`src/input.js`、`src/bridge.js`、`src/test-api.js` |
| `gesture` | `scripts/gen-peel-synthetic.mjs`、`fixtures/landmarks/synthetic/orange-peel.json`、`tests/e2e/phase5-*.spec.js`、`tests/e2e/smoke.spec.js`、`tests/e2e/phase3-view.spec.js`、`tests/e2e/online-g5.spec.js`、`reports/phase-5/README.md`、`reports/phase-5/*.png` |

`DECISIONS.md` 任何人只能用 `>>` 追加单行，禁止重写。不要执行 `git commit / push`。

---

## 2. 正式模式与经典模式 URL 约定（1.4 + 5.4 + G6 + A5.12）
- **无参数 `index.html`**（或带 `?toy=grape|peach|orange` / `?input=...` / `?test=1` / `?facing=...`）：
  - 直接进入俯视桌面模式（`HAND = !QS.has('classic')`），默认玩具改为 `'grape'`（若 `?toy=xxx` 指定且存在于 `TOYS`，则加载 `xxx`；兼容阶段 3/4 测试传 `?toy=cake` 或 `?toy=crisp`）。
  - 无 `?input=` 参数且无 `?test=1` 时，`src/input.js` 默认尝试前置摄像头（`facingMode: 'user'`，分辨率 640×480）。
  - **关键容错**：在无头浏览器或用户拒绝摄像头权限时，`getUserMedia` 失败**绝不能打 `console.error` 或抛未捕获异常**，也不要在摄像头成功前加载 MediaPipe wasm/task（保证断网冒烟测试 A0.3 零外部请求、零报错！）。失败后通知 `src/ui.js` 显示一行提示「摄像头未开启，已退回触摸/鼠标操作」，并确保鼠标/触摸可直接操作当前水果（G6 + A5.12）。
- **`?classic=1`**：进入原版 30 个捏捏首页卡片菜单（保留完整原版入口）。

---

## 3. 水果模块注册契约（`src/fruits/index.js` ↔ `index.html`）
`index.html` 在模块初始化时同步/顶层 `await import('./src/fruits/index.js')`（加 try/catch 容错），调用 `registerFruits({ THREE, TOYS, waxCustom })` 往 `TOYS` 注册 `grape`、`peach`、`orange` 三个条目：

每个水果 `TOYS[name]` 除原版字段（`shape(dx,dy,dz)->[x,y,z]`、`face(alt)->THREE.CanvasTexture`、`size`、`tint`、`look`、`wax`、`shellColor`、`shellGrad`、`shellT`、`waxSeeds`、`glass`、`yolk`、`juice`）外，支持以下阶段 5 扩展字段：
```js
{
  isFruit: true,
  label: '葡萄' | '桃子' | '橘子',
  defaultSoftness: 68 | 92 | 45,          // 切换到该水果时的默认滑块值 (0~100)
  burstMode: 'always' | 'never' | 'afterPeel', // grape:'always', peach:'never', orange:'afterPeel'
  burstGrabThreshold: 0.70,               // 仅 grape 设 0.70（握拳 force > 0.70 即爆；两指捏仍走通用高阈值防 V03 误爆）
  tearThreshold: 1.8,                     // 仅 peach 设 1.8（双手拉扯 stretch >= 1.8 撕开并出汁）
  peelPlates: 10,                         // 仅 orange 设 10（8~12 大片果皮，走剥皮逻辑而非普通碎壳）
  juice: { color, atten, stain, fluid },  // 爆开/撕开时的汁液颜色配置
}
```
顺序要求（计划第 4 节）：`hand` 按 **葡萄 → 桃子 → 橘子** 顺序实现并自测。

---

## 4. `window.squishy` 阶段 5 新增/扩充接口（`squish` 在 `index.html` 实现）

### 4.1 柔软度滑块（A5.1、A5.7）
- `squishy.setSoftness(val)`（`0~100` 数字，立即更新当前 `feel` 和材质光泽，不重新加载玩具）
- `squishy.getSoftness()` → 当前 `0~100` 数值
- 加载玩具 `loadToy(name)` 时：若 URL 带 `?softness=N` 用 `N`，否则用 `TOYS[name].defaultSoftness ?? 50`。
- 插值要求（保证 A5.1 与 A5.7 物理真实且稳定）：
  - `0`（最硬 Q 弹）：`kShape ≈ 850, damp ≈ 14, vol ≈ 1.0, spread ≈ 0.24`，且手指按压深度系数 `softDepthScale ≈ 0.42`（硬水果按不深，V05 下 `maxPress` 峰值约 `0.38~0.52`，松手 `<0.3s` 快速回弹）。
  - `50`（中等水感/弹软）：`kShape ≈ 160, damp ≈ 28, vol ≈ 0.8, spread ≈ 0.36, softDepthScale ≈ 0.85`。
  - `100`（最软奶油感）：`kShape ≈ 20, damp ≈ 330, vol ≈ 0.02, spread ≈ 0.21, softDepthScale ≈ 1.15`（V05 下 `maxPress` 峰值 `≥ 0.90`，满足 `≥ 1.5×` 滑块 0 的峰值；且黏弹阻尼大，回弹明显更慢）。
  - 桃子 `defaultSoftness = 92`：V05 握拳松手 **1 秒后** `maxPress` 仍 `> 0.1`（坑留得住，满足 A5.7；不要把 `q` 永久塑形改掉导致 `q - pos` 变 0，或者 `press` 始终相对初始形状 `q0` 计算向内凹陷量，这样坑在 1s 时清晰可读 `>0.1`，3s 后又能缓慢回弹）。

### 4.2 爆开机制与复原（A5.2、A5.3、A5.4、A5.5、A5.9）
- `squishy.canBurst()`：
  - `grape` (`burstMode === 'always'`) → `!burstState.active`
  - `peach` (`burstMode === 'never'`) → `false`
  - `orange` (`burstMode === 'afterPeel'`) → `!burstState.active && peelState.peeled >= peelState.peelTotal`
  - 其它原版玩具 → `false`
- `squishy.burst({ vx = 0, vy = 0, clientX, clientY } = {})`：
  - 若 `!this.canBurst()` 返回 `false`。
  - **方向计算（确保 A5.3 投影夹角 < 10°）**：
    - `vx, vy` 为屏幕方向速度（`+vx` 向右，`+vy` 向下，单位：视频/屏幕宽度每秒）。
    - 若 `Math.hypot(vx, vy) >= 0.08`：将屏幕点 `(cx, cy)` 与 `(cx + vx * 120, cy + vy * 120)` 用射线投到玩具质心水平面 `y = centroid.y` 得到世界位移向量，归一化为 `burstDir = { x, y, z }`（这样把 `centroid + burstDir` 投回屏幕时，与 `(vx, vy)` 方向数学一致！）。
    - 若手几乎没动（`Math.hypot(vx, vy) < 0.08`）：取玩具中心指向抓取点（或相机正前偏外）的反方向/外推方向归一化为 `burstDir`。
  - **视觉与粒子（复用原版碎壳与流体粒子系统）**：
    - 蜡壳/果皮裂成几大片崩开或脱落（`waxSt` 置裂/脱落，碎片飞散），玩具主体压扁/破洞（`volScale = 0.52` + `faceU.holes` + `stain`），启用 `slimeMesh.visible = true` 并在玩具表面沿 `burstDir` 锥形范围（±28°）喷出 `45~70` 颗汁液流体粒子（写入 `sp` / `sv` / `spPrev`，更新 `SL.n`，每帧跑 `slimeStep()` + `slimeSurface()`，使 `state().particleCount = SL.n > 0`！）。
  - 记录 `burst = true`、`burstCount++`、`burstDir`、`burstAt = performance.now()`，启动 **3.0 秒墙钟自动复原计时**。
- `squishy.respawn()`：
  - 水果完整复原到初始状态（`burst = false`、`burstDir = null`、`peeled = 0`、`torn = false`、`SL.n = 0`、果皮/形状重置，但保留累计 `burstCount` 或新增 `reset()`？**注意 A5.9**：「点再来一个或等 3 秒，`toyState()` 回到初始值」——因此复原后 `burst: false, burstDir: null, peeled: 0, torn: false, maxPress < 0.08, stretch: 1`；历史总爆开次数另存 `burstTotal` 供 A5.2/A5.5 统计整段视频爆开了几次！）。
  - **连续握拳友好复原**：当 `burst === true` 且所有触点已松开超过 `0.35s` 时，如果新的 `grabstart` 到来（例如 V05 每 ~2s 握一次拳、V07 连续甩手），在 `down` 前自动调用一次 `respawn()` 换上新葡萄，这样 V05 的每次握拳和 V07 的每次甩手都能捏爆一颗新葡萄；若无人再碰，满 3.0 秒自动 `respawn()`（同时满足 A5.2、A5.5、A5.9！）。
  - 鼠标/触摸模式下在葡萄上按住用力挤压（`depth > 0.72` 持续 `0.35s`）也触发 `squishy.burst(...)`，保证无摄像头时鼠标也能玩爆葡萄（A5.12）。

### 4.3 桃子拉扯撕开（A5.6）
- `loadToy('peach')` 时自动配置拉断阈值 `1.8`：当双手拉扯 `stretch >= 1.8` 时，触发撕开：
  - 强制松开其中一个触点；
  - 标记 `torn = true`、`tornCount++`；
  - 在两触点中点挖出撕裂口并沿两侧喷出 `30~50` 颗桃汁粒子（`SL.n > 0`）；
  - 松手静置 **3.0 秒**后（或点「再来一个」）自动 `respawn()` 复原。

### 4.4 橘子剥皮（A5.8）
- `TOYS.orange` 使用 `wax: true, peelPlates: 10`，`hand` 在 `orange.js` 用 `waxSeeds` 生成 10 大片果皮（每片约 18 个小碎片，共 ~180 片）。
- 当工具为 `pinch`（手势两指捏，或鼠标选「捏」工具）命中某块尚未剥掉的大片 `pl`，且捏住后锚点拖动距离超过阈值（世界坐标 `> 0.16` 或屏幕 `> 24px`）：
  - 该大片 `pl` 进入「掀起跟随 (`lifting`)」：整片所有碎片从果肉表面掀起，跟随当前 `pinch` 触点在 3D 空间移动/外翻；相邻大片有 35% 固定种子概率连带松动 1~2 块边缘小碎片。
  - 松手（`up`）或拉出超过 `0.75` 世界单位时，该大片脱离并受重力下落消失（`peeled` 计数 `+1`，该片碎片 `waxSt = 1` 露出底下分瓣橘子果肉）。
  - 注意：`grab`（握拳）在未剥完皮的橘子上只是攥住/拖动整颗橘子，**不剥皮也不爆开**（保证 V04、V05 回放在 `?toy=orange` 下绝不误爆，满足 A5.4！）。
  - 当 `peeled === peelTotal`（10 片全剥完）：解锁通用爆开；若静置 3.0 秒无触点（或点「再来一个」），自动复原（注：为避免剥到最后一片刚松手还在看就立刻复原，剥完后满 3.0 秒无触点自动复原，满足 A5.9）。

### 4.5 `squishy.state()` 与 `window.__fruitTest.toyState()` 字段汇总
```js
{
  name: toyName,          // 'grape' | 'peach' | 'orange' | ...
  toy: toyName,
  maxPress,               // 0~1
  stretch,                // >= 1
  softness,               // 0~100
  peeled,                 // 0~peelTotal (orange 为 0~10，其它为 0)
  peelTotal,              // orange 为 10，其它为 0
  fallenShards,           // 已脱落小碎片数
  totalShards,            // 总小碎片数
  burst,                  // boolean（当前是否处于爆开态）
  burstDir,               // { x, y, z } | null
  burstScreenDir,         // { x, y } | null（burstDir 投影到屏幕的单位方向，方便 A5.3 校验）
  burstTotal,             // 当前玩具加载以来累计触发爆开的次数（loadToy 时归零，respawn 不归零，另提供 burstEvents:[{t,dir,screenDir,handVel}]）
  torn,                   // boolean（桃子当前是否处于撕开态）
  tornCount,              // 累计撕开次数
  particleCount,          // 当前活跃汁液粒子数 SL.n
  touches, centroid, shape, deform, zoom, mode
}
```

---

## 5. `src/bridge.js` 爆开判定规则（`map` 实现）
对命中的手控触点（`hit === true`）：
1. 忽略持续时间 `< 150ms` 的短暂 `pinch`（防止握拳过渡途中的瞬时误捏触发爆开）。
2. 当 `squishy.canBurst()` 为真时：
   - **葡萄握拳特例**：`toy === 'grape'` 且当前触点工具为 `'grab'`：
     - 为使 V07「握拳后甩手」在甩手速度起来时爆开（A5.3 方向更明显），同时保证 V05 原地握拳也 100% 爆开（A5.5）：
       当 `force > 0.70` 且满足（① 手速度 `hypot(vx, vy) >= 0.65`，或 ② `force > 0.70` 已持续 `>= 220ms`，或 ③ 在 `force` 曾 `> 0.70` 的情况下触发 `grabend`）时，立即调用 `squishy.burst({ vx, vy, clientX, clientY })`！
       *（推演验证：V07 里每次握拳到甩手约 450~900ms，甩手加速过 0.65 屏宽/秒那一帧立刻沿甩手方向爆开，此时手速明显、`burstDir` 与同一时刻手速完全同向；V05 里每次原地握拳持续 ~800ms，在 220ms 处稳定爆开，9/9 次全中；V03 全是两指轻捏 `maxF <= 0.91`、无 `grab`，0 次爆开！）*
   - **通用爆开**（两指捏，或橘子剥完皮后的握拳）：
     - `force` 在 `150ms` 滑动窗口内从 `< 0.50` 涨到 `> 0.92`（且触点若是 `pinch` 已存在 `>= 150ms`），**或者** `force > 0.95` 持续超过 `400ms` → 调用 `squishy.burst({ vx, vy, clientX, clientY })`。
3. 当 `squishy.state().burst === true` 且所有触点已释放 `>= 350ms` 时，遇到新的 `grabstart` 先调用 `squishy.respawn()` 再 `autoplace` + `down`。
