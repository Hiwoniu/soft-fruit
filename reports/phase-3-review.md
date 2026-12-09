# 阶段3 交叉复核（hand）

| 项 | 结论 | 数值 / 风险 |
|---|---|---|
| 单元 `npx vitest run` | 通过 | 6 文件 65 项 |
| 全量 e2e（8105，chromium，workers=1） | 通过 | 21/21，4.5 分钟（smoke 2、hand-phase1 10、phase3 9） |
| A3.2–A3.4、A3.6、G3、G4 | 通过（复跑） | 同 reports/phase-3/README.md |
| A3.7 画面 | 通过（有小瑕疵） | 看了 A3.7-empty/grab/debug、environment、squish_ar/plain/topdown_portrait：默认画面无摄像头画面（只有米色渐变“桌面”+托盘+蛋糕，俯视）；grab 截图蛋糕被攥出形变、抓点有白色光圈；debug 右上角有关键点小窗+“frame/state/ratio/curl/force”文字，手影为灰色圆斑；environment 模式黑底+蛋糕+竖排工具栏无报错（无真实摄像头流所以是黑底，符合预期）。瑕疵：①“桌面背景”只是浅米色渐变，不像桌面，若要求更像桌面需加纹理；②empty 截图托盘圆盘左缘被屏幕裁切（竖屏）；③默认画面里空闲手影不可见（仅有手时才出现）。squish_plain.png 是首页卡片（说明无参数仍是原版首页，G6 OK） |
| A3.8 补丁记录 | 通过 | 用 diff 核对 index.html 与 /tmp/up 原版：35 处 hunk，17 条补丁覆盖全部（feel.fixed 4 处、抓握阈值、maxPress、相机、onDown/grab、touch.hand、advance、frame、enterToy、makeThumbs、末尾 squishy 等），未发现未登记改动。风险：补丁 #8 写“三处+waxUpdate一处”实际 4 处 feel.fixed 改动，描述略粗 |
| A3.5 口径 | **口径偏宽松，严格检查边缘不过** | 我用 squishy 直接 down→setForce(1)→持 0.5s/2s→up，取松手后 0.5/1/1.5/2/2.5s 的 maxPress（scripts/review-a35.mjs）：cake pinch/grab 在 2s 末为 0.056/0.045–0.055（t2000 0.056、0.056、0.045、0.055），**略高于 0.05**；crisp 恒 0.015–0.02（但 crisp 按压峰值仅 0.012–0.79 不稳）。原因：**cake 静置基线 maxPress 本身 =0.054**（crisp 0.018），即 0.05 绝对阈值低于 cake 的静息底噪，且读数在 0.036–0.056 间抖动，所以“窗口内取最小值<0.05”才能通过（最小值恰好碰到抖动低点）。结论：松手后确实回到静息水平（峰值1.0→0.05 量级），物理回弹没问题，但 A3.5 的判据应改为“回到基线+0.02 以内”或“<0.1”，否则靠抖动运气。建议写进报告并改口径 |
| 线上兼容（路径） | 通过 | index.html/pages/src 中无以 `/` 开头的资源引用；importmap `./vendor/three/…`；tracker `new URL(…,import.meta.url)`；e2e 已相对路径 |

风险汇总：A3.5 判据（见上）；A3.2 依赖玩具 cake（crisp 在 force=1 时峰值仅 ≈0.35，A3.2 在 crisp 上不稳）；背景观感。
