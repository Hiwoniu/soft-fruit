# 阶段 6 独立交叉复核报告（map，只读复核）

## 1. 复核命令与总体结论

```bash
source ~/.nvm/nvm.sh
npx vitest run
node scripts/serve.mjs 8108 &
BASE_URL=http://localhost:8108 npx playwright test phase6-perf smoke online-g5 --project=chromium --project=webkit --workers=1
ffprobe -v error -show_format -show_streams reports/demo.webm
```

- **Vitest 单元测试**：`6 passed (6)`，**`67 / 67` 全过**（182 ms）。
- **Playwright 双引擎独立复跑（`phase6-perf` + `smoke` + `online-g5`，Chromium + WebKit）**：**`8 passed, 2 skipped, 0 failed`**（1.3 min；Chromium 5/5 全过，WebKit 3/3 可跑项全过、2 项因开源 WebKit 无专有 H.264 解码器 / 无 CDP 协议合理 `test.skip` 并注明原因）。
- **总体结论**：阶段 6 性能指标、自适应物理子步数降级、演示录屏 `reports/demo.webm`、文档与补丁记录、仓库隐私与子路径兼容均符合 `plan/00`、`plan/01`、`plan/02` 全部要求，**全部通过**。

---

## 2. 逐项独立核验表

| 编号 / 检查项 | 结论 | 独立复核数值与证据 | 风险评估 |
|---|---|---|---|
| **A6.1 耗时记录** | **通过** | 本机 Chrome 实跑 `?input=video&src=test-videos/converted/V06.mp4&test=1&toy=peach&autoplace=1&debug=1`（601 帧、730 个手势事件）：最近 120 帧均值 **`trackMs = 11.25 ms`**、**`physicsMs = 4.15 ms`**、**`renderMs = 0.18 ms`**、**`fps = 60.0`**、**`substeps = 6`**，`vertexFinite = true`，`errors = []`。640px 降采样 + 宏任务非阻塞解耦推理工作正常。 | 低风险；开发机桌面 Chrome 数值作基线参考，iPhone 真机由 `iphone-checklist.md` 的 `?debug=1` 实测验证。 |
| **A6.2 自动降级** | **通过** | 初始默认 `substeps = 6`；CDP `6×` CPU 节流 + 双手持续按压拉扯软体下：强制锁定 6 步时 `measuredFps = 4.09`（`physicsMs = 50.75 ms`）；开启调速器后自动降至 **`substeps = 2`**（`avgSubsteps = 3.31`），`physicsMs` 降至 **`19.52 ms`**，实测帧率回升至 **`8.96 fps`（提升 `2.19×`）**，全程 `vertexFinite = true`、`errors = []`。 | 低风险；`substeps < 4` 时已有刚度系数上限与速度夹紧保护，2 步保底稳定不炸。 |
| **A6.3 演示录屏** | **通过** | `reports/demo.webm` 存在（VP8，`420×840` 竖屏，`25 fps`，文件大小 **`7.18 MB`**）；`ffprobe` 实测精确时长 **`89.760 秒`**，严格落在 `60～120 秒` 区间内。独立用 `ffmpeg` 在 `12s / 42s / 75s` 抽帧到 `/tmp` 目检确认：① `12s` 葡萄（右上角 V07 真实握拳骨架小窗 `fps 57 sub 6`，紫红果皮爆裂与光圈清晰）；② `42s` 桃子（V06 双手握拳拉扯，果肉明显拉长，双光圈与 `softness=92` 滑块正常）；③ `75s` 橘子（外层橘皮已整片剥开大半，露出内部立体 10 瓣纵沟与白色橘络果肉）。 | 无风险；7.18 MB 体积适中，可直接入库推送。 |
| **A6.4 文档与补丁** | **通过** | ① `README.md` 含线上地址 `https://hiwoniu.github.io/soft-fruit/`、平放俯视玩法、三种水果特色、无摄像头触摸回退、本地运行与测试命令、完整 URL 参数表、目录结构及对上游 `yangtianxu920-arch/online-squishy-model`（MIT）的致谢；② `reports/iphone-checklist.md` 完整包含 `plan/02` 第 4 节全部复选框与主观打分项；③ `LICENSE`（MIT 原样保留）与 `DECISIONS.md` 完整；④ `git diff phase-5 -- index.html` 共 12 处 hunk 与 `UPSTREAM-PATCHES.md` 新增第 29–30 条完全对应（总报告 `reports/FINAL.md` 待协调者收尾汇总）。 | 无风险。 |
| **A6.5 & G1–G7 回归与仓库卫生** | **通过** | ① `gesture` 已跑完双引擎全套 82 项（78 passed / 4 skipped / 0 failed），本次独立抽检双引擎 10 项（8 passed / 2 skipped / 0 failed）全部零报错；② `.gitignore` 包含 `test-videos/`，`git ls-files test-videos/` 输出为空（0 个私有视频入库）；③ 全仓扫描 `index.html`、`pages/`、`src/`、`sounds.js` 无 `/` 开头绝对资源路径，完全兼容 GitHub Pages `/soft-fruit/` 子路径。 | 无风险。 |
