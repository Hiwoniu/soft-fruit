# 阶段 3 接口约定（协调者定，成员按此对接）

## 文件归属（一个文件同一时间只有一个人改）
| 文件 | 归属 |
|---|---|
| index.html、UPSTREAM-PATCHES.md | squish |
| src/bridge.js、src/input.js、src/hand/shadow.js、src/test-api.js | bridge（成员 map 担任） |
| tests/e2e/phase3-*.spec.js、reports/phase-3/（除本文件） | qa（成员 gesture 担任） |
| src/hand/*.js 其余、vendor/ | 不改，有问题找协调者 |

## index.html 暴露（squish 负责实现）：window.squishy
```js
window.squishy = {
  ready: Promise,                       // 玩具和渲染就绪
  down(id, clientX, clientY, tool),     // tool: 'pinch' | 'grab'；返回 true=射线命中并生成触点，false=打空
  move(id, clientX, clientY),
  up(id),
  setForce(id, force),                  // 0~1，手控制触点的目标深度 = force*maxDepth
  switchTool(id, tool),                 // 同一触点 pinch<->grab：保留锚点，换手指，不重做射线
  state(),                              // { touches:[{id,tool,fingers,depth,force,anchor:{x,y,z}(世界坐标),screen:{x,y}}], maxPress, centroid:{x,y,z}, stretch(阶段4起), toy }
  placeAt(clientX, clientY),            // autoplace：把玩具中心移到该屏幕位置（世界平面上平移）
  onFrame(fn),                          // 每个渲染帧回调 fn(dt)
  loadToy(name),                        // 原版玩具 key（如 'crisp'），阶段5 起支持 orange/peach/grape
  mode: 'topdown' | 'ar',
}
```
- 原版 UI（菜单、鼠标/触摸）保持可用。手控制触点用 id 形如 'hand:<handId>'，鼠标原有 pointerId 不受影响；手控制触点不设 `fixed`，深度由 force 控制。
- 无参数打开 index.html 仍是原版菜单（G6）。带 `?input=…` 或 `?toy=…` 时：直接进入指定玩具（?toy 缺省用 'crisp'）并启动手输入。
- 俯视相机：固定、关闭 OrbitControls 拖动，角度 60~75°，干净桌面背景；`?facing=environment` 为 AR 模式：`<video>` 铺满底层 + three 透明画布，备用，只要不报错。
- `?test=1` 时挂 `window.__fruitTest`（见 plan/01 1.5 节），其中 toyState()/touches()/perf()/errors() 由 src/test-api.js 汇总（读 squishy.state()），页面 wire 在 index.html 末尾一行 `import('./src/input.js')`，其余输入逻辑都在 input.js。

## src/input.js（bridge 负责）
`import('./src/input.js')` 后自行按 URL 参数（input/src/speed/debug/autoplace/test/facing/toy）：创建输入源（复用 src/hand/sources.js、tracker.js、gestures.js、mapping.js）→ 手势事件 → bridge.js → window.squishy；渲染虚拟手影（shadow.js）；`?debug=1` 时角落摄像头小窗 + 状态文本；`?autoplace=1` 时在第一次 pinchstart/grabstart 时调用 squishy.placeAt。坐标约定：手势事件=用户视角归一化，mapping 默认不翻转（见 DECISIONS.md）。bridge 对 <150ms 的 pinch 在“触发爆开/剥皮”（后续阶段）时忽略；本阶段仍直接 down。
- `pinchend reason:'tograb'` 不 up，等同帧 grabstart(from:'pinch') → squishy.switchTool。
- `window.__fruitTest.events()` 返回手势事件数组；`frameIndex()` 返回输入已处理帧数；`ready` 为 Promise。
- 回放结束后保持页面状态，`__fruitTest.done` 为 true 的 Promise/标志（`replayDone`），便于测试等待。
- 回放的时钟：landmarks 模式按记录时间戳 /speed 播放（real-time）；测试可用 `?speed=4` 等加速。物理 dt 仍按真实渲染 dt。

## 测试（qa 负责）
A3.1 由 map 已有单测覆盖；qa 写 A3.2–A3.8 的 Playwright 用例（chromium 必过，webkit 能跑则跑）。
