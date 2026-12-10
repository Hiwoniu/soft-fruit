# 隔空捏水果（Soft Fruit）

在手机浏览器里**隔空捏爆葡萄与双颗樱桃、撕开水蜜桃、剥橘子与香蕉皮、拔草莓蒂、掰开三角西瓜瓣、用力挤柠檬喷水珠**的 WebGL 软体物理小玩具（共 **8 种特色水果**）。

**在线体验**：<https://hiwoniu.github.io/soft-fruit/>

---

## 怎么玩

1. **手机平放朝上（推荐玩法）**：
   - 用 iPhone Safari（或桌面带摄像头的浏览器）打开在线地址并允许摄像头权限。
   - 把手机**平放在桌面上、屏幕朝上**，利用**前置摄像头**向上看悬在屏幕上方 **20～30 厘米**的手。
   - 画面上不直接铺摄像头视频，而是把你的手投成俯视木纹桌面上的柔和**手影**（捏住或握住时变成清晰**光圈**与攥爆蓄力进度环），手往右移手影就往右移，不会因自拍画面构图别扭。
2. **手势动作**：
   - **两指捏（拇指 + 食指）**：做精细动作——拔掉草莓绿叶蒂、捏住橘子皮边缘整片掀起、从香蕉顶端往下沿长边成条剥皮、单独捏爆一颗小樱桃。
   - **握拳（五指攥紧）**：整只手抓住水果按压、拖动、压出果汁、把剥完皮的香蕉捏扁成泥，或持续猛攥填满蓄力环将其攥爆。
   - **双手拉扯**：两只手同时抓住水果往两边拉，把水蜜桃拉长撕裂喷汁，或把三角西瓜瓣从中间掰成左右两半露出乌黑西瓜籽。
3. **八种水果与独特物理机制**：

   | 水果 | 默认柔软度 | 爆开分级 | 专属造型与交互特色 |
   |---|:---:|---|---|
   | **🍇 葡萄** | `68` | 最易爆（`force > 0.60` 约 `0.3s`） | 深紫半透明薄皮 + 果霜质感；握拳轻攥或快甩即爆，紫红汁液水珠沿甩手方向飞溅 |
   | **🍑 桃子** | `92` | 死攥可爆（`grab` `>0.75` 满 `1.2s`） | 纵向桃缝线 + 天鹅绒细绒毛质感；极软黏弹松手留深指印；双手拉扯 `stretch >= 1.8` 从中间撕裂喷蜜桃汁 |
   | **🍊 橘子** | `45` | 带皮可爆（`>0.60` 满 `1.0s`，剥完 `0.35s`） | 外层 `10` 大片厚油胞橙皮 + 内层 `10` 瓣立体纵沟白橘络果肉；两指捏外拉 3D 整片掀起剥落（随机连带邻片小碎皮） |
   | **🍓 草莓** | `78` | 死攥可爆（`grab` `>0.75` 满 `1.2s`） | 鲜红果身嵌 ~140 颗凹窝金籽 + 顶部 3D 六叶翠绿星形叶蒂；**两指捏拉可把整朵绿叶蒂拔掉抛飞**；常规握拳压出鲜红草莓汁并留压痕染色而不误爆 |
   | **🍌 香蕉** | `52`（剥完 `94`） | 死攥可爆（未剥 `1.25s` / 剥完 `0.95s`） | 弯长条五棱弧形；**两指捏从顶端往下拉沿长边一条条剥开 `5` 条黄果皮**；剥完后奶白果肉自动升至极软 `94`，**握拳一攥即被塑性捏扁成香蕉泥** |
   | **🍉 西瓜** | `64` | 死攥可爆（`grab` `>0.75` 满 `1.2s`） | **立体三角楔形切瓣**；空间非均匀刚度实现真实**皮硬瓤软**（外弧虎纹绿白皮硬挺 `3.2×`、内侧红沙瓤软糯 `0.55×`）；握拳攥瓤挤出大量红汁；**双手拉扯 `stretch >= 1.45` 掰成左右两半，V 形断口露出多颗 3D 乌黑西瓜籽** |
   | **🍋 柠檬** | `16` | **只喷汁绝不爆开** | 双端乳突尖嘴明黄油胞柠檬；极硬（高门槛 `forceGate: 0.86`，需接近满力才挤得动）；**每次用力挤朝手移动方向高速喷出一束黄色柠檬水珠，挤多次后体积收缩起皱变瘪** |
   | **🍒 樱桃** | `74` | 极快小爆（捏/握 `>0.52` 约 `0.2s`） | **左右两颗小巧玛瑙红樱桃连在一根 3D 翠绿弯曲 Y 形果梗与小叶上**；两颗可分别独立捏爆（只爆一颗时另一颗仍完好挂在梗上），**两颗都爆后整根绿果梗脱离并受重力翻滚掉落桌面** |

