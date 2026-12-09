# DECISIONS

格式：日期 | 决定 | 理由 | 影响范围

2026-12-10 | three.js 锁定 0.170.0（沿用原项目），本地放 vendor/three/ | 计划 1.2 节 | index.html importmap
2026-12-10 | 本机 ffmpeg 7.1.1 缺 libx265.215.dylib（brew 把 x265 升到 4.3），用 `brew upgrade ffmpeg` 修复 | 视频转换必需，属执行方自行补齐的前提 | 仅开发机
2026-12-10 | 新增 scripts/serve.mjs（Node 内置 http 静态服务器，支持 Range）供测试用 | 不引入依赖/构建步骤 | 开发/测试
