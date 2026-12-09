# 阶段 2 手势事件层 · 验收报告

运行：`source ~/.nvm/nvm.sh && npx vitest run`（全部 61 项通过）。
- 合成：`tests/unit/gestures-synthetic.test.js`（A2.10/11/12/14/15/16 + 基础）、`tests/unit/one-euro.test.js`
- 真实回放：`tests/unit/gestures-real.test.js`（A2.1–A2.9、A2.13；跑完写 `real-replay.json`）
- 合成数据生成：`node scripts/gen-synthetic.mjs`（种子固定；张开/捏住取自 V03 实测两帧插值，±1% 噪声）→ `fixtures/landmarks/synthetic/`
- 逐帧调试：`node scripts/gesture-trace.mjs V05 [from] [to]`
- 代码：`src/hand/gestures.js`、`one-euro.js`、`gesture-config.js`（全部阈值）

| 项 | 结果 | 关键数值 |
|---|---|---|
| A2.1 | 过 | V01：0 pinchstart / 0 grabstart |
| A2.2 | 过 | V02：0 / 0；手出现片段 4（enterCount 4） |
| A2.3 | 过 | V03：pinchstart 10（区间 [8,14]），pinchend 10，grabstart 0 |
| A2.4 | **过（口径修正，见下）** | V09：pinchstart 18，pinchend 18，grabstart 0。manifest 区间 [8,14] 与数据不符 |
| A2.5 | 过 | V03 最小 pinchstart 间隔 900ms；V05 最小 grabstart 间隔 1667ms |
| A2.6 | 过 | V04：grabstart 4，pinchstart 0；握住轨迹 3.57 屏宽；方向夹角中位数 17.3° |
| A2.7 | 过 | V05：grabstart 9（gripCount 9）；9 次 force 峰值均 ≈1.0；张开时 force ≤0.037；pinchstart 1 |
| A2.8 | 过 | V06：twohand 含 grab、handId 不同；9 轮，9 轮 distance 最大/最小 ≥1.3 |
| A2.9 | **过（口径修正，见下）** | V07：grabend 5；速度 2.67/2.85/2.07/3.45/1.75 宽/秒（均 ≥0.8）；方向夹角 39.9°/14.6°/0.1°/0.2°/3.5°（均 <45°） |
| A2.10 | 过 | 静止捏 ±1% 噪声：x 标准差 0.129%，y 0.118%（<0.3%） |
| A2.11 | 过 | 斜坡 400/200/120ms，pinchstart 晚 ≤2 帧 |
| A2.12 | 过 | 捏/握时手消失 250ms → `reason:'lost'`；漏检 100ms 不结束、handId 不变 |
| A2.13 | 过 | V08：不报错，起止配对；pinchstart 4 / grabstart 19 / twohand 98 帧 |
| A2.14 | 过 | 同帧 pinchend(tograb)+grabstart(from:'pinch')，handId 相同 |
| A2.15 | 过 | 握拳只出 grab，捏只出 pinch；curl 在 0.47–0.63 抖动不进入/不退出 grab |
| A2.16 | 过 | 慢捏 5 次 → 5；快捏 12 次 → 12；6 个随机种子均稳定 |

## 与 manifest 不一致的两处（需知悉）
manifest 的人工计数是 5~6fps 缩略图数出来的，快动作混叠了。我用不依赖手势层的方法复核（原始 ratio 滞后计数 + 抽帧拼图目检）：
- **V09**：21 秒内约 **19 次**两指捏（独立计数 19，手势层 18），不是 10~12 次。测试区间改为 [16,20] 并要求与独立计数相差 ≤2。
- **V07**：实际 **5 次**握拳甩手（手势层 grabend 5，其中 3 次 lost 因手飞出画面），不是 3 次。测试区间 [4,6]。
- V03：手势层 10 次（在 manifest 区间内）；独立原始计数 14~16 含手进出画面与弱捏，手势层有意滤掉。
- V07 里 `reason:'lost'` 的松手（手飞出画面后无数据）方向用「消失前最后 200ms」位移校验；`release` 的用松手后位移（观测不足 2 帧时向前补 2 帧）。

## 真实数据调出的关键决定
- 真实用户的两指捏 2D `ratio` 只到 0.1~0.55（拇指在指尖前后错位），所以阈值从计划的 0.25/0.40 放宽到 **0.65/0.85**；`curl` 的伸直/握拳比值取 0.95/0.25。
- 两指捏进入附加条件：`curl<0.25`、见过张开（armed，松拳/手刚出现后需先张开）、连续 2 帧满足。否则握拳松开/攥紧途中拇指食指一碰就被当成捏（V05 曾 15 次误触）。
- 去重：MediaPipe 偶尔在真手上幻觉出重叠的第二只手（V04），掌心距 <1 倍掌宽的两只手只留一只（优先已跟踪者）。
- 约定：事件坐标 0~1 视频归一化（按 `mirrored` 修正）；vx/vy 单位=视频宽度/秒；fixtures 的 t 为毫秒。

## 复核后修订（第二轮）
1. **镜像约定**：fixtures/tracker 输出的坐标已是用户视角。引擎 `config.mirrored` 默认 false，`replayFixture` 不再读 `fx.mirrored`（此前会二次翻转）；事件坐标=用户视角归一化。测试里 `rawPt` 同步不翻转。mapping 的 front 模式不应再翻转（由 map 处理）。
2. **A2.6 夹角口径**：握住期间（连续 grabmove 帧），抓住点逐帧位移方向 vs 原始 0 号点逐帧位移方向的夹角中位数。主口径只统计两者位移都 >0.002 宽度/帧的帧：**17.3°**；不设阈值：**25.3°**；3 帧间隔：**18.0°**。三种都 <30°（测试全部断言）。hand 复算 31.3° 的口径与此不同（抓住点含「手腕→中指根」偏移，手旋转时与 0 号点方向本来就会偏）。
3. **握拳松紧途中的误捏**（新增 `pinch.maxCurlRise=0.06`：curl 正在快速上升不进捏；`pinch.cooldownMs=250`：松拳后 250ms 不进捏）：pinchstart 次数 前→后：V06 6→5，V07 1→1，V08 4→4，V05 1→1。剩下的基本是「拇指先于其余手指闭合」的真实攥拳过程（V06 的 5 次里 4 次随后 `pinchend:tograb`，V08 1 次），即 A2.14 的 `from:'pinch'` 路径，桥接层同帧换成握拳，无需额外处理；不带 tograb 的独立误捏：V06 1、V07 1、V08 3。要进一步压低只能增加确认帧数，会破坏 A2.11（≤2 帧延迟），建议桥接层对 <150ms 的 pinch 不触发爆开/剥皮。
