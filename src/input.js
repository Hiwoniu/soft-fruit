// 手输入总装（阶段 5 + 阶段 6 性能解耦）：
// 输入源 → (tracker 640px 降采样 + 非阻塞解耦推理) → gestures → bridge → window.squishy；
// 虚拟手影；水果 HUD (ui.js)；?debug 小窗（含 trackMs/physicsMs/renderMs/fps/substeps）；?test=1 → __fruitTest。
// - ?classic=1 时完全不启动（保持原版 30 个捏捏菜单）。
// - 无参数正式模式下：挂载水果 HUD，并默认尝试前置摄像头；摄像头不可用/被拒绝时绝不 console.error，
//   也不加载 MediaPipe wasm/task，自动显示「摄像头未开启，已退回触摸/鼠标操作」并保持鼠标/触摸可用（A5.12 + A0.3）。
// - ?test=1 且未指定 ?input= 时：只挂 __fruitTest 与 HUD，不调 getUserMedia。
import { createSourceFromParams } from './hand/sources.js';
import { createGestureEngine } from './hand/gestures.js';
import { videoToScreen } from './hand/mapping.js';
import { createShadow } from './hand/shadow.js';
import { createBridge } from './bridge.js';
import { installTestApi } from './test-api.js';
import { createFruitUI } from './ui.js';

const params = new URLSearchParams(location.search);
const isClassic = params.has('classic');
const wantTest = params.get('test') === '1';
const hasExplicitInput = params.has('input');
// 正式模式下：如果没带 ?test=1，默认尝试摄像头（或显式 ?input=landmarks|video|camera）；带 ?test=1 时仅在显式带 ?input= 时启动输入源
const wantSource = !isClassic && (hasExplicitInput || !wantTest);

async function waitSquishy(ms = 8000) {
  const t0 = performance.now();
  while (!window.squishy && performance.now() - t0 < ms) await new Promise((r) => setTimeout(r, 30));
  return window.squishy || null;
}

