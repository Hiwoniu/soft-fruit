# 阶段 5 三种水果 · QA 验收报告（gesture 负责）

## 1. 运行方式与涵盖文件

```bash
source ~/.nvm/nvm.sh
node scripts/serve.mjs 8104 &
BASE_URL=http://localhost:8104 npx playwright test phase5-fruits smoke online-g5 phase3-view --project=chromium --workers=1
npx vitest run
```

- 阶段 5 验收测试：`tests/e2e/phase5-fruits.spec.js`（A5.1–A5.12 + G3/G4，11 个用例全过）
- 适配更新测试：`tests/e2e/smoke.spec.js`（A0.2/A0.3/G6 正式模式 + `?classic=1`）、`tests/e2e/phase3-view.spec.js`（A3.8/G6 适配）、`tests/e2e/online-g5.spec.js`（G5 三种水果切换加载校验）
- 合成剥皮数据生成：`scripts/gen-peel-synthetic.mjs` → `fixtures/landmarks/synthetic/orange-peel.json`（从 V03 真实张开/捏住两帧插值，围绕中心 12 个方位角两指捏住外拉，585 帧，固定随机种子 508 保证确定性）
- 数值日志：`reports/phase-5/results.log`

---

## 2. A5.1–A5.12 及通用项验收结果

| 验收项 | 状态 | 关键实测数值 |
|---|---|---|
| **A5.1 柔软度** | **通过** | V05 回放（`?toy=peach`）：`softness=0` 时 `maxPress` 峰值 **0.0874**、松手平均恢复耗时 **53 ms**；`softness=100` 时 `maxPress` 峰值 **1.000**（峰值比 **11.44× ≥ 1.5×**）、平均恢复耗时 **1238 ms**（**23.4×** 恢复时间） |
| **A5.2 爆开触发** | **通过** | V07 回放（`?toy=grape&autoplace=1`）：触发爆开 **5 次**（每次 `burst: true`；阶段 2 已用抽帧与独立计数确认 V07 实为 5 次握拳甩手，manifest 缩略图记 3 approx） |
| **A5.3 爆开方向** | **通过** | V07 5 次爆开：第 4 次手几乎不动（`speed=0.027 < 0.08` 屏宽/秒，按标准豁免）；其余 4 次运动中爆开（`speed = 0.395 / 0.572 / 0.104 / 1.754`），`burstDir` 屏幕投影与手速方向夹角均为 **0.0° < 60°** |
| **A5.4 不误爆** | **通过** | `peach` 在 V04/V05：`0 / 0` 次爆开；未剥完 `orange` 在 V04/V05：`0 / 0` 次爆开（V05 `peeled=1 < 10`）；`grape` 在 V03 两指轻捏：`0` 次爆开 |
| **A5.5 葡萄** | **通过** | V05 回放（`?toy=grape`）：`grabstart = 9` 次，触发爆开 **9/9 次**，活跃汁液粒子峰值 `particleCount = 60 > 0` |
| **A5.6 桃子拉扯** | **通过** | V06 回放（`?toy=peach`）：双手拉扯 `stretch` 峰值 **7.196 ≥ 1.5**，跨过阈值 `1.8` 自动触发撕开 **2 次**（`torn: true`），喷出桃汁粒子 `particleCount = 44 > 0` |
| **A5.7 桃子指印** | **通过** | V05 回放（`?toy=peach`，默认柔软度 `92`）：8 个可测松手满 1 秒时刻 `maxPress` 达 **1.000 > 0.1**，深指印清晰保留 |
| **A5.8 橘子剥皮** | **通过** | 完整方案（未走降级）：回放 `fixtures/landmarks/synthetic/orange-peel.json`（`?toy=orange`），前 1/3 阶段即 `peeled >= 1`，完整回放 **`peeled = 10 / 10`（`peelTotal = 10`）**，脱落小碎片 `180 / 180` |
| **A5.9 复原** | **通过** | 点击 UI 右上角 `↻ 再来一个`（`#fruit-respawn`）后葡萄立即复原（`burst: false, maxPress: 0.005, particleCount: 0`）；葡萄爆开、桃子撕开、橘子剥完爆开后静置 **3 秒**均自动复原到初始态（`burst: false, torn: false, peeled: 0`） |
| **A5.10 切换** | **通过** | 葡萄 / 桃子 / 橘子通过底部 UI 按钮来回切换 10 轮（30 次）：零报错；`performance.memory.usedJSHeapSize` 预热后 **24.80 MB → 24.80 MB**（增长比 **1.000**，无纹理/几何泄漏） |
| **A5.11 截图自查** | **通过** | `reports/phase-5/` 生成 3 种水果 × 4 张关键画面共 **12 张 PNG**，已逐张看图核验（详见第 3 节） |
| **A5.12 退回触摸** | **通过** | 模拟拒绝摄像头权限（`NotAllowedError`）：零 `console.error` / 未捕获异常，顶部显示提示「`摄像头未开启，已退回触摸/鼠标操作`」，鼠标点击底部三水果按钮并按压拖动三种水果均正常生效（`maxPress = 1.0`） |
| **G3 / G4 / G5 / G6** | **通过** | `errors()` 全程为空；`orange-peel.json` 两次独立回放 300 个事件逐字节一致（`peeled: [10, 10]`）；`smoke.spec.js` 断网零外部请求 + 无参数正式模式与 `?classic=1` 鼠标操作均通过；`online-g5.spec.js` 三水果加载通过 |

