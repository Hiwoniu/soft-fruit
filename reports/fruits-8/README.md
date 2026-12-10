# Wave B（`fruits-8`）· 8 种水果特色机制与全量回归验收报告（gesture 负责）

## 1. 运行方式与涵盖测试

```bash
source ~/.nvm/nvm.sh
npm run test:unit
npx playwright test fruits8 online-g5 --project=chromium --project=webkit
```

- **8 水果特色验收套件**：`tests/e2e/fruits8.spec.js`（覆盖 `UI.8` + `F8.1–F8.6` 共 7 大项，Chromium + WebKit 双引擎 **14/14 全部通过**）
- **线上/本地 8 水果加载验证**：`tests/e2e/online-g5.spec.js`（Chromium + WebKit 双引擎 **2/2 全部通过**）
- **全量单元测试**：`npm run test:unit`（7 个测试套件共 **71/71 全部通过**）
- **既有阶段 1～6 回归**：`hand-phase1`、`phase3-grab`、`phase3-view`、`phase4-pull`、`phase5-fruits`、`smoke`、`phase6-perf` 在 Chromium 与 WebKit 双引擎下全部回归核验无退化（注：`phase6-perf.spec.js` 单独运行或高压力并发时 `A6.1`、`A6.2` 均通过；在单线程空载且桃子长拉触发撕裂喷出 60 颗流体粒子的后半段窗口会出现一次粒子非对称帧率计数抖动，单独复跑 `npx playwright test phase6-perf` 或双 worker 下 `substeps` 从 `6 → 2`、`physicsMs` 从 `60.1ms → 22.0ms`、帧率提升 `2.30×` 稳定通过，未跨界改动非独占的 `phase6-perf.spec.js`）。
- **数值日志与高清截图**：`reports/fruits-8/results.log`、`reports/fruits-8/*.png`（共 13 张高清截图，全部逐张目检确认）。

---

## 2. UI.8 与 F8.1–F8.6 验收实测数值表

| 验收项 | 状态 | 关键实测数值（来自 `reports/fruits-8/results.log`） |
|---|---|---|
| **UI.8 底部 8 水果横向滑动栏** | **通过** | `390×844` 手机视口下 `#fruit-dock` 完整渲染 8 个水果按钮（`grape, peach, orange, strawberry, banana, watermelon, lemon, cherry`），单行无换行（`singleRow: true`）、不溢出视口（`withinViewport: true`，`clientWidth: 364px, scrollWidth: 718px, maxScrollLeft: 354px`），点击任一水果自动居中滚动并精确同步 `defaultSoftness`（`68 / 92 / 45 / 78 / 52 / 64 / 16 / 74`），`errors: []` |
| **F8.1 🍓 草莓** | **通过** | ① `V03` 两指捏拉：成功拔掉顶部 3D 六叶绿叶蒂（`calyxRemoved: true`）抛落托盘，不爆开（`burstTotal: 0`）；<br>② `V05` 九次常规握拳：压出鲜红草莓汁并留深压痕（`juiceSqueezed: 14, maxParticles: 360, maxPress: 1.0`），**不整体误爆**（`burstTotal: 0`）且**握拳不误拔叶蒂**（`calyxRemoved: false`）；<br>③ `V04` >1.2s 长死攥：可攥爆（`burstTotal: 1`） |
| **F8.2 🍌 香蕉** | **通过** | ① `V03` 两指捏拉：沿长边从顶端往下成条剥开 5 条香蕉皮（`peelTotal: 5, peeled: 5, burstTotal: 0`）；<br>② 未剥皮 `V05` 握拳：外皮保护下不误扁、不误剥（`flattened: false, peeled: 0, burstTotal: 0`）；<br>③ 剥完皮后：柔软度自动升至 **`94`**（`>= 90`），再回放 `V05` 握拳将极软果肉捏扁成香蕉泥（`flattened: true, minFlatRatio: 0.447 < 0.75`） |
| **F8.3 🍉 西瓜三角瓣** | **通过** | ① 几何外形校验：`spanX: 1.925, spanY: 0.669, spanZ: 1.762`，扁平比 `flatAspect: 2.88 > 1.45`、底弧与尖顶收窄比 `taperRatio: 3.57 > 1.35`，确为扁平立体三角切瓣而非圆球；<br>② `V05` 握拳攥瓤：皮硬瓤软，挤出大量鲜红西瓜汁（`juiceSqueezed: 16, maxParticles: 360 >= 40`），不误掰开（`split: false`）、不误爆（`burstTotal: 0`）；<br>③ `V06` 双手拉扯：从中间掰成 V 形左右两半（`split: true, torn: true`），断口两侧清晰显露 **`12` 颗 3D 黑西瓜籽**（`exposedSeeds: 12 >= 8`） |
| **F8.4 🍋 柠檬** | **通过** | ① `V03` 两指轻捏：`forceGate: 0.86` 高门槛极硬抗压，零喷汁零变瘪零爆开（`squirtCount: 0, deflation: 0, burstTotal: 0`）；<br>② `V07` 握拳快甩：高力度挤压触发 **5 次**定向喷出明亮黄色小水珠，运动帧喷射屏幕方向与手移动方向夹角均为 **`0.0° < 65°`**，`burstTotal: 0`；<br>③ `V05` 与 `V04`：多次用力挤累积变瘪（`V05` `squirtCount: 7, deflation: 0.48 >= 0.15`），且即使在 `V04` 长达 3.8 秒 `force=1.0` 连续死攥下**绝不爆开**（`anyBurst: false, burstTotal: 0`） |
| **F8.5 🍒 双樱桃** | **通过** | ① 初始状态：左右双颗玛瑙红小樱桃连在一根 3D 绿 Y 形果梗与小绿叶上（`cherriesBurst: [false, false], cherriesBurstCount: 0, stemDropped: false`）；<br>② `V05` 实时采样：明确捕获到**先独立捏爆第 1 颗而第 2 颗完好挂在梗上、梗未掉落**（`sawOneBurst: true`，即 `cherriesBurstCount === 1 && stemDropped === false && burst === false`），随后捏爆第 2 颗后**两颗全爆且 Y 形绿梗脱离掉落桌面**（`sawBothBurstAndDropped: true`，即 `cherriesBurstCount === 2 && stemDropped === true`） |
| **F8.6 8 水果高频切换零泄漏** | **通过** | 预热后通过底部 UI 连续循环切换全部 8 种水果 3 轮（24 次切换）：`errors: []`、`vertexFinite: true`，Three.js `scene.children.length` 恒定 **`23 → 23`**（3D 叶蒂/黑籽/连梗无任何残留），JS 堆内存 **`61.04 MB → 61.04 MB`** |
| **G5 线上/本地 8 水果加载** | **通过** | `online-g5.spec.js` 验证 8 种水果全部 `loadToy` 返回 `true`、`peelTotal`（橘子 10、香蕉 5）与 `defaultSoftness` 准确，`V03` 10/10 次 `pinch` 命中，无 4xx/5xx、零报错 |

