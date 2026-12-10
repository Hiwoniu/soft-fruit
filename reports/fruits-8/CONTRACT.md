# 8 种水果扩展接口契约（Wave B：`fruits-8`）

## 1. 并行文件独占归属（同一文件同一时间只归一人，零冲突）

| Swarm 成员 | 独占负责文件 |
|---|---|
| `berry` | `src/fruits/strawberry.js`（🍓 草莓：表面金籽凹窝、3D 六叶绿叶蒂、偏软压汁留痕、两指捏拔蒂、1.2s 死攥爆） |
| `hand` | `src/fruits/banana.js`（🍌 香蕉：弯长五棱造型、5 条纵向长果皮 `peelMode:'strip'` 从顶往下成条剥、剥完极软握拳捏扁） |
| `melon` | `src/fruits/watermelon.js`（🍉 西瓜三角瓣：立体三角切瓣造型、绿白硬皮+鲜红软瓤 `vertexStiffness`、16 颗 3D 黑籽、攥瓤挤大量红汁、双手掰两半露黑籽） |
| `citrus` | `src/fruits/lemon.js`（🍋 柠檬：双端尖嘴油胞黄皮、极硬 `forceGate:0.86` 需接近 1 才挤动、朝手移动方向喷黄水珠、多次变瘪、绝不爆开） |
| `cherry` | `src/fruits/cherry.js`（🍒 樱桃：左右双颗小樱桃 + 3D 绿 Y 形连梗与小叶、可分别独立捏爆、单颗小快爆 `200ms`、两颗都爆后梗重力掉落） |
| `squish` | `index.html`、`UPSTREAM-PATCHES.md`（实现上述 5 种特色物理钩子并统一暴露到 `window.squishy.state()`） |
| `map` | `src/fruits/index.js`（注册全部 8 种水果）、`src/ui.js`（底部 8 水果可横向滑动胶囊切换栏）、`src/test-api.js`（透传新字段）、`reports/iphone-checklist.md`、`README.md` |
| `gesture` | `tests/e2e/fruits8.spec.js`（5 种新水果在 V03/V04/V05/V06/V07 下的特色验收与防误触）、`tests/e2e/online-g5.spec.js`（8 种水果线上加载校验）、`reports/fruits-8/README.md`、`reports/fruits-8/*.png` |

> 纪律：严禁跨界修改他人文件；严禁 `git commit / push`（由协调者统一验收复核后提交并打 `fruits-8` tag）；`DECISIONS.md` 只准用 `>>` 单行追加。

---

## 2. 8 种水果顺序、默认柔软度与分级攥爆表

`FRUIT_ORDER = ['grape', 'peach', 'orange', 'strawberry', 'banana', 'watermelon', 'lemon', 'cherry']`

