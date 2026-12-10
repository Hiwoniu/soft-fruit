# Wave B（`fruits-8`）独立交叉复核报告

- **复核人**：`berry`（未参与 `index.html`、`src/ui.js`、`src/test-api.js`、`src/fruits/{banana,watermelon,lemon,cherry}.js` 及 `tests/e2e/fruits8.spec.js` 编写，符合独立交叉复核隔离要求）
- **复核时间**：2026-12-10
- **总体结论**：**`[PASS]`** —— 核心单元与 Chromium 端到端测试独立重跑 100% 全绿、13 张截图逐张目检确认 3D 造型与物理机制真实可信（绝非简单换色圆球）、代码与文档/静态相对路径/隐私红线全部合规。

---

## 1. 独立重跑核心测试核验

在 `/Users/wn/me-code/soft-fruit` 工作目录下独立执行以下测试命令，全程零修改业务代码：

### 1.1 单元测试（`npm run test:unit`）
- **结果**：**`7 / 7` 测试文件、`71 / 71` 用例全部通过**（耗时 `192ms`）。
- 覆盖：`sanity`、`camera-facing`、`bridge`、`mapping`、`one-euro`、`gestures-synthetic`、`gestures-real`。

### 1.2 Playwright Chromium 端到端验收与回归（`npx playwright test fruits8.spec.js camera-switch.spec.js smoke.spec.js --project=chromium`）
- **结果**：**`12 / 12` 用例全部通过**（耗时 `4.6m`，零重试、零 `console.error`、零 `pageerror`）：
  1. `camera-switch.spec.js`（**3/3 通过**）：双摄像头热切换 `user ↔ environment`、停旧流、镜像与映射方向、`localStorage` 记忆与 URL `?facing=` 优先级、单摄像头隐藏按钮、切换失败无死锁回退。
  2. `smoke.spec.js`（**2/2 通过**）：无参数正式模式直接进入俯视水果桌面（`canvas` 像素方差 `> 50`、阻断外网条件下外部请求 `0`、错误 `0`）；`G6` 鼠标戳/捏/压可用且 `?classic=1` 原版 30 款捏捏菜单正常。
  3. `fruits8.spec.js`（**7/7 通过**），独立复跑实测关键指标如下：
     - **`UI.8` 底部 8 水果横向滑动切换栏**：`390×844` 视口下 8 个按钮顺序严格为 `['grape','peach','orange','strawberry','banana','watermelon','lemon','cherry']`，单行不换行（`singleRow: true`）、不撑破视口（`withinViewport: true`，`clientWidth: 364px, scrollWidth: 718px, maxScrollLeft: 354px`），点击逐一切换均准确同步 `defaultSoftness`（`68 / 92 / 45 / 78 / 52 / 64 / 16 / 74`），`errors: []`。
     - **`F8.1` 🍓 草莓**：`V03` 两指捏拉拔除叶蒂 `calyxRemoved: true, burstTotal: 0`；`V05` 九次握拳压汁留痕 `juiceSqueezed: 13, maxParticles: 360, maxPress: 1, burstTotal: 0, calyxRemoved: false`（不误爆、握拳不误拔蒂）；`V04` >1.2s 长死攥 `burstTotal: 1`。
     - **`F8.2` 🍌 香蕉**：`V03` 两指捏成条剥皮 `peelTotal: 5, peeled: 5, burstTotal: 0`；未剥皮 `V05` `flattened: false, peeled: 0, burstTotal: 0`；剥完后柔软度自动升至 `softAfterPeel: 94`（`>= 90`），再回放 `V05` 握拳捏扁成泥 `flattened: true, minFlatRatio: 0.448 < 0.75`。
     - **`F8.3` 🍉 西瓜三角瓣**：几何实测 `spanX: 1.925, spanY: 0.669, spanZ: 1.762, flatAspect: 2.88 > 1.45, taperRatio: 3.57 > 1.35`（确为扁平三角楔形切瓣）；`V05` 攥瓤出大量红汁 `juiceSqueezed: 16, maxParticles: 360, split: false, burstTotal: 0`；`V06` 双手掰成两半露黑籽 `sawSplit: true, sawTorn: true, maxExposedSeeds: 12 >= 8`。
     - **`F8.4` 🍋 柠檬**：`V03` 轻捏极硬 `squirtCount: 0, deflation: 0, burstTotal: 0`；`V07` 握拳快甩定向喷黄水珠 `squirtCount: 4, movingAnglesDeg: [0, 0, 0, 0] < 65°, burstTotal: 0`；`V05` 多次挤变瘪 `squirtCount: 7, deflation: 0.48 >= 0.15`；`V04` 3.8s 满力死攥绝不爆开 `anyBurst: false, burstTotal: 0`。
     - **`F8.5` 🍒 双樱桃**：初始 `cherriesBurst: [false, false], stemDropped: false`；`V05` 采样确认经历「只爆 1 颗、另 1 颗完好且绿梗未掉」（`sawOneBurst: true`）→「第 2 颗也爆后 Y 形绿梗掉落」（`sawBothBurstAndDropped: true`）。
     - **`F8.6` 24 次高频切换防泄漏**：预热后连续点击底部栏循环切换 3 轮（24 次），`sceneCount0: 23 → sceneCount1: 23`（零 3D Addon 残留），JS 堆 `61.04 MB → 61.04 MB`，`finite: true, errors: []`。

