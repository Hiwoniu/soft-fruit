# DECISIONS

格式：日期 | 决定 | 理由 | 影响范围

2026-12-10 | three.js 锁定 0.170.0（沿用原项目），本地放 vendor/three/ | 计划 1.2 节 | index.html importmap
2026-12-10 | 本机 ffmpeg 7.1.1 缺 libx265.215.dylib（brew 把 x265 升到 4.3），用 `brew upgrade ffmpeg` 修复 | 视频转换必需，属执行方自行补齐的前提 | 仅开发机
2026-12-10 | 新增 scripts/serve.mjs（Node 内置 http 静态服务器，支持 Range）供测试用 | 不引入依赖/构建步骤 | 开发/测试
2026-12-10 | 视频转换：原片为 HLG(arib-std-b67)/bt2020，本机 ffmpeg 9.0.2 无 zscale，改用 colorspace=all=bt709:iall=bt2020 + yuv420p，抽帧肉眼颜色正常 | 保证认手输入色彩正常 | scripts/convert-videos.mjs
2026-12-10 | ffmpeg 修复：自动 update 走镜像过慢，改 HOMEBREW_NO_AUTO_UPDATE=1 brew reinstall ffmpeg（升到 9.0.2） | 修复缺失的 libx265.215 | 仅开发机
2026-12-10 | Playwright：Chromium 用 swiftshader 软渲染参数；原版 canvas#stage 需先点击玩具卡片才显示，测试里点 data-toy=crisp | 无头环境稳定 | tests/e2e