| key | 图标与名称 | `defaultSoftness` | 爆开分级（遵循真机优先修复规则） | 专属特色机制 |
|---|---|---|---|---|
| `grape` | 🍇 葡萄 | `68` | 最易爆：`force > 0.60` 持续 `300ms` | 薄紫霜皮一捏定向爆汁 |
| `peach` | 🍑 桃子 | `92` | 攥更久更狠：`grab` `force > 0.75` 持续 `1200ms` | 极软黏弹留指印；双手 `stretch >= 1.8` 撕裂喷汁 |
| `orange` | 🍊 橘子 | `45` | 不用先剥完：`grab` `force > 0.60` 满 `1000ms` 带皮爆（剥完 `350ms`） | 10 大片厚橘皮两指捏外拉 3D 整片剥落露 10 瓣橘肉 |
| `strawberry` | 🍓 草莓 | `78` | 攥更久更狠：`grab` `force > 0.75` 持续 `1200ms` | 表面凹籽+3D 绿叶蒂；常规握拳压出红汁并留深压痕（不误爆）；**两指捏住叶蒂外拉把绿叶蒂拔掉**（`calyxRemoved`） |
| `banana` | 🍌 香蕉 | `52`（剥完自动 `94`） | 未剥完：`grab` `0.75 / 1250ms`；剥完后：`0.68 / 950ms` | 弯长条形；**两指捏从顶端往下沿长边一条条剥开 5 条果皮**（`peeled: 0..5, peelMode:'strip'`）；**剥完果肉极软，握拳即被捏扁成香蕉泥**（`flattened: true`） |
| `watermelon` | 🍉 西瓜 | `64` | 攥更久更狠：`grab` `force > 0.75` 持续 `1200ms` | **三角瓣外形**；**皮硬瓤软**（绿白皮刚度 `3.2×`、红瓤 `0.55×`）；**握拳攥瓤挤出大量红汁水**；**双手拉扯 `stretch >= 1.45` 掰成左右两半并露出 3D 黑籽**（`split: true, exposedSeeds >= 6`） |
| `lemon` | 🍋 柠檬 | `16` | **只喷汁不爆**（`burstMode: 'never'`） | **极硬**（`forceGate: 0.86`，`force` 接近 1 才挤得动）；**每次用力挤朝手移动方向喷出黄色小水珠**（`squirtCount++`）；**挤多次后体积收缩变瘪**（`deflation > 0`），绝不爆开 |
| `cherry` | 🍒 樱桃 | `74` | 同葡萄/更小更快：`force > 0.52` 持续 `200ms`（捏/握皆可） | **左右两颗小樱桃连在一根 3D 绿 Y 形果梗上，可分别捏**（`cherriesBurst: [b0, b1]`）；单颗一捏即爆；**两颗都爆后绿梗脱离重力掉落**（`stemDropped: true`） |

---

## 3. 各新水果模块导出规范（`src/fruits/<name>.js` ↔ `index.html`）

每个文件导出 `create<Name>Toy(THREE)`，返回 `TOYS.<name>` 配置对象。除既有字段外，新增标准声明式字段如下（由 `squish` 在 `index.html` 统一驱动）：

### 3.1 `strawberry.js` (`createStrawberryToy(THREE)`)
- `isFruit: true, label: '草莓', size: 0.90, defaultSoftness: 78`
- `burstMode: 'hard', burstMinForce: 0.75, burstHoldMs: 1200, burstAllowPinch: false`
- `oozeSpec: { minForce: 0.68, cooldownMs: 380, droplets: 28, stain: [0.86, 0.06, 0.14] }`（握拳 `force >= 0.68` 时压出鲜红草莓汁并留压痕染色，不爆开）
- `calyxAddon(THREE)`：返回 `{ group, crownDir: [0, 1, 0] }` —— 3D 六片翠绿星形萼片 + 短果蒂（`THREE.Group`，中心在原点，朝 `+Y`，半径约 `0.52`）。`index.html` 将其挂入 `scene`，未拔掉时每帧跟随草莓顶部皇冠顶点平移倾斜；当 `pinch` 触点在未拔蒂状态下拖动（`wPull > 0.12 || sPull > 16`）时触发拔蒂（`calyxRemoved = true`），叶蒂受重力抛飞掉落！`grab` 握拳绝不拔蒂。