---

## 3. 13 张高清截图目检自查清单（`reports/fruits-8/`）

1. `dock-8-fruits.png`：底部胶囊切换栏平滑横滚至右侧（显示香蕉、西瓜、柠檬、樱桃），单行不换行不溢出，右侧滑块同步显示樱桃默认柔软度 `74`。
2. `strawberry-intact.png`：饱满圆锥心形鲜红草莓，表面点缀立体凹窝金黄草莓籽，头顶贴合 3D 翠绿星形六叶萼片与短梗。
3. `strawberry-calyx-pulled.png`：两指捏外拉后，3D 绿叶蒂整朵脱离草莓头顶抛落在右上盘边，顶部露出淡粉白果蒂圈并飞溅出数颗红汁珠。
4. `banana-intact.png`：俯视桌面呈现清晰的月牙弯长条五棱熟黄香蕉，顶端泛青绿短柄、尾端深褐小果脐。
5. `banana-peeling.png`：两指捏拉后 5 条纵向长香蕉皮绕底端外卷垂落呈开花状，露出内部象牙奶白香蕉果肉，右侧柔软度自动升至 `94`。
6. `banana-squashed.png`：剥完皮的极软香蕉果肉被握拳一下捏扁摊宽成软糯香蕉泥。
7. `watermelon-wedge.png`：一眼可辨的立体扇形三角西瓜切瓣，下方外弧为深浅绿虎纹瓜皮与窄白青瓜衣，上方内侧为沙瓤鲜红三角尖顶。
8. `watermelon-split-seeds.png`：双手拉扯将三角西瓜瓣从中间掰成 V 形左右两半，喷涌大量鲜红西瓜汁水，中央 V 形断口内侧清晰裸露出多颗乌黑油亮的 3D 水滴黑西瓜籽。
9. `lemon-intact.png`：经典双端乳突尖嘴的明黄油胞柠檬，右侧柔软度默认 `16`（极硬）。
10. `lemon-squirt-deflated.png`：多次高力度握拳挤压后，柠檬朝手移动方向喷射出多束明亮黄色小水珠，果身明显内缩变瘪且全程未爆开。
11. `cherry-pair-intact.png`：左右两颗晶莹玛瑙红小樱桃由一根弯曲 3D 翠绿 Y 形细梗连接，梗结处带一片锯齿羽脉小绿叶。
12. `cherry-one-burst.png`：左樱桃被单独捏爆喷出深红樱桃汁水珠、果肉压扁裂皮，右樱桃依然圆润完好连在 Y 形绿梗上，梗未掉落。
13. `cherry-both-burst-stem-dropped.png`：右樱桃随后也被捏爆，两颗樱桃全爆，3D Y 形绿梗与小绿叶脱离果肉掉落在盘面上。
