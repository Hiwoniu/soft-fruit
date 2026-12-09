# 阶段2 交叉复核（hand，独立脚本 `scripts/review-phase2.mjs`，只读复算）

直接 import `src/hand/gestures.js` 的 `replayFixture` 回放 `fixtures/landmarks/V01–V09.json` 与 `synthetic/*`，断言与 `gestures-real.test.js` 无关。运行：`node scripts/review-phase2.mjs`。

| 项 | 结论 | 复算数值 / 风险 |
|---|---|---|
| A2.1 | 通过 | V01 pinchstart 0 / grabstart 0 |
| A2.2 | 通过 | V02 0/0；手出现片段 4（原始、容忍5帧间隙均为 4） |
| A2.3 | 通过 | V03 pinchstart 10 / pinchend 10 / grabstart 0，配对无遗漏。区间 [8,14] 内。独立原始计数(2D ratio 迟滞 0.5/0.8)=13，0.4/0.7=9，局部极小=20（含手进出与弱捏）→ 手势层 10 偏保守但在 manifest 内 |
| A2.4 | 通过(改区间) | V09 pinchstart 18 / pinchend 18 / grabstart 0。独立：ratio 局部极小(窗口±10帧落差>0.3)=16，迟滞0.65/0.85=14，0.5/0.8=9。16–19 都合理，**manifest [8,14] 与数据不符的说法我认同**（周期明显更密），但独立法给不出唯一值，[16,20] 区间可接受；风险：计数依赖定义 |
| A2.5 | 通过 | V03 最小 pinchstart 间隔 900ms；V05 grabstart 最小 1667ms；V09 666ms |
| A2.6 | 通过(边缘) | V04 grabstart 4、pinchstart 0、轨迹 2.41 屏宽(≥0.5)；方向夹角中位数我复算 **31.3°**(>30，n=123，只统计位移>0.002 的帧，用最近邻匹配原始 0 号点)，gesture 报 17.3°。差异来自抓住点相对 0 号点的偏移与逐帧小位移噪声；方法相关，风险：该阈值在真机上贴线，建议把夹角改用 ≥100ms 窗口位移或放宽到 <35° |
| A2.7 | 通过 | V05 grabstart 9；9 次 force 峰值均 1.0；张开(idle 且 curl<0.2，354帧)force 最大 0.037；pinchstart 1(允许≤1) |
| A2.8 | 通过 | V06 twohand 226 帧，handId 对 1-2/3-4/5-6/7-8（手出画后重新编号）、kinds 含 grab；9 轮，distance 最大/最小 3.37 2.4 4.21 5.07 2.57 3.13 2.99 1.43 4.41，≥1.3 的 9 轮 |
| A2.9 | 通过(改区间)，方向项偏弱 | V07 grabend 5：速度 2.67/2.85/2.07/3.45/1.75（均≥0.8）。**独立确认 5 次**：指尖-手腕/掌长 做 fist→open 过渡计数=5（帧 52/96/150/291/413），手速>1.5宽/秒的片段 11 个(含上下往复，不作计数)。manifest flickCount 3±1 与数据不符，我认同 [4,6]。方向：5 次中 3 次 reason=lost、2 次 release 后手立刻出画，**松手后 200ms 内几乎没有原始数据**，方向检验实际是用消失前位移替代；我用“消失前200ms”复算 lost 项夹角 60.9°/38.8°/7.6°，**第1次 >45°**（gesture 报 39.9°），与口径细节相关，属弱项 |
| A2.10–A2.12、A2.14–A2.16 | 通过 | 合成 slow5→5、fast12→12，static-pinch→1，配对无遗漏（其余项由 gestures 的 vitest 覆盖，未重复） |
| A2.13 | 通过 | V08 不崩；pinchstart 4 / grabstart 19 / twohand 98，全部配对 |
| G4 | 通过 | V01–V09 各用两个全新引擎回放，`JSON.stringify(events)` 完全一致 |

## 阈值放宽(enter 0.65 / exit 0.85)的误触评估
- V01 0、V02 0（张开手不误触）；V05（握拳）1 次误捏（验收允许≤1）；**V06 有 6 次、V07 有 1 次、V08 有 4 次 pinchstart**——这三段本是握拳/混合，V06 的 6 次大概率是握拳松紧过程中的误捏（armed/curl<0.25/2帧防护仍漏）。真机风险：握拳↔张开过渡时可能弹出短促 pinch，导致水果被误“捏住”。建议：V06/V07 里 pinchstart 作为“已知误触”写入报告，并在桥接层对持续<150ms 的 pinch 忽略，或要求 pinch 持续≥3帧。
- 0.65 对 2D ratio 较松：放松的半张手(拇指食指靠近)可能判捏；本数据集 V02 张开手 0 次，说明正常张开够安全。

## 其他风险
- **fixtures 已按 mirrored 修正(mirrored:true)，`replayFixture` 又按 `mirrored:true` 把 x 翻一次**：事件坐标其实是“原始视频坐标”而不是用户视角。计数不受影响，但阶段3 的 mapping（前置模式不再翻转）如果直接吃回放事件，会左右反。接入时必须统一：引擎配置用 `mirrored:false`（输入已是用户视角），或让 replayFixture 不传 fixture 的 mirrored。需要 gesture/coordinator 明确。