---

## 2. `reports/fruits-8/*.png` 全部 13 张截图人工视觉审查

通过 `read_file` 对 `reports/fruits-8/` 下全部 13 张 PNG 截图逐张目视核验，确认每种新水果均具备**高度辨识度的独立 3D 几何建模、程序化细节纹理与真实物理形变反馈**：

| 序号 | 截图文件 | 人工目视审查结果 | 结论 |
|:---:|---|---|:---:|
| 1 | `dock-8-fruits.png` | `390×844` 竖屏底部圆角毛玻璃胶囊栏单行平滑横滚至右侧（清晰显示 `🍌香蕉 / 🍉西瓜 / 🍋柠檬 / 🍒樱桃`，无换行、无裁切溢出），右侧滑块同步显示樱桃默认柔软度 `74`。 | **通过** |
| 2 | `strawberry-intact.png` | 饱满上宽下尖圆锥心形鲜红草莓，果身遍布立体凹窝高光与水滴形金黄草莓籽，头顶贴合 3D 翠绿星形六叶主萼+交替副萼与短绿果梗，滑块同步 `78`。 | **通过** |
| 3 | `strawberry-calyx-pulled.png` | 两指捏拉后，整朵 3D 星形绿叶蒂已完全脱离草莓头顶并抛落在托盘右上方，果顶裸露出自然淡粉白果蒂圈，周围飞溅数颗鲜红草莓汁珠。 | **通过** |
| 4 | `banana-intact.png` | 68° 俯视下呈清晰月牙弯长条五棱熟黄香蕉（绝非圆球或椭球），顶端泛嫩青绿短果柄，尾端带深褐小果脐，滑块同步 `52`。 | **通过** |
| 5 | `banana-peeling.png` | 5 条纵向长香蕉皮绕 `+Z` 底端铰链从上往下外卷垂落呈开花状，完整露出中央弯曲象牙奶白香蕉果肉，右侧柔软度滑块自动跳升至 `94`。 | **通过** |
| 6 | `banana-squashed.png` | 剥完皮的极软奶白香蕉果肉在握拳挤压下发生显著塑性压扁与横向摊宽，呈现真实香蕉泥形态。 | **通过** |
| 7 | `watermelon-wedge.png` | 真正的立体扇形三角西瓜切瓣：下方外弧为深墨绿/翠绿锯齿虎纹厚瓜皮与青白瓜衣过渡带，上方收敛为带糖晶颗粒感与浅籽印的鲜红沙瓤尖顶，滑块同步 `64`。 | **通过** |
| 8 | `watermelon-split-seeds.png` | 双手拉扯后三角西瓜瓣沿中央竖缝掰成左右 V 形张开的两半（外弧瓜皮中线断开、顶部裂出双尖角），喷涌大量鲜红西瓜汁团，中央 V 形裂口内侧清晰可见多颗乌黑油亮的 3D 水滴黑西瓜籽。 | **通过** |
| 9 | `lemon-intact.png` | 经典双端带圆锥乳突尖嘴（umbo）的纺锤形明黄柠檬，表皮布满细腻油胞凹凸高光质感，滑块同步 `16`（极硬档位）。 | **通过** |
| 10 | `lemon-squirt-deflated.png` | 高力度多次握拳挤压后，大量明亮黄色柠檬小水珠向外喷洒在盘面与木桌上，柠檬果身纵向宽度明显内缩变瘪，且果皮完好未爆裂。 | **通过** |
| 11 | `cherry-pair-intact.png` | 左右两颗小巧饱满的玛瑙深红高光樱桃并排置于盘中，由一根自然弯曲的 3D 翠绿 Y 形细果梗相连，顶部梗结带一片具叶脉与锯齿边的翠绿樱桃小叶。 | **通过** |
| 12 | `cherry-one-burst.png` | 左樱桃已被单独捏爆（表皮碎裂塌陷、四周飞溅玛瑙红樱桃汁珠），而右樱桃依然圆润完好，3D Y 形绿果梗与小叶仍稳固连接在果顶未掉落。 | **通过** |
| 13 | `cherry-both-burst-stem-dropped.png` | 右樱桃随后也被捏爆裂开喷汁，两颗樱桃均呈爆裂残骸态，3D Y 形绿果梗与小绿叶已脱离果顶坍落平躺在盘面上。 | **通过** |