### 3.2 `banana.js` (`createBananaToy(THREE)`)
- `isFruit: true, label: '香蕉', size: 1.05, defaultSoftness: 52, peeledSoftness: 94`
- 外形 `bananaShape(dx, dy, dz)`：在俯视桌面（相机从 `+Y/+Z` 俯视原点）下呈清晰**长条微弯弧形**（建议沿 `Z` 轴或微斜对角延伸，长度约 `2.0`、横截面半径约 `0.38` 带五棱圆角，顶端果柄在 `-Z/+Y` 屏幕上方，尾端在 `+Z` 屏幕下方）。
- `wax: true, peelPlates: 5, peelMode: 'strip', waxSeeds: bananaSeeds, shellT: 0.065, shellColor: 0xffe033, shellGrad: bananaShellGrad`：5 条沿长边从顶端到底端的条状果皮（每条 ~32 小碎片，共 160 片）。`index.html` 对 `peelMode === 'strip'` 将外翻铰链设在每条果皮的底端（`+Z` 端），`pinch` 从顶端往下拉或外拉（`wPull > 0.12 || sPull > 16`）时整条香蕉皮沿长边向下卷曲剥落（`peeled: 0 → 5`）。
- `squashSpec: { afterPeelOnly: true, minForce: 0.62 }`：当 `peeled >= peelTotal`（全部剥完，或支持 `squishy.peelAll()` 辅助测试）后，果肉柔软度自动升至 `94`，握拳挤压 `force >= 0.62` 时果肉发生显著塑性压扁（`flattened = true`，Y 高度压扁 `>= 35%`、横向摊宽，渗出少量奶黄果泥粒子）。

### 3.3 `watermelon.js` (`createWatermelonToy(THREE)`)
- `isFruit: true, label: '西瓜', size: 1.08, defaultSoftness: 64`
- 外形 `watermelonShape(dx, dy, dz)`：**立体三角瓣（楔形切块）**！下方/外弧（`+Z` 侧）为宽圆弧翠绿条纹瓜皮，向上/内侧（`-Z/+Y`）收窄为鲜红瓜瓤尖角，厚度适中（约 `0.68`），俯视一眼即认出是一瓣三角西瓜。
- `vertexStiffness(dx, dy, dz)`：外弧瓜皮区返回 `3.2`（皮硬按不动），内侧红瓤区平滑过渡到 `0.55`（瓤软易陷）。
- `oozeSpec: { minForce: 0.65, cooldownMs: 340, droplets: 62, drain: 0.03, stain: [0.92, 0.08, 0.14] }`（握拳攥瓤挤出大量鲜红西瓜汁水）。
- `tearThreshold: 1.45, splitHalves: true`：双手拉扯 `stretch >= 1.45` 时触发掰成左右两半（`split = true, torn = true`：左半顶点 `q0.x < 0` 向左外翻平移、右半 `q0.x >= 0` 向右外翻平移，中间裂开明显 V 形断口并喷红汁）。
- `seedsAddon(THREE)`：返回 `{ group, seeds: [{ pos:[x,y,z], inner:boolean }, ...] }` —— `16` 颗乌黑发亮的水滴形 3D 黑瓜子（其中至少 `8` 颗沿 `x ≈ 0` 中央断裂面排布，平时半埋在瓤内，掰成两半 `split = true` 时完全裸露在断口两侧，`exposedSeeds >= 8`！）。
- `burstMode: 'hard', burstMinForce: 0.75, burstHoldMs: 1200, burstAllowPinch: false`。

### 3.4 `lemon.js` (`createLemonToy(THREE)`)
- `isFruit: true, label: '柠檬', size: 0.92, defaultSoftness: 16`
- 外形 `lemonShape(dx, dy, dz)`：饱满椭圆柠檬，两端（`±X`）有标志性乳突尖嘴，鲜亮柠檬黄油胞贴图 `makeLemonTex`。
- **`burstMode: 'never'`**（绝不爆开！）。
- `forceGate: 0.86`：轻捏/中等力度（`force < 0.75`）几乎挤不动（`softDepthScale` 额外乘以门控系数，低力时按压极浅）；只有 `force` 接近 `1`（`>= 0.86`）才突破表皮阻力深挤进去。
- `squirtSpec: { minForce: 0.86, holdMs: 85, resetForce: 0.58, droplets: 30, deflateStep: 0.10, maxDeflate: 0.48 }`：每次用力挤满 `85ms` 即沿手当时的移动方向（同 `burstDir` 水平面射线反投算法）高速喷出一束细小明亮黄色水珠（`squirtCount++`，记录 `lastSquirtDir`、`lastSquirtScreenDir`、`squirtEvents`），同时柠檬累积变瘪（`deflation = Math.min(0.48, deflation + 0.10)`，`volScale = 1 - deflation` 且侧面内瘪）。

