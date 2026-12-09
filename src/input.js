// 手输入总装（阶段 5 正式模式）：
// 输入源 → (tracker) → gestures → bridge → window.squishy；虚拟手影；水果 HUD (ui.js)；?debug 小窗；?test=1 → __fruitTest。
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
  const state = { events: [], frameIndex: 0, replayDone: false, trackMs: 0, fps: 0, bridge: null };
  let resolveReady; const ready = new Promise((r) => (resolveReady = r));
  if (wantTest) installTestApi({
    ready, events: () => state.events, frameIndex: () => state.frameIndex, replayDone: () => state.replayDone,
    grabs: () => state.bridge?.grabs ?? [], perfFrame: () => ({ trackMs: state.trackMs, fps: state.fps }),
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
      dbg.style.cssText = 'position:fixed;right:8px;top:56px;z-index:60;background:rgba(0,0,0,.6);color:#9f9;font:11px monospace;padding:4px;border-radius:6px;pointer-events:none';
      const c = document.createElement('canvas'); const cw = vw >= vh ? 160 : 90; c.width = cw; c.height = Math.round(cw * vh / vw); c.style.display = 'block';
      const t = document.createElement('pre'); t.style.cssText = 'margin:2px 0 0;white-space:pre-wrap';
      dbg.append(c, t); document.body.appendChild(dbg); dbg._c = c; dbg._t = t;
    }

    const lastPos = new Map();
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const onFrame = (frame) => {
      if (frame.hands?.length) ui?.notifyHandDetected();
      const evs = engine.feed(frame);
      const nowT = performance.now();
      if (state._last) state.fps = 0.9 * (state.fps || 30) + 0.1 * 1000 / Math.max(1, nowT - state._last);
      state._last = nowT;
      if (frame.trackMs != null) state.trackMs = frame.trackMs;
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

    function render(frame) {
      const snap = engine.snapshot().filter((s) => s.state !== 'idle');
      const aspect = vh / vw;
      const hs = (frame.hands || []).map((h) => {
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
      if (dbg) {
        const g = dbg._c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, dbg._c.width, dbg._c.height);
        g.fillStyle = '#fb0';
        hs.forEach((h) => h.lm.forEach((q) => g.fillRect(q.x * dbg._c.width - 1, q.y * dbg._c.height - 1, 2, 2)));
        dbg._t.textContent = `frame ${state.frameIndex}\n` + engine.snapshot().map((s) => `#${s.handId} ${s.state} r${s.ratio.toFixed(2)} c${s.curl.toFixed(2)} f${s.force.toFixed(2)}`).join('\n');
      }
    }

    source.onended = () => {
      for (const ev of engine.flush()) { state.events.push(ev); bridge.handle(ev); }
      bridge.releaseAll();
      shadow.update([]);
      state.replayDone = true;
    };
    if (source.kind === 'landmarks') source.run(onFrame);
    else source.run(({ image, t }) => onFrame(tracker.detect(image, t)));
    resolveReady(true);
  } catch (e) {
    console.error('input.js 启动失败：' + (e?.message || e));
    resolveReady(false);
  }
}
main();
