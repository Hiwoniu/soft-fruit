# 阶段 4 交叉复核（map，只读）

独立重跑：`BASE_URL=http://localhost:8108 npx playwright test phase4- online-g5 --project=chromium --workers=1` → 6/6 通过（3.3min）。

| 项 | 结论 | 数值 |
|---|---|---|
| A4.1 | 通过 | 采样 1026 帧，同时 2 触点 154 帧（两个都是 grab 146 帧），最多 2 个 |
| A4.2 | 宽口径通过 / 严格口径不通过 | 9 个轮次（按 A2.8，distance 比 1.43–5.07，全部满足≥1.3），stretch 峰值≥1.3 的 4/9（2.39/1.96/2.67/2.92），其余 5 轮恒 1；总峰值 2.92 |
| A4.3 | 通过 | 松手 2s：stretch 1.000，extent 1.002，deform 0.025/0.034（仅 2 次松手可判） |
| A4.4 | 通过 | 阈值 1.3：回调 4 次（1.326–1.344），tornCount 4；默认关时 0 |
| A4.5 | 通过 | 1149 帧 vertexFinite 全 true；质心最大 2.09 |
| G5 online-g5 | 通过 | 10/10 pinch 命中，errors 空 |
| UPSTREAM 19–23 vs diff | 通过 | phase-3..HEAD 的 index.html 14 个 hunk 均能对应 19(handReach/switchHandTool/onDown)、20(substep 夹紧+handActive 声明)、21(frame/advance/stretch)、22/23(squishy API、deformMax/shapeExtent/setZoomKeep) |

## A4.2 口径评估
验收原文「A2.8 认出的有效轮次里 stretch 峰值≥1.3」。A2.8 自身只要求 ≥2 轮 distance 比≥1.3，所以“≥2 轮 stretch≥1.3”与它对称、可接受；但严格“每个有效轮次”读法下 5/9 不过。
5 个 stretch=1 的轮次：时长 0.37–1.0s（1,2,3,8,9 轮），原因是 ①手触点要 depth>0.55·maxDepth 才算攥住（force=1 约 1.2s）；②第二只手没命中。V06 里手经常出画，所以这些短轮次是素材特性。
## 真机风险
- “攥住需约 1.2s”对真机偏慢：用户真实抓握 0.3–0.8s 就开始拉，会出现“拉不动、先没反应再突然拉长”。建议：手触点 held 阈值 0.55→0.35，或手触点深度逼近速率提高（rate×2），目标是 force=1 后 ≤0.4s held；同时保持 tograb 不重置 held。
- 时长<0.5s 的抓取（含误捏）不应触发拉断，需 held 后才计 stretch（现状已是）。
- 双手 autoplace/fitSpan 只用于测试回放；真机无 autoplace，玩具固定在屏幕中央，两手相距远时靠 reach 2.2 拉取，建议真机测一次。