### 3.5 `cherry.js` (`createCherryToy(THREE)`)
- `isFruit: true, label: '樱桃', size: 0.50, defaultSoftness: 74`
- `cherryPair: true, pairOffset: 0.56`：主软体 `bear` 作为左樱桃（中心偏移 `x = -0.56`），`cherryAddon(THREE)` 创建右樱桃网格 `twinMesh`（中心 `x = +0.56`，深红玛瑙清漆材质 + 爆裂残片）与连接两颗樱桃顶部凹窝的 **3D 翠绿弯曲 Y 形果梗 + 小绿叶** `stemGroup`！
- `burstMode: 'always', burstMinForce: 0.52, burstHoldMs: 200, burstAllowPinch: true, burstPinchMinForce: 0.52, burstPinchHoldMs: 180`（单颗很小，两指捏或握拳一捏即爆！）。
- 独立捏爆与掉梗逻辑（`index.html` 实现）：
  - `down(id, x, y, tool)` 根据屏幕落点距离左樱桃 `#0` 还是右樱桃 `#1` 更近（各自 `1.5×` 半径内，且该颗尚未爆开）绑定 `touch.cherryIdx = 0 | 1`。
  - `?autoplace=1` 时，`placeAt(x, y)` 自动把**当前还没爆的那颗樱桃**（先 `#0`，`#0` 爆了就对准 `#1`！）移到抓取点下，使连续单手捏/握（V03/V05/V07）依次捏爆第 1 颗、第 2 颗；双手（V06）则左右手分别抓左右两颗！
  - `squishy.burst(...)` 在 `cherryPair` 下只爆当前触点对应的那颗樱桃（若无触点则爆第一颗未爆的）：
    - 第 1 颗爆时：`cherriesBurst[idx] = true`，`cherriesBurstCount = 1`，喷出玛瑙红樱桃汁水珠，**但另一颗仍完好挂在梗上，`stemDropped = false`，`burst = false`**！
    - 第 2 颗也爆时：`cherriesBurstCount = 2`，**绿梗立刻失重翻滚掉落桌面（`stemDropped = true`）**，此时标记整体 `burst = true` 并启动 3.0 秒自动复原计时！

---

## 4. `squishy.state()` 与 `__fruitTest.toyState()` 新增字段

保持既有字段 100% 兼容，新增：
```js
{
  calyxRemoved,        // boolean（草莓叶蒂是否已拔掉）
  juiceSqueezed,       // number（草莓/西瓜握拳压出汁水的次数）
  flattened,           // boolean（香蕉剥皮后是否已被握拳捏扁）
  flatRatio,           // number（当前高度/初始高度比，默认 1，香蕉捏扁后 < 0.75）
  split,               // boolean（西瓜是否已被双手掰成两半）
  exposedSeeds,        // number（西瓜当前裸露可见的黑籽数，未掰开为 0 或表面少量，掰开后 >= 8）
  squirtCount,         // number（柠檬累计喷汁次数）
  lastSquirtDir,       // { x, y, z } | null
  lastSquirtScreenDir, // { x, y } | null
  squirtEvents,        // [{ t, dir, screenDir, handVel }]
  deflation,           // number（柠檬变瘪程度 0 ~ 0.48）
  cherriesBurst,       // [boolean, boolean]（樱桃左右两颗各自是否已爆，其它水果为 null）
  cherriesBurstCount,  // 0 | 1 | 2
  stemDropped,         // boolean（樱桃两颗都爆后梗是否已掉落）
}
```
另提供测试辅助方法 `squishy.peelAll?.()`（一键剥掉当前水果全部果皮，方便单独测试「香蕉剥完后握拳捏扁」及「橘子剥完爆开」，同时真实剥皮回放也完整测试！）。
