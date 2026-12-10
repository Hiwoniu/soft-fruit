# 隔空捏水果（Soft Fruit）

在手机浏览器里**隔空捏爆葡萄、撕开水蜜桃、一片片剥橘子皮**的 WebGL 软体物理小玩具。

**在线体验**：<https://hiwoniu.github.io/soft-fruit/>

---

## 怎么玩

1. **手机平放朝上（推荐玩法）**：
   - 用 iPhone Safari（或桌面带摄像头的浏览器）打开在线地址并允许摄像头权限。
   - 把手机**平放在桌面上、屏幕朝上**，利用**前置摄像头**向上看悬在屏幕上方 **20～30 厘米**的手。
   - 画面上不直接铺摄像头视频，而是把你的手投成俯视木纹桌面上的柔和**手影**（捏住或握住时变成清晰**光圈**），手往右移手影就往右移，不会因自拍画面构图别扭。
2. **手势动作**：
   - **两指捏（拇指 + 食指）**：做精细动作——拎起果肉、捏住橘子皮边缘往外一片片剥皮。
   - **握拳（五指攥紧）**：整只手抓住水果按压、拖动、猛攥捏爆，攥得越紧按得越深。
   - **双手拉扯**：两只手同时抓住水果往两边拉，把果肉拉长甚至从中间撕裂喷汁。
3. **三种水果**：
   - **🍇 葡萄（主打：一捏爆汁）**：深紫色半透明薄皮 + 果霜质感，偏软（默认柔软度 `68`）。握拳用力一攥或猛甩手即爆开（阈值 `force > 0.70`），紫红色汁液水珠沿手甩出的方向飞溅！
   - **🍑 桃子（主打：软糯留坑 & 双手拉扯撕裂）**：饱满水蜜桃带纵向桃缝线与天鹅绒细绒毛质感，默认极软（柔软度 `92`）。单手握拳松开后会留下一会儿清晰指印；双手往两侧拉扯超过 `1.8` 倍自动从中间撕裂并喷出蜜桃汁。
   - **🍊 橘子（主打：整片剥皮）**：外层 `10` 大片厚实鲜橙油胞果皮 + 内层 `10` 瓣立体纵沟与白色橘络果肉（默认柔软度 `45`）。用**两指捏**住果皮往外拉即可整片掀起剥落（还会随机连带邻片小碎皮）；握拳拖动未剥完的橘子不会误爆，把 `10` 片皮全部剥净后既可揉捏橘瓣，也能一把捏爆。
4. **界面控件与无摄像头回退**：
   - **底部胶囊栏**：随时在「葡萄 / 桃子 / 橘子」之间切换。
   - **右侧柔软度滑块（`0～100`）**：实时调节软体刚度、阻尼、体积守恒与黏弹记忆（`0` Q 弹硬挺、`100` 软糯奶油留坑）。
   - **右上角**：`↻ 再来一个` 立即复原（水果爆开、撕开或剥完静置 **3 秒**也会自动复原）、`🔄 切换摄像头`（仅摄像头模式下检测到 `≥ 2` 个摄像头时显示，无刷新在前置平放俯视桌面与后置 AR 模式间热切换并记入 `localStorage`，URL `?facing=` 优先），以及 `🔊` 物理合成音效开关。
   - **触摸 / 鼠标回退**：若设备没有摄像头或拒绝了摄像头权限，页面会自动提示并退回触摸/鼠标模式，左侧露出「戳 / 捏 / 压 / 握」工具栏，直接用手指或鼠标就能玩全部三种水果（在葡萄上用力长按也可捏爆）。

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
| `?toy=grape` / `peach` / `orange` | 直接打开指定水果（亦兼容原版捏捏 key 如 `?toy=cake`、`?toy=crisp`） |
| `?softness=80` | 指定初始柔软度（`0～100`），覆盖水果默认值 |
| `?debug=1` | 右上角开启调试小窗与实时指标面板（显示手部 21 关键点骨架、手势状态/`ratio`/`curl`/`force`、帧率 `fps`、认手/物理/渲染耗时与物理子步数 `substeps`） |
| `?input=camera&facing=environment` | **后置摄像头 AR 备用模式**：全屏铺摄像头画面，水果叠加在画面中央（适合手机竖立支架、手伸到手机背后的摆法） |
| `?input=video&src=<路径>` | 用指定视频文件代替摄像头，实时运行真实的本地 MediaPipe Hand Landmarker |
| `?input=landmarks&src=<路径>` | **确定性关键点回放模式**：直接按时间戳回放预提取的 JSON（如 `fixtures/landmarks/V03.json`），完全跳过并不加载 MediaPipe |
| `?speed=2` | 视频或关键点回放倍速（默认 `1`） |
| `?autoplace=1` | 测试辅助：每次新的抓取自动把水果平移到抓取落点（双手时自动居中并适配间距），保证固定录制的测试视频总能抓到水果 |
| `?test=1` | 暴露自动化测试只读接口 `window.__fruitTest`（`ready`、`frameIndex()`、`events()`、`touches()`、`toyState()`、`perf()`、`errors()`、`replayDone()`） |
| `?classic=1` | 进入原版「电子捏捏」首页卡片菜单（完整保留原版全部 30 款捏捏玩具） |

