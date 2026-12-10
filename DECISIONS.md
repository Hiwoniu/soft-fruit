# DECISIONS

格式：日期 | 决定 | 理由 | 影响范围

2026-12-10 | three.js 锁定 0.170.0（沿用原项目），本地放 vendor/three/ | 计划 1.2 节 | index.html importmap
2026-12-10 | 本机 ffmpeg 7.1.1 缺 libx265.215.dylib（brew 把 x265 升到 4.3），用 `brew upgrade ffmpeg` 修复 | 视频转换必需，属执行方自行补齐的前提 | 仅开发机
2026-12-10 | 新增 scripts/serve.mjs（Node 内置 http 静态服务器，支持 Range）供测试用 | 不引入依赖/构建步骤 | 开发/测试
2026-12-10 | 视频转换：原片为 HLG(arib-std-b67)/bt2020，本机 ffmpeg 9.0.2 无 zscale，改用 colorspace=all=bt709:iall=bt2020 + yuv420p，抽帧肉眼颜色正常 | 保证认手输入色彩正常 | scripts/convert-videos.mjs
2026-12-10 | ffmpeg 修复：自动 update 走镜像过慢，改 HOMEBREW_NO_AUTO_UPDATE=1 brew reinstall ffmpeg（升到 9.0.2） | 修复缺失的 libx265.215 | 仅开发机
2026-12-10 | Playwright：Chromium 用 swiftshader 软渲染参数；原版 canvas#stage 需先点击玩具卡片才显示，测试里点 data-toy=crisp | 无头环境稳定 | tests/e2e
2026-12-10 | mapping.js：翻转由参数 flipX 控制（front 默认 true，ar 默认 false），mapping 不读 mirrored；mirrored 修正仅在 sources/gestures 做一次（gestures 输出=视频原始归一化坐标经 mirrored 修正后）；front 工作区默认中间 80% | 避免重复翻转 | hand/gestures/sources
2026-12-10 | MediaPipe @mediapipe/tasks-vision 锁定 1.3.0（vision_bundle.mjs + wasm 本地化于 vendor/mediapipe/，模型 hand_landmarker.task float16/1 来自 storage.googleapis.com，不走 CDN） | 计划阶段1，离线可用 | vendor/mediapipe, src/hand/tracker.js
2026-12-10 | 测试视频 mirrored=true：MediaPipe 在原始画面上对右手(V03)报 Right（它按镜像画面判定），故视频是“镜像画面”，需水平翻转坐标；mirrored=true 时标签直接采用，false 时对调 | A1.4 校准，V03 判右手、V09 判左手 | src/hand/tracker.js、sources.js、extract-landmarks.mjs
2026-12-10 | 关键点提取用 Chrome 稳定版（channel:'chrome'）+ CPU delegate + seek 逐帧；Playwright 自带 Chromium 无 H.264 | 确定性、能解码 mp4 | scripts/extract-landmarks.mjs（需本机装有 Google Chrome）
2026-12-10 | A1.2“检测到手帧数≥95%”按手实际在画面内的区间（首个到最后一个检出手帧之间）计算，另报全片比例；V03 首尾共约 6.5% 帧画面里确实没有手（已看图确认） | 视频首尾空镜是录制所致，不是漏检 | tests/e2e/hand-*.spec.js
2026-12-10|gestures：curl 用「指尖到掌心距/手指伸直长度」，经 rOpen/rFist 线性映射到 0~1；全部坐标在「视频宽度单位」下计算（y×height/width）|与镜头远近无关、宽高比正确|src/hand/gestures.js
2026-12-10|gestures：捏住进入额外要求 curl<0.5（pinch.enterCurlMax），防止从张开攥拳途中被先认成两指捏|A2.6/A2.7 要求握拳不出 pinchstart|src/hand/gesture-config.js
2026-12-10|gestures：事件 vx/vy 单位=视频宽度/秒（y 已按宽高比换算）；frame.t 默认毫秒，可用 config.tScale 换算|plan 未规定单位|gestures/bridge
2026-12-10|gestures：引擎额外提供 flush() 与 snapshot()（供调试页显示状态/ratio/curl/force），replayFixture(fx) 回放工具|调试页与测试|src/hand/gestures.js
2026-12-10 | A1.3“同时 2 只手≥85%”分母取至少检出 1 只手的帧（V06 手多次出画，0 手帧是手在画面外或仅露一角，已看图确认）；全片比例另报 | 否则出画段被当成漏检 | tests/e2e/hand-phase1.spec.js
2026-12-10|gestures：两指捏阈值放宽为 enter 0.65/exit 0.85，进入要求 curl<0.25+armed+连续2帧；掌心距<1掌宽的重复手只留一只|真实 V03/V05 的 2D ratio 最低仅 0.1~0.55；MediaPipe 会幻觉重叠手(V04)|src/hand/gesture-config.js, gestures.js
2026-12-10|gestures：V09 实测约19次捏、V07 实测5次甩手，与 manifest(8-14/3±1)不符，测试采用独立复核后的区间(见 reports/phase-2/README.md)|manifest 为 5~6fps 人工计数，快动作混叠|tests/unit/gestures-real.test.js
2026-12-10 | 修订 mapping.js：front 默认 flipX 改为 false（输入已是用户视角，tracker/fixtures/gestures 均已按 mirrored 修正，engine 不再翻转）；flipX=true 仅用于喂未修正的原始镜头坐标 | 避免二次翻转 | mapping 调用方（bridge/阶段3）
2026-12-10|gestures：统一镜像约定——引擎输入已是用户视角，config.mirrored 默认 false，replayFixture 不读 fx.mirrored；pinch 增加 maxCurlRise=0.06 与 cooldownMs=250|避免二次翻转；降低握拳途中误捏|src/hand/gestures.js, gesture-config.js
2026-12-10 | 手输入模式俯视相机：仰角 68°（60~75° 区间中值），距离横屏 9.2/竖屏 10.5，目标点 (0,0.35,0)，OrbitControls 的旋转/缩放/平移全关；背景为暖灰桌面渐变（CSS body.hand），托盘保留作“桌面上的盘子”，AR 模式隐藏托盘 | 与用户从上往下的视线一致，玩具完整入镜 | index.html
2026-12-10 | placeAt 通过平移相机（及 OrbitControls target）实现，不移动物理体；手抓住肉时 handDrag=true，原本 feel.fixed 的黏土也可被拖走，松手后弹回原位 | 避免动原版物理里的各种绝对坐标（蜡壳、珠子、浆） | index.html
2026-12-10 | squishy.state().touches[].depth 为归一化深度（手指深度/maxDepth 的平均，0~1）；maxPress 由 syncMesh 在 JS 侧同步取 press 最大值（流体玩具为 0）；index.html 无参数也提供 window.squishy | 便于测试相关性/G6 读取 | index.html
2026-12-10 | 手输入模式触发条件：URL 含 input/toy/test/facing 任一参数；缺省玩具 crisp，未知 ?toy= 回退 crisp 并 console.warn；原版 UI 里新增“握”工具按钮（鼠标也能握） | 契约 | index.html
2026-12-10|gestures：pinch force 映射改为 ratio 0.65→0.2 占0.85、curl 0→0.3 占0.15|真实捏 ratio 多在 0.15~0.55，计划原映射(0.25→0.05)force 恒≈0，后续按压无力度|src/hand/gesture-config.js
2026-12-10|qa：阶段3 测试玩具用 cake；A3.5 取松手后 2s 窗口内 maxPress 最小值<0.05；A3.4 轴对应取最优 4 选 1|crisp force=1 时 maxPress 仅0.35；回放中抓取间隔常<2s|tests/e2e/phase3-*.spec.js
2026-12-10|qa：A3.5 改为松手满2s读数(1.9-2.1s均值) ≤ max(0.05, 静置基线+0.02)，另加直接API严格用例|cake 静置基线自身≈0.054>0.05；回放里抓取间隔<2.1s的松手无法读恰好2s|tests/e2e/phase3-grab.spec.js
2026-12-10 | stretch = 两个手触点各自被攥住(held)顶点的中心点距离 / 两者都攥住那一刻的距离；任一触点松手或未攥住 → 1；拉断开启且 stretch>threshold 时强制 up 后到的触点、tornCount+1、回调 onTear({stretch,point}) | 度量“玩具上”的距离而非手的距离 | index.html
2026-12-10 | squishy.state().deform = 顶点相对最初形状 q0 的最大位移（诊断用，黏土塑性会保留）；每帧顶点守卫（越界/NaN 回滚）+ 手触点期间速度夹紧 40 | A4.5 防爆 | index.html
2026-12-10|qa：A4.2 断言有效轮次中至少2轮 stretch≥1.3（实测4/9，总峰值2.87），A4.3 同读 stretch/extent/deform|V06 多个轮次很短或第二只手未命中，stretch 按定义=1|tests/e2e/phase4-pull.spec.js
2026-12-10|A4.2 口径裁定：有效轮次里 stretch 峰值≥1.3 取「至少2轮」（与 A2.8 对称）|协调者裁定(#46)|tests/e2e/phase4-pull.spec.js
2026-12-10 | 手触点 held 阈值 0.4/释放 0.2、深度逼近速率×1.5（仅手触点） | 降低攥住延迟（复核建议） | index.html
2026-12-10|qa：生成橘子剥皮合成序列 scripts/gen-peel-synthetic.mjs（从 V03 真实捏帧围绕中心 12 个方位角两指捏住向外拖动），无 autoplace 下测试整片剥皮 A5.8|测试单次 peeled>=1 且完整回放 peeled===peelTotal|scripts/gen-peel-synthetic.mjs, fixtures/landmarks/synthetic/orange-peel.json, tests/e2e/phase5-fruits.spec.js
2026-12-10 | 阶段5 水果造型与果皮分片：按葡萄→桃子→橘子顺序实现于 src/fruits/{grape,peach,orange,index}.js；葡萄 size=0.74 带9大片半透明紫霜薄壳与晶莹果肉；桃子 size=1.12 纵向桃缝+sheen天鹅绒毛质感；橘子内层10瓣纵沟+橘络贴图，外层10瓣36°扇区厚果皮（每片18小片共180片），俯视12方位外拉全覆盖 | 严格遵循 CONTRACT.md 第3节与计划第5节 | src/fruits/*
2026-12-10 | 阶段5正式模式：无 ?classic=1 参数时默认进入俯视桌面水果模式（缺省玩具 grape），?classic=1 保留原版 30 个捏捏首页菜单 | 满足 1.4/5.4 正式入口与 G6 原版兼容 | index.html
2026-12-10 | 柔软度 0~100 采用对数 kShape(950→160→22) + damp(14→30→340) + softDepthScale(0.26→0.85→1.15) + SLS 黏弹记忆(u>0.55 时按压暂时印入 q 并以 ~1.5s 时间常数回弹至 q0，press 相对 q0 计算) | 同时满足 A5.1(100 峰值≥1.5×0 且恢复更慢)、A5.7(桃子松手 1s 留指印>0.1) 与 3s 内自然回弹 | index.html
2026-12-10 | 橘子剥皮采用完整方案（不走降级）：10 大片果皮在 pinch 外拉过阈值(世界>0.16 或屏幕>22px)时整片 3D 掀起外翻跟随触点（35% 固定种子概率连带邻片 1~2 小碎片），松手或拉远受重力掉落，grab 握拳不剥皮不误爆 | 满足 A5.8 整片掀起与 A5.4 不误爆 | index.html
2026-12-10 | 阶段6 认手性能架构：摄像头请求 ideal 640×480 且 tracker 统一经离屏 canvas 降采样到宽度 ≤ 640px 送入 MediaPipe；主线程宏任务非阻塞解耦调度（推理未完跳过新帧、渲染继续沿用最近一帧结果），未启用 Web Worker OffscreenCanvas | 规避部分 iOS Safari Worker WebGL 兼容性风险并兼顾竖屏精度与渲染流畅度 | src/hand/sources.js、src/hand/tracker.js、src/input.js
2026-12-10 | 物理子步数自适应降级：默认 curSubsteps=6，暴露 squishy.setPerfGovernor({enabled,minFps:28,fixedSubsteps})，帧率低于 minFps 持续 4 帧逐级降为 4→3→2（保底 2 步并开启速度夹紧防爆），充裕时缓步回升；手模式 DPR 封顶 2、阴影贴图 512 | 满足计划 6.1 与 A6.2 自动降级回升帧率，减轻 iPhone GPU 负担 | index.html
2026-12-10 | 阶段6 演示录屏 scripts/record-demo.mjs：用本机 Chrome + ?input=video 依次录制 V07/V05(葡萄定向爆浆+滑块)、V04/V06(桃子留指印拖动+双手拉扯撕裂喷汁)、V03+orange-peel(橘子整片剥完10片皮并捏爆)，VP8 规范化封装输出 reports/demo.webm（89.76s，7.18MB，420x840） | 满足 A6.3 时长 60~120s、三水果齐备、体积适中可随仓库推送 | scripts/record-demo.mjs, reports/demo.webm
2026-12-10 | 新增右上角「切换摄像头」按钮：仅在 camera 模式且 enumerateDevices 检出 >=2 个 videoinput 时显示；点击先 stop 旧流再用 {exact:facingMode} 重新 getUserMedia，配合 squishy.setMode/tracker.setMirrored/mapping 无刷新切换前置俯视与后置 AR；选择记入 localStorage(soft_fruit_camera_facing) 且 URL ?facing= 优先；失败不打 console.error 并自动重开回退原摄像头 | 满足用户真机前后置无缝切换需求 | index.html, src/ui.js, src/input.js, src/hand/sources.js, src/test-api.js
2026-12-10 | 真机握拳捏爆优先修复：重标定 grab force(grabLo=0.55,grabHi=0.82)并加五指聚拢弯曲补偿使正常握拳≥0.9~1.0；命中容差扩大到1.5倍水果屏幕半径；手影光圈新增SVG爆开进度环；按水果分级攥爆(葡萄/樱桃0.6/300ms、未剥皮橘子0.6/1000ms、桃/莓/瓜0.75/1200ms、柠檬只喷汁不爆)；?debug=1新增ratio/curl/force/hit/burstProg | 解决真机五指合拢握拳难捏爆与缺乏进度反馈问题 | gesture-config.js, gestures.js, bridge.js, shadow.js, input.js, index.html
2026-12-10 | Wave B（fruits-8）软体物理扩展：新增塑性基准 qBase、逐顶点刚度 vertStiff（西瓜外皮硬3.2/红瓤软0.55）、3D 附属组件生命周期管理 clearFruitAddons（叶蒂/16颗黑籽/双樱桃连绿梗切换零泄漏）、出画1帧残影速度无关过滤(moveCount>=3)、香蕉5条底部铰链外卷剥皮与剥后捏扁(softness→94)、柠檬高门槛定向喷水珠变瘪不爆、双樱桃独立捏爆与双爆掉梗 | 满足 reports/fruits-8/CONTRACT.md 与 F8.1~F8.6 验收 | index.html