---

## 3. A5.11 12 张关键画面看图自查记录

所有截图位于 `reports/phase-5/`（390×780 手机竖屏视口，俯视木纹桌面背景 + 右侧柔软度滑块 + 底部三水果切换栏 + 右上角「↻ 再来一个」与声音开关）：

1. **葡萄（默认柔软度 68）**
   - `grape-1-intact.png`：深紫色半透明圆润葡萄位于托盘中央，表面带高光与果粉质感。
   - `grape-2-pinch.png`：两指捏住中部，表皮局部微裂露出内层粉紫果肉。
   - `grape-3-pull.png`：双手向两侧拉扯，果皮横向裂开，果肉横向拉伸。
   - `grape-4-burst.png`：爆开瞬间，果皮崩裂，数十颗紫红色立体汁液水珠向画面四周飞溅。
2. **桃子（默认柔软度 92）**
   - `peach-1-intact.png`：饱满粉白渐变水蜜桃，带纵向桃缝线与柔和天鹅绒哑光绒毛质感。
   - `peach-2-pinch.png`：单手握拳用力按压，中心留下清晰的深凹陷指印坑与褶皱。
   - `peach-3-pull.png`：双手抓住向两侧横向拉扯，果肉明显横向拉长变形并伴随汁珠渗出。
   - `peach-4-burst.png`：拉伸超过 `1.8` 阈值后从中间撕裂开洞，蜜桃色汁液粒子向两侧喷溅。
3. **橘子（默认柔软度 45，整片剥皮完整方案）**
   - `orange-1-intact.png`：扁圆橙色柑橘，外层果皮覆盖，呈现 10 瓣轮廓与油胞光泽。
   - `orange-2-pinch.png`：两指捏住右侧一片果皮向外拉动，整大片果皮从果肉表面连片掀起外翻，底下露出浅橙色果肉。
   - `orange-3-peel.png`：剥开多片果皮（2 大片果皮正在向画面外翻滚掉落），底下清晰露出一瓣一瓣带白色橘络纵沟的橘子果肉。
   - `orange-4-burst.png`：10 片果皮全部剥完后触发爆开，裸露的橘肉压扁开裂，橙色汁液水珠沿爆开方向四散飞溅。

---

## 4. 新增决定与遗留说明

- 已追加至 `DECISIONS.md`：`scripts/gen-peel-synthetic.mjs` 从 V03 真实手型围绕中心 12 个方位生成两指捏外拉合成序列（`orange-peel.json`），在无 `autoplace` 下测试橘子 10 大片果皮整片剥离（未用降级方案）。
- V07 爆开次数为 5 次（与阶段 2 独立复核的 5 次真实甩手完全一致，第 4 次手几乎不动豁免方向角，其余 4 次方向夹角 `0.0°`）。