4. **界面控件与无摄像头回退**：
   - **底部横向滑动胶囊栏**：容纳全部 8 种水果（`🍇 葡萄 / 🍑 桃子 / 🍊 橘子 / 🍓 草莓 / 🍌 香蕉 / 🍉 西瓜 / 🍋 柠檬 / 🍒 樱桃`），小屏手机可左右顺滑滑动切换，选中项自动居中高亮并同步柔软度滑块。
   - **右侧柔软度滑块（`0～100`）**：实时调节软体刚度、阻尼、体积守恒与黏弹记忆（`0` Q 弹硬挺、`100` 软糯奶油留坑）。
   - **右上角**：`↻ 再来一个` 立即复原（水果爆开、撕开或剥完静置 **3 秒**也会自动复原）、`🔄 切换摄像头`（仅摄像头模式下检测到 `≥ 2` 个摄像头时显示，无刷新在前置平放俯视桌面与后置 AR 模式间热切换并记入 `localStorage`，URL `?facing=` 优先），以及 `🔊` 物理合成音效开关。
   - **触摸 / 鼠标回退**：若设备没有摄像头或拒绝了摄像头权限，页面会自动提示并退回触摸/鼠标模式，左侧露出「戳 / 捏 / 压 / 握」工具栏，直接用手指或鼠标就能玩全部 8 种水果。

---

## 本地运行与测试

本项目采用**原生 ES Modules + 本地锁定静态依赖**（`vendor/three`、`vendor/mediapipe`），**零构建步骤、零外部 CDN 请求**，离线也能完整加载运行。

### 环境要求

- Node.js `>= 22`（若使用 nvm：`source ~/.nvm/nvm.sh`）
- npm（仅用于开发测试依赖 Vitest 与 Playwright）

### 启动本地静态服务器

```bash
npm run serve
# 默认监听 http://localhost:8080 （也可传自定义端口：node scripts/serve.mjs 8101）
```

然后在浏览器访问 `http://localhost:8080/`。

### 运行自动化测试

```bash
# 1. 运行全部单元测试（One Euro 滤波、手势状态机、真实/合成关键点回放、坐标映射、桥接层）
npm run test:unit

# 2. 运行端到端测试（Playwright Chromium + WebKit）
npm run test:e2e

# 指定已有本地服务端口或线上地址单独验证：
BASE_URL=http://localhost:8080 npx playwright test --project=chromium --workers=1
BASE_URL=https://hiwoniu.github.io/soft-fruit/ npx playwright test online-g5 --project=chromium
```

---

## URL 参数说明

所有运行模式、回放调试与自动化验收均通过 URL 查询参数控制：

| 参数示例 | 作用说明 |
|---|---|
| （无参数） | **正式模式**：默认进入俯视木纹桌面并加载葡萄（`grape`），尝试开启前置摄像头（`facingMode: 'user'`）；无摄像头时自动退回触摸/鼠标 |
| `?toy=grape` / `peach` / `orange` / `strawberry` / `banana` / `watermelon` / `lemon` / `cherry` | 直接打开指定水果（亦支持别名 `?fruit=...`，并兼容原版捏捏 key 如 `?toy=cake`、`?toy=crisp`） |
| `?softness=80` | 指定初始柔软度（`0～100`），覆盖水果默认值 |
| `?debug=1` | 右上角开启调试小窗与实时指标面板（显示手部 21 关键点骨架、手势状态/`ratio`/`curl`/`force`、帧率 `fps`、认手/物理/渲染耗时与物理子步数 `substeps`） |
| `?input=camera&facing=environment` | **后置摄像头 AR 备用模式**：全屏铺摄像头画面，水果叠加在画面中央（适合手机竖立支架、手伸到手机背后的摆法） |
| `?input=video&src=<路径>` | 用指定视频文件代替摄像头，实时运行真实的本地 MediaPipe Hand Landmarker |
| `?input=landmarks&src=<路径>` | **确定性关键点回放模式**：直接按时间戳回放预提取的 JSON（如 `fixtures/landmarks/V03.json`），完全跳过并不加载 MediaPipe |
| `?speed=2` | 视频或关键点回放倍速（默认 `1`） |
| `?autoplace=1` | 测试辅助：每次新的抓取自动把水果平移到抓取落点（双手时自动居中并适配间距，双樱桃自动对准未爆那颗），保证固定录制的测试视频总能抓到水果 |
| `?test=1` | 暴露自动化测试只读接口 `window.__fruitTest`（`ready`、`frameIndex()`、`events()`、`touches()`、`toyState()`、`peelAll()`、`perf()`、`errors()`、`replayDone()`） |
| `?classic=1` | 进入原版「电子捏捏」首页卡片菜单（完整保留原版全部 30 款捏捏玩具） |

独立手部识别与骨架叠加调试页：`pages/hand-debug.html`（同样支持 `?input=camera|video|landmarks&src=...&debug=1`）。

---

## 目录结构

