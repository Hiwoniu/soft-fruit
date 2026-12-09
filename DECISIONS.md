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
