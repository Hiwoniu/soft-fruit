# STATUS

当前：**全部里程碑（阶段 0～6、切换摄像头按钮、真机握拳分级攥爆优先修复、以及 `fruits-8` 五种特色新水果与八水果横向滑动栏）均已全部完成、交叉复核通过、推送到 `main` 并打齐全部标签，GitHub Pages 线上验收全部通过！**

- 在线地址：<https://hiwoniu.github.io/soft-fruit/>
- 最终总报告：[reports/FINAL.md](file:///Users/wn/me-code/soft-fruit/reports/FINAL.md)
- 八种水果验收报告：[reports/fruits-8/README.md](file:///Users/wn/me-code/soft-fruit/reports/fruits-8/README.md)
- 八种水果独立交叉复核：[reports/fruits-8-review.md](file:///Users/wn/me-code/soft-fruit/reports/fruits-8-review.md)
- iPhone 真机验收清单：[reports/iphone-checklist.md](file:///Users/wn/me-code/soft-fruit/reports/iphone-checklist.md)
- 演示录屏：[reports/demo.webm](file:///Users/wn/me-code/soft-fruit/reports/demo.webm)（`89.76s`）

## 阶段与版本进度表

| 阶段 / 里程碑 | 状态 | tag | 报告 | 交叉复核 |
|---|---|---|---|---|
| 阶段 0 | 完成 | `upstream-baseline` / `phase-0` | `reports/phase-0.md` | 协调者核验 |
| 阶段 1 | 完成 | `phase-1` | `reports/phase-1.md` | `map` 独立复核 |
| 阶段 2 | 完成 | `phase-2` | `reports/phase-2.md` | `hand` (`reports/phase-2-review.md`) |
| 阶段 3 | 完成 | `phase-3` | `reports/phase-3.md` | `hand` (`reports/phase-3-review.md`) |
| 阶段 4 | 完成 | `phase-4` | `reports/phase-4.md` | `map` (`reports/phase-4-review.md`) |
| 阶段 5 | 完成 | `phase-5` | `reports/phase-5.md` | `hand` (`reports/phase-5-review.md`) |
| 阶段 6 | 完成 | `phase-6` | `reports/phase-6.md` | `map` (`reports/phase-6-review.md`) |
| 八水果扩展 (`fruits-8`) | 完成（线上已生效） | `fruits-8` | `reports/fruits-8/README.md` | `berry` (`reports/fruits-8-review.md` `[PASS]`) |

## 增量更新记录（均已在线上生效）

1. **正式界面「🔄 切换摄像头」按钮（已线上生效）**：提交 `1f77322`，双摄像头下无刷新热切换前置俯视（`user`）与后置 AR（`environment`），`localStorage` 记忆、URL `?facing=` 优先、单摄像头隐藏、失败自动回退零报错。
2. **【优先】真机五指合拢握拳分级攥爆修复（已线上生效）**：
   - 提交 `3b8537e`：重标定 `grab` 力度映射（`grabLo=0.55, grabHi=0.82` + 五指指尖聚拢弯曲补偿，正常握拳即达 `≥ 0.90 ~ 1.0`）；
   - 命中容差扩大到 **`1.5×` 水果屏幕半径**（握在水果附近即算抓住，移动中也可补抓）；
   - 手影光圈外圈新增随爆开进度动态填满的 **SVG 环形进度条**（填满即爆）；
   - 按水果分级攥爆：葡萄/樱桃最易（`0.2~0.3s` 即爆），未剥皮橘子用力攥满 `1s` 带皮爆开（剥完 `350ms`），桃子/草莓/西瓜需攥更久更狠（`force > 0.75` 持续 `1.2s`），柠檬只喷汁不爆；
   - `?debug=1` 实时显示 `ratio / curl / force / hit / burstProg`。
3. **新增 5 种特色水果与 8 水果横向滑动切换栏（`fruits-8`，提交 `b0affc2`，已线上生效）**：
   - **🍓 草莓（`defaultSoftness: 78`）**：心锥形凹窝金籽表面 + 3D 星形翠绿六叶蒂；常规握拳压出鲜红果汁并留深压痕而不误爆（长死攥满 `1.2s` 可爆）；两指捏住顶部绿叶蒂外拉可将整朵叶蒂拔掉抛落盘面（`calyxRemoved`）。
   - **🍌 香蕉（`defaultSoftness: 52` → 剥完 `94`）**：月牙弯长五棱造型；两指捏从顶端往下拉可沿长边一条条向下剥开 5 条香蕉皮（`peelMode: 'strip'`）；剥完果肉自动变极软，握拳即被塑性捏扁成香蕉泥（`flattened`）。
   - **🍉 西瓜三角瓣（`defaultSoftness: 64`）**：立体三角切瓣造型；`vertStiff` 空间非均匀刚度实现外弧虎纹绿白皮硬（`3.2×`）、内侧红沙瓤软（`0.55×`）；握拳攥瓤挤出大量红色西瓜汁；双手拉扯沿中线掰成 V 形左右两半并显露 12 颗 3D 乌黑西瓜籽（`split: true, exposedSeeds: 12`）。
   - **🍋 柠檬（`defaultSoftness: 16`）**：双端乳突尖嘴油胞黄柠檬；`forceGate: 0.86` 极硬高门槛需 `force` 接近 `1` 才挤得动；每次用力挤朝手移动方向高速喷出黄色小水珠（`squirtCount`），多次挤压后累积收缩变瘪（`deflation`），无论怎么死攥**绝不爆开**。
   - **🍒 樱桃（`defaultSoftness: 74`）**：左右两颗小巧玛瑙红樱桃连在一根 3D 翠绿 Y 形果梗与小叶上；可分别独立捏爆（单颗一捏即爆，爆第 1 颗时另 1 颗仍完好挂在梗上），两颗都爆后 3D Y 形绿梗脱离并受重力掉落桌面（`stemDropped: true`）。
   - **底部 8 水果横向滑动栏与全量验收**：`#fruit-dock` 在手机窄屏下单行平滑横滚容纳全部 8 种水果并自动居中与同步默认柔软度；24 次高频循环切换零 3D 残留零内存泄漏；Vitest `71/71` + Playwright Chromium & WebKit 双浏览器全量回归 100% 通过；`berry` 独立交叉复核 `[PASS]`；`https://hiwoniu.github.io/soft-fruit/` 线上 8 水果加载与摄像头切换实测 `4/4` 全过。