```text
soft-fruit/
├── index.html                  # 主页面（Three.js 粒子软体物理、流体粒子、果皮壳、3D Addon 与 window.squishy 接口）
├── sounds.js                   # Web Audio 实时物理合成音效
├── pages/
│   └── hand-debug.html         # 阶段 1~2 独立认手与骨架叠加调试页
├── src/
│   ├── input.js                # 输入源驱动、认手与渲染非阻塞解耦循环、模式组装入口
│   ├── bridge.js               # 手势事件 → squishy 软体动作与分级攥爆判定桥接层
│   ├── ui.js                   # 正式模式 HUD（8 水果横向滑动栏、柔软度滑块、再来一个、摄像头切换、引导与降级提示）
│   ├── test-api.js             # ?test=1 测试接口 window.__fruitTest
│   ├── fruits/                 # 8 种水果造型、程序化贴图、3D 叶蒂/黑籽/连梗 Addon、果皮分片与参数注册
│   │   ├── index.js            # 统一导出 FRUIT_ORDER、createFruitToys、registerFruits
│   │   ├── grape.js            # 🍇 葡萄（微椭圆 + 深紫果霜薄皮 + 紫红爆汁）
│   │   ├── peach.js            # 🍑 桃子（桃缝线 + 天鹅绒毛着色 + 黏弹留坑与拉扯撕裂）
│   │   ├── orange.js           # 🍊 橘子（10 大片厚油胞果皮 + 10 瓣纵沟白橘络果肉）
│   │   ├── strawberry.js       # 🍓 草莓（嵌金籽果身 + 3D 六叶绿叶蒂拔除 + 压汁留痕）
│   │   ├── banana.js           # 🍌 香蕉（弯长五棱弧形 + 5 条纵向长皮剥离 + 剥后极软捏扁）
│   │   ├── watermelon.js       # 🍉 西瓜三角瓣（皮硬瓤软 vertexStiffness + 攥红汁 + 双手掰两半露 3D 黑籽）
│   │   ├── lemon.js            # 🍋 柠檬（双端尖嘴油胞黄皮 + 高门槛挤喷黄水珠 + 累积变瘪不爆）
│   │   └── cherry.js           # 🍒 双颗连梗樱桃（左右双果 + 3D Y 形绿梗小叶 + 独立快爆与双爆掉梗）
│   └── hand/                   # 认手与纯计算手势层
│       ├── sources.js          # 摄像头 / 视频文件 / 关键点 JSON 三种统一输入源
│       ├── tracker.js          # MediaPipe Hand Landmarker 包装（640px 降采样、GPU/CPU 回退、镜像修正）
│       ├── one-euro.js         # One Euro Filter 自适应低通平滑滤波器
│       ├── gestures.js         # 手身份跟踪、pinch/grab 双阈值状态机、力度/速度与双手事件
│       ├── gesture-config.js   # 手势层全部可调阈值与权重
│       ├── mapping.js          # 俯视桌面工作区映射与后置 AR cover 裁剪坐标映射
│       ├── shadow.js           # 桌面柔和手影、捏/握光圈与蓄力进度环反馈层
│       └── overlay.js          # 21 点手部骨架与指标 Canvas 绘制
├── vendor/
│   ├── three/                  # 本地锁定的 Three.js 0.170.0 ES 模块
│   └── mediapipe/              # 本地锁定的 @mediapipe/tasks-vision 1.3.0 (bundle + wasm + hand_landmarker.task)
├── fixtures/landmarks/         # 从测试视频提取的标准关键点 JSON（V01~V09）与合成测试序列（synthetic/）
├── scripts/                    # 静态服务器、视频 HDR→SDR 转换、关键点提取、合成数据生成与演示录屏脚本
├── tests/
│   ├── unit/                   # Vitest 单元测试
│   └── e2e/                    # Playwright 端到端验收测试（阶段 0 ~ 阶段 6 + 8 水果专项）
├── reports/                    # 各阶段验收报告、截图、演示录屏 demo.webm 与 iPhone 真机验收清单
├── DECISIONS.md                # 工程决策记录
├── UPSTREAM-PATCHES.md         # 对上游 index.html 的逐处补丁清单
└── LICENSE                     # MIT 许可证
```

---

## 致谢与开源许可

- 软体物理、蜡壳碎片、流体粒子渲染与实时合成音效基于开源项目 [**yangtianxu920-arch/online-squishy-model**](https://github.com/yangtianxu920-arch/online-squishy-model)（作者 `yangtianxu920-arch`，[MIT License](./LICENSE)）修改扩展，每一处对上游代码的改动均完整记录在 [`UPSTREAM-PATCHES.md`](./UPSTREAM-PATCHES.md)，原版说明保留于 [`UPSTREAM-README.md`](./UPSTREAM-README.md)。
- 手部 21 关键点检测使用 Google [**MediaPipe Hand Landmarker**](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker)（`@mediapipe/tasks-vision` `1.3.0`，Apache-2.0 License）。
- 3D 渲染基于 [**Three.js**](https://threejs.org/)（`0.170.0`，MIT License）。
