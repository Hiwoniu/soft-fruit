# 阶段 2 报告：手势事件层

详细数值表见 [phase-2/README.md](phase-2/README.md)，交叉复核见 [phase-2-review.md](phase-2-review.md)。

## 做了什么
`src/hand/{one-euro,gestures,gesture-config}.js`：handId、One Euro 平滑、ratio/curl、握拳优先双阈值、两指捏、捏转握同帧换、force、速度、twohand、丢手 150ms。合成数据生成脚本 `scripts/gen-synthetic.mjs` → `fixtures/landmarks/synthetic/`。

## 验收（tests/unit/gestures-real.test.js、gestures-synthetic.test.js、one-euro.test.js；61 项全过）
A2.1–A2.16 全部通过，关键数值：V01 0/0；V02 4 段；V03 pinchstart 10（区间 [8,14] 内）；V05 grabstart 9、force 峰≈1/张开≤0.04；V04 grab 4、轨迹 3.57 屏宽、夹角中位 17°；V06 9 轮拉合；V07 grabend 5；V08 不崩；合成慢捏 5 / 快捏 12 精确；平滑抖动 σ 0.13%；延迟 ≤2 帧。G4：V01–V09 两次回放事件序列完全一致（复核成员独立验证）。

## ⚠ 与 manifest 不一致的两处（醒目）
- V09：manifest 区间 [8,14]，实测约 **19 次**两指捏（手势层 18；我独立用 ratio 时间序列看到约 1 次/秒的均匀周期共 19 次；复核成员同样得 16–19）。测试区间改为 [16,20]。
- V07：manifest flickCount 3±1，实测 **5 次**（复核成员独立确认）。测试区间 [4,6]。
- manifest 计数是 5–6fps 缩略图人工数的，快动作混叠。V03 的 10 次在 manifest 区间内。用户不重录，所以按数据本身验收，已写入 DECISIONS.md。

## 其它决定
- pinch 阈值放宽到 enter 0.65 / exit 0.85（真实 2D ratio 只到 0.1–0.55），并加 armed、curl<0.25、连续 2 帧、松拳冷却防握拳误捏。
- 镜像约定：坐标=用户视角，引擎不再翻转，mapping 默认 flipX=false。

## 遗留 / 风险
- 握拳松紧途中仍有少量误捏（V06 5、V08 4、V07 1，多数随后走 tograb）。桥接层对 <150ms 的 pinch 不触发爆开/剥皮。
- V04 方向夹角口径依赖算法（17°–31°），已在报告里写明三种口径。
- A2.9 的 lost 型松手方向用“消失前 200ms”近似。