async function main() {
  if (isClassic) return;
  const trackMsHist = []; // 最近 120 帧 MediaPipe 推理耗时（ms）；landmarks 模式下为空，均值为 0
  const avgTrackMs = () => (trackMsHist.length ? trackMsHist.reduce((a, b) => a + b, 0) / trackMsHist.length : 0);
  const state = { events: [], frameIndex: 0, replayDone: false, fps: 0, bridge: null };
  let resolveReady; const ready = new Promise((r) => (resolveReady = r));
  if (wantTest) installTestApi({
    ready,
    events: () => state.events,
    frameIndex: () => state.frameIndex,
    replayDone: () => state.replayDone,
    grabs: () => state.bridge?.grabs ?? [],
    perfFrame: () => ({ trackMs: avgTrackMs(), fps: state.fps }),
  });

  try {
    const squishy = await waitSquishy();
    if (!squishy) {
      if (wantTest) console.error('window.squishy 未就绪');
      resolveReady(false);
      return;
    }
    await squishy.ready;

    let bridgeRef = null;
    const ui = createFruitUI({
      squishy,
      params,
      onBeforeSwitchFruit: () => { bridgeRef?.releaseAll?.(); },
    });
    squishy.onFrame?.(() => ui?.sync());

    if (!wantSource) {
      resolveReady(true);
      return;
    }

    const source = createSourceFromParams(params);
    try {
      await source.start();
    } catch (camErr) {
      if (source.kind === 'camera') {
        // 关键容错（CONTRACT 第 2 节 + A5.12 + A0.3）：摄像头无权限/无设备绝不 console.error、不加载 MediaPipe
        ui?.setCameraFallback('摄像头未开启，已退回触摸/鼠标操作');
        state.replayDone = true;
        resolveReady(true);
        return;
      }
      throw camErr;
    }

    if (source.kind === 'camera') ui?.setCameraReady();

    const ar = params.get('facing') === 'environment';
    const vw = source.width || source.element?.videoWidth || 640;
    const vh = source.height || source.element?.videoHeight || 480;
    if (ar && source.element?.srcObject) {
      const av = document.getElementById('arVideo');
      if (av) { av.srcObject = source.element.srcObject; av.muted = true; av.play?.().catch(() => {}); }
    }
    let tracker = null;
    if (source.kind !== 'landmarks') {
      const { createTracker } = await import('./hand/tracker.js');
      tracker = await createTracker({ mirrored: source.mirrored, delegate: params.get('delegate') || 'auto' });
    }
    const engine = createGestureEngine({ width: vw, height: vh });

    const mapOpts = () => ({ mode: ar ? 'ar' : 'front', screenW: innerWidth, screenH: innerHeight, videoW: vw, videoH: vh });
    const toScreen = (x, y) => videoToScreen({ x, y }, mapOpts());
    const bridge = bridgeRef = state.bridge = createBridge({ squishy, toScreen });
    const shadow = createShadow();

    // ?debug=1 小窗
    let dbg = null;
    if (params.get('debug') === '1') {
      dbg = document.createElement('div');
      dbg.style.cssText = 'position:fixed;right:8px;top:56px;z-index:60;background:rgba(0,0,0,.65);color:#9f9;font:11px/1.35 monospace;padding:5px 6px;border-radius:6px;pointer-events:none';
      const c = document.createElement('canvas'); const cw = vw >= vh ? 160 : 90; c.width = cw; c.height = Math.round(cw * vh / vw); c.style.display = 'block';
      const t = document.createElement('pre'); t.style.cssText = 'margin:3px 0 0;white-space:pre-wrap';
      dbg.append(c, t); document.body.appendChild(dbg); dbg._c = c; dbg._t = t;
    }

    const lastPos = new Map();
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    let lastFrame = null;

    const onFrame = (frame) => {
      lastFrame = frame;
      if (frame.hands?.length) ui?.notifyHandDetected();
      if (frame.trackMs != null) {
        trackMsHist.push(frame.trackMs);
        if (trackMsHist.length > 120) trackMsHist.shift();
      }
      const evs = engine.feed(frame);
      const nowT = performance.now();
      if (state._last) state.fps = 0.9 * (state.fps || 30) + 0.1 * 1000 / Math.max(1, nowT - state._last);
      state._last = nowT;
      for (const ev of evs) {
        state.events.push(ev);
        const isStart = ev.type === 'pinchstart' || (ev.type === 'grabstart' && !ev.from);
        if ((ev.type.endsWith('move') || isStart) && ev.handId != null) lastPos.set(ev.handId, { x: ev.x, y: ev.y });
        // CONTRACT 5.3：已爆开且所有触点松开 >= 350ms 后，新 grabstart 先 respawn() 再 autoplace + down
        if (ev.type === 'grabstart' && !ev.from) bridge.maybeRespawnBeforeGrab(ev);
        if (params.get('autoplace') === '1' && isStart) {
          // 单手：玩具移到抓取点。双手：第二只手抓取时玩具移到两手中点（只移动一次，不再 down/up 抖动），
          // 并（若 squishy 提供 fitSpan）按两手间距放大，保证两手都碰得到。
          const others = [...bridge.active.entries()].filter(([id, a]) => a.hit && id !== 'hand:' + ev.handId);
          const me = toScreen(ev.x, ev.y);
          if (!others.length) squishy.placeAt(me.x, me.y);
          else {
            const o = lastPos.get(Number(others[0][0].slice(5)));
            if (o) {
              const os = toScreen(o.x, o.y);
              squishy.placeAt((me.x + os.x) / 2, (me.y + os.y) / 2);
              squishy.fitSpan?.(Math.hypot(me.x - os.x, me.y - os.y));
            }
          }
        }
        bridge.handle(ev);
      }
      state.frameIndex++;
      render(frame);
    };

    function renderDebugStats(hs) {
      if (!dbg) return;
      const g = dbg._c.getContext('2d');
      g.fillStyle = '#111'; g.fillRect(0, 0, dbg._c.width, dbg._c.height);
      if (source.element && source.kind !== 'landmarks') {
        g.save();
        if (source.mirrored) { g.translate(dbg._c.width, 0); g.scale(-1, 1); }
        try { g.drawImage(source.element, 0, 0, dbg._c.width, dbg._c.height); } catch {}
        g.restore();
      }
      g.fillStyle = '#fb0';
      hs.forEach((h) => h.lm.forEach((q) => g.fillRect(q.x * dbg._c.width - 1, q.y * dbg._c.height - 1, 2, 2)));
      const qp = squishy.perf?.() ?? {};
      const st = squishy.state?.() ?? {};
      const subs = qp.substeps ?? st.substeps ?? 6;
      const pLine = `fps ${(qp.fps || state.fps || 0).toFixed(0)} sub ${subs}\ntrack ${avgTrackMs().toFixed(1)}ms phys ${(qp.physicsMs || 0).toFixed(1)}ms rend ${(qp.renderMs || 0).toFixed(1)}ms`;
      const hLine = engine.snapshot().map((s) => `#${s.handId} ${s.state} r${s.ratio.toFixed(2)} c${s.curl.toFixed(2)} f${s.force.toFixed(2)}`).join('\n');
      dbg._t.textContent = `frame ${state.frameIndex}\n${pLine}${hLine ? '\n' + hLine : ''}`;
    }

    function render(frame) {
      const snap = engine.snapshot().filter((s) => s.state !== 'idle');
      const aspect = vh / vw;
      const hs = (frame?.hands || []).map((h) => {
        const lm = h.landmarks, P = (i) => lm[i];
        const cx = (P(0).x + P(5).x + P(9).x + P(17).x) / 4, cy = (P(0).y + P(5).y + P(9).y + P(17).y) / 4;
        const pw = Math.hypot(P(5).x - P(17).x, (P(5).y - P(17).y) * aspect);
        return { c: { x: cx, y: cy * aspect }, pw, lm, used: false };
      });
      const out = [];
      for (const s of snap) {
        let best = null, bd = 0.3;
        for (const h of hs) { if (h.used) continue; const d = dist({ x: s.x, y: s.y * aspect }, h.c); if (d < bd) { bd = d; best = h; } }
        if (best) best.used = true;
        const p = toScreen(s.x, s.y);
        out.push({ key: 'h' + s.handId, x: p.x, y: p.y, pw: best?.pw ?? 0.15, state: s.state, force: s.force });
      }
      hs.forEach((h, i) => {
        if (h.used) return;
        const p = toScreen(h.c.x, h.c.y / aspect);
        out.push({ key: 'f' + i, x: p.x, y: p.y, pw: h.pw, state: 'idle', force: 0,
          tips: [4, 8].map((k) => toScreen(h.lm[k].x, h.lm[k].y)) });
      });
      shadow.update(out);
      ui?.sync();
      renderDebugStats(hs);
    }

    // 即使认手跟不上或无新关键点帧，也在渲染帧刷新 debug 面板里的 fps / substeps（认手与渲染不强制同步，继续沿用最近一帧结果）
    if (dbg) {
      let dbgTick = 0;
      squishy.onFrame?.(() => {
        if ((++dbgTick % 10) === 0 && !lastFrame) renderDebugStats([]);
      });
    }

    let endedHandled = false;
    const finishReplay = () => {
      if (endedHandled) return;
      endedHandled = true;
      for (const ev of engine.flush()) { state.events.push(ev); bridge.handle(ev); }
      bridge.releaseAll();
      shadow.update([]);
      state.replayDone = true;
    };

    if (source.kind === 'landmarks') {
      source.onended = finishReplay;
      source.run(onFrame);
    } else {
      // 阶段 6（6.1）：认手与渲染解耦异步调度。
      // 将 tracker.detect 放进宏任务（setTimeout 0）执行，不直接在渲染 rAF / rVFC 回调内阻塞渲染帧；
      // 若上一帧推理尚未完成或同时间戳重复触发，直接跳过本帧，让 three.js 渲染继续沿用最近一帧的手势触点与手影。
      let detecting = false;
      let sourceEnded = false;
      let lastVideoTime = -1;
      source.onended = () => {
        sourceEnded = true;
        if (!detecting) finishReplay();
      };
      source.run(({ image, t }) => {
        if (detecting) return;
        if (source.kind === 'video' && Math.abs(t - lastVideoTime) < 1) return;
        lastVideoTime = t;
        detecting = true;
        setTimeout(() => {
          try {
            if (!endedHandled) onFrame(tracker.detect(image, t));
          } catch (err) {
            console.error('tracker.detect 异常：' + (err?.message || err));
          } finally {
            detecting = false;
            if (sourceEnded) finishReplay();
          }
        }, 0);
      });
    }
    resolveReady(true);
  } catch (e) {
    console.error('input.js 启动失败：' + (e?.message || e));
    resolveReady(false);
  }
}
main();