---

## 3. 代码、架构与文档合规性核查

1. **上游补丁与工程文档一致性**：
   - 核对 `git diff index.html` 与 `UPSTREAM-PATCHES.md`：本次对 `index.html` 的全部扩展（`qBase` 塑性基准、`vertStiff` 空间非均匀刚度、`restCX` 双果偏移、`FLUIDS.jelly`、`ADDON / clearFruitAddons` 3D 组件销毁防泄漏、`calyxUpdate / oozeUpdate`、`peelMode === 'strip' / peelAll / bananaSquashUpdate`、`splitHalves / watermelonSeedsSync`、`forceGate / lemonSquirtUpdate`、`cherryPair` 分颗命中与双爆掉梗、`?toy=` / `?fruit=` 兼容及 8 水果兜底）均已在 `UPSTREAM-PATCHES.md` 第 `#33 ～ #39` 条逐项准确登记。
   - `DECISIONS.md`：仅在末尾单行追加第 47 条 Wave B 架构决策记录，既有历史记录零篡改。
   - `reports/iphone-checklist.md` 与 `README.md`：均已完整同步全部 8 种水果的默认柔软度、分级攥爆表、特色玩法说明及底部 8 水果横向滑动栏核对项，数据与 `reports/fruits-8/CONTRACT.md` 100% 一致。
2. **ES Module 静态相对路径与零构建/零外部 CDN 合规性**：
   - 扫描 `index.html`、`src/**/*.js`、`pages/*.html` 全部 `import` 与 `<script src>`：
     - `index.html` 使用本地 `./vendor/three/...` importmap、`sounds.js`、`./src/fruits/index.js`、`./src/input.js`；
     - `src/fruits/index.js` 及 `src/**/*.js` 所有模块导入（`./grape.js`、`./peach.js`、`./orange.js`、`./strawberry.js`、`./banana.js`、`./watermelon.js`、`./lemon.js`、`./cherry.js`、`./hand/*.js` 等）**100% 为带 `.js` 扩展名的相对路径**，无任何裸模块（除了 `index.html` 内指向本地 `vendor/three/` 的 `three` importmap）、无 `/` 根路径引用，完全兼容 GitHub Pages `/soft-fruit/` 子路径托管。
   - 扫描运行时源码中的 `http://` / `https://`：除 `src/hand/shadow.js` 标准常量 `SVG_NS = 'http://www.w3.org/2000/svg'` 外**零任何外部网络或 CDN URL**；`package.json` 仅含 `@playwright/test` 与 `vitest` 两个 `devDependencies`，无任何打包器或运行时第三方依赖。
3. **测试视频隐私红线核查**：
   - 执行 `git ls-files | grep "^test-videos/"` 输出为空（`NONE`），`git status` 中亦无任何 `test-videos/` 文件入库，符合隐私保护硬红线。

---

## 4. 最终复核结论

**`[PASS]`** —— Wave B（`fruits-8`）全部 8 种水果及底部横向滑动切换栏功能、视觉品质、性能防泄漏与文档规范均达到发布与提交打标标准，建议协调者进入提交与线上回归阶段。