独立手部识别与骨架叠加调试页：`pages/hand-debug.html`（同样支持 `?input=camera|video|landmarks&src=...&debug=1`）。

---

## 目录结构

```text
soft-fruit/
├── index.html                  # 主页面（Three.js 粒子软体物理、流体粒子、果皮壳与 window.squishy 接口）
├── sounds.js                   # Web Audio 实时物理合成音效
├── pages/
│   └── hand-debug.html         # 阶段 1~2 独立认手与骨架叠加调试页
├── src/
│   ├── input.js                # 输入源驱动、认手与渲染非阻塞解耦循环、模式组装入口
│   ├── bridge.js               # 手势事件 → squishy 软体动作与爆开判定桥接层
│   ├── ui.js                   # 正式模式 HUD（水果切换栏、柔软度滑块、再来一个、引导与降级提示）
│   ├── test-api.js             # ?test=1 测试接口 window.__fruitTest
│   ├── fruits/                 # 三种水果造型、程序化贴图、果皮 Voronoi 分片与参数注册
│   │   ├── index.js
│   │   ├── grape.js            # 葡萄（微椭圆 + 深紫果霜薄皮 + 紫红爆汁）
│   │   ├── peach.js            # 桃子（桃缝线 + 天鹅绒毛着色 + 黏弹留坑与拉扯撕裂）
│   │   └── orange.js           # 橘子（10 大片厚油胞果皮 + 10 瓣纵沟白橘络果肉）
│   └── hand/                   # 认手与纯计算手势层
│       ├── sources.js          # 摄像头 / 视频文件 / 关键点 JSON 三种统一输入源
│       ├── tracker.js          # MediaPipe Hand Landmarker 包装（640px 降采样、GPU/CPU 回退、镜像修正）
│       ├── one-euro.js         # One Euro Filter 自适应低通平滑滤波器
│       ├── gestures.js         # 手身份跟踪、pinch/grab 双阈值状态机、力度/速度与双手事件
│       ├── gesture-config.js   # 手势层全部可调阈值与权重
│       ├── mapping.js          # 俯视桌面工作区映射与后置 AR cover 裁剪坐标映射
│       ├── shadow.js           # 桌面柔和手影与捏/握光圈反馈层
│       └── overlay.js          # 21 点手部骨架与指标 Canvas 绘制
├── vendor/
│   ├── three/                  # 本地锁定的 Three.js 0.170.0 ES 模块
│   └── mediapipe/              # 本地锁定的 @mediapipe/tasks-vision 1.3.0 (bundle + wasm + hand_landmarker.task)
├── fixtures/landmarks/         # 从测试视频提取的标准关键点 JSON（V01~V09）与合成测试序列（synthetic/）
├── scripts/                    # 静态服务器、视频 HDR→SDR 转换、关键点提取、合成数据生成与演示录屏脚本
├── tests/
│   ├── unit/                   # Vitest 单元测试
│   └── e2e/                    # Playwright 端到端验收测试（阶段 0 ~ 阶段 6）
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
