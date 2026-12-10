// 手输入总装（阶段 5 + 阶段 6 性能解耦 + 前后置摄像头热切换）：
// 输入源 → (tracker 640px 降采样 + 非阻塞解耦推理) → gestures → bridge → window.squishy；
// 虚拟手影；水果 HUD (ui.js)；?debug 小窗（含 trackMs/physicsMs/renderMs/fps/substeps）；?test=1 → __fruitTest。
// - ?classic=1 时完全不启动（保持原版 30 个捏捏菜单）。
// - 无参数正式模式下：挂载水果 HUD，默认尝试摄像头（URL ?facing= 优先，否则沿用 localStorage 记忆，默认 user 前置）；
//   摄像头不可用/被拒绝时绝不 console.error、不加载 MediaPipe wasm/task，自动显示退回触摸/鼠标提示（A5.12 + A0.3）。
// - 摄像头模式下若检测到 >=2 个视频输入设备，右上角显示「切换摄像头」按钮，支持 user(平放俯视) ↔ environment(后置 AR)
//   无刷新热切换（停旧流 → 新 facingMode getUserMedia → 同步切换 mirrored / mapping / squishy.setMode → 记入 localStorage）；
//   切换失败时提示并自动回退到原摄像头，绝不 console.error。
import {
  CameraSource,
  countVideoInputs,
  createSourceFromParams,
  resolveCameraFacing,
  saveCameraFacing,
} from './hand/sources.js';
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

  let squishy = null;
  let source = null;
  let tracker = null;
  let engine = null;
  let bridgeRef = null;
  let shadow = null;
  let ui = null;
  let dbg = null;
  let currentFacing = resolveCameraFacing(params);
  let ar = params.has('facing') ? params.get('facing') === 'environment' : false;
  let vw = 640;
  let vh = 480;
  let deviceCount = 0;
  let switching = false;
  let sessionEpoch = 0;

  const mapOpts = () => ({ mode: ar ? 'ar' : 'front', screenW: innerWidth, screenH: innerHeight, videoW: vw, videoH: vh });
  const toScreen = (x, y) => videoToScreen({ x, y }, mapOpts());

  let resolveReady; const ready = new Promise((r) => (resolveReady = r));
  if (wantTest) installTestApi({
    ready,
    events: () => state.events,
    frameIndex: () => state.frameIndex,
    replayDone: () => state.replayDone,
    grabs: () => state.bridge?.grabs ?? [],
    perfFrame: () => ({ trackMs: avgTrackMs(), fps: state.fps }),
    cameraState: () => ({
      active: !!(source && source.kind === 'camera' && !source._stop),
      kind: source?.kind ?? null,
      facing: source?.kind === 'camera' ? currentFacing : null,
      mirrored: tracker ? !!tracker.mirrored : (source ? !!source.mirrored : null),
      mappingMode: ar ? 'ar' : 'front',
      squishyMode: squishy?.mode ?? null,
      deviceCount,
      videoW: vw,
      videoH: vh,
    }),
    mapRawPoint: (rawX, rawY) => {
      const isMirrored = tracker ? !!tracker.mirrored : !!source?.mirrored;
      const ux = isMirrored ? (1 - rawX) : rawX;
      return toScreen(ux, rawY);
    },
  });

  try {
    squishy = await waitSquishy();
    if (!squishy) {
      if (wantTest) console.error('window.squishy 未就绪');
      resolveReady(false);
      return;
    }
    await squishy.ready;

    let onSwitchCameraRef = null;
    ui = createFruitUI({
      squishy,
      params,
      onBeforeSwitchFruit: () => { bridgeRef?.releaseAll?.(); },
      onSwitchCamera: () => onSwitchCameraRef?.(),
    });
    squishy.onFrame?.(() => ui?.sync());

    if (!wantSource) {
      resolveReady(true);
      return;
    }

    source = createSourceFromParams(params);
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

    if (source.kind === 'camera') {
      currentFacing = source.facing || currentFacing;
      ar = currentFacing === 'environment';
      squishy.setMode?.(ar ? 'ar' : 'topdown');
      ui?.setCameraReady();
      deviceCount = await countVideoInputs();
      ui?.setCameraSwitchState({ visible: deviceCount >= 2, facing: currentFacing, busy: false });
      navigator.mediaDevices?.addEventListener?.('devicechange', async () => {
        if (!source || source.kind !== 'camera' || source._stop) return;
        deviceCount = await countVideoInputs();
        ui?.setCameraSwitchState({ visible: deviceCount >= 2, facing: currentFacing, busy: switching });
      });
    } else {
      ar = params.get('facing') === 'environment';
    }

    vw = source.width || source.element?.videoWidth || 640;
    vh = source.height || source.element?.videoHeight || 480;

    const syncArVideo = (srcObj) => {
      const av = document.getElementById('arVideo');
      if (!av) return;
      if (ar && srcObj) {
        av.srcObject = srcObj;
        av.muted = true;
        av.play?.().catch(() => {});
      } else {
        try { av.pause(); av.srcObject = null; } catch {}
      }
    };
    syncArVideo(source.element?.srcObject || null);

    if (source.kind !== 'landmarks') {
      const { createTracker } = await import('./hand/tracker.js');
      tracker = await createTracker({ mirrored: source.mirrored, delegate: params.get('delegate') || 'auto' });
    }
    engine = createGestureEngine({ width: vw, height: vh });

    const bridge = bridgeRef = state.bridge = createBridge({ squishy, toScreen });
    shadow = createShadow();

    // ?debug=1 小窗
    const updateDebugCanvasSize = () => {
      if (!dbg) return;
      const cw = vw >= vh ? 160 : 90;
      dbg._c.width = cw;
      dbg._c.height = Math.round(cw * vh / vw);
    };
    if (params.get('debug') === '1') {
      dbg = document.createElement('div');
      dbg.style.cssText = 'position:fixed;right:8px;top:56px;max-width:calc(100vw - 16px);z-index:60;background:rgba(0,0,0,.68);color:#9f9;font:10.5px/1.35 monospace;padding:5px 7px;border-radius:6px;pointer-events:none';
      const c = document.createElement('canvas'); c.style.display = 'block';
      const t = document.createElement('pre'); t.style.cssText = 'margin:3px 0 0;white-space:pre-wrap';
      dbg.append(c, t); document.body.appendChild(dbg); dbg._c = c; dbg._t = t;
      updateDebugCanvasSize();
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
      if (source?.element && source.kind !== 'landmarks') {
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
      const bProgPct = Math.round(((st.burstProgress ?? bridge.getBurstProgress?.() ?? 0) * 100));
      const canB = squishy.canBurst?.() ?? false;
      const pLine = `fps ${(qp.fps || state.fps || 0).toFixed(0)} sub ${subs} | ${st.toy || '-'} burstProg:${canB || bProgPct > 0 ? bProgPct + '%' : (st.burst ? 'BURST' : 'N/A')}\ntrack ${avgTrackMs().toFixed(1)}ms phys ${(qp.physicsMs || 0).toFixed(1)}ms rend ${(qp.renderMs || 0).toFixed(1)}ms`;
      const snaps = engine.snapshot();
      const hLine = snaps.length
        ? snaps.map((s) => {
            const hit = bridge.isHandHit?.(s.handId) ? 'YES' : 'NO';
            const hp = Math.round((bridge.getBurstProgress?.(s.handId) ?? 0) * 100);
            return `#${s.handId} ${s.state} hit:${hit} ratio:${s.ratio.toFixed(2)} curl:${s.curl.toFixed(2)} force:${s.force.toFixed(2)} prog:${hp}%`;
          }).join('\n')
        : 'hand:none hit:NO ratio:- curl:- force:0.00 prog:0%';
      dbg._t.textContent = `frame ${state.frameIndex}\n${pLine}\n${hLine}`;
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
        const hit = bridge.isHandHit(s.handId);
        const burstProgress = bridge.getBurstProgress(s.handId);
        out.push({ key: 'h' + s.handId, x: p.x, y: p.y, pw: best?.pw ?? 0.15, state: s.state, force: s.force, hit, burstProgress });
      }
      hs.forEach((h, i) => {
        if (h.used) return;
        const p = toScreen(h.c.x, h.c.y / aspect);
        out.push({ key: 'f' + i, x: p.x, y: p.y, pw: h.pw, state: 'idle', force: 0, hit: false, burstProgress: 0,
          tips: [4, 8].map((k) => toScreen(h.lm[k].x, h.lm[k].y)) });
      });
      const fruitRadiusPx = squishy.fruitBounds?.()?.r ?? squishy.state?.()?.fruitRadiusPx ?? 0;
      shadow.update(out, { fruitRadiusPx });
      ui?.sync();
      renderDebugStats(hs);
    }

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

    const startRealtimeSourceLoop = (activeSrc, epoch) => {
      let detecting = false;
      let sourceEnded = false;
      let lastVideoTime = -1;
      activeSrc.onended = () => {
        if (epoch !== sessionEpoch) return;
        sourceEnded = true;
        if (!detecting) finishReplay();
      };
      activeSrc.run(({ image, t }) => {
        if (epoch !== sessionEpoch || detecting) return;
        if (activeSrc.kind === 'video' && Math.abs(t - lastVideoTime) < 1) return;
        lastVideoTime = t;
        detecting = true;
        setTimeout(() => {
          if (epoch !== sessionEpoch) { detecting = false; return; }
          try {
            if (!endedHandled) onFrame(tracker.detect(image, t));
          } catch (err) {
            console.error('tracker.detect 异常：' + (err?.message || err));
          } finally {
            detecting = false;
            if (epoch === sessionEpoch && sourceEnded) finishReplay();
          }
        }, 0);
      });
    };

    const bindCameraSession = (camSrc, facing) => {
      source = camSrc;
      currentFacing = facing;
      ar = facing === 'environment';
      vw = camSrc.width || camSrc.element?.videoWidth || 640;
      vh = camSrc.height || camSrc.element?.videoHeight || 480;
      squishy.setMode?.(ar ? 'ar' : 'topdown');
      syncArVideo(camSrc.element?.srcObject || null);
      if (tracker) {
        tracker.setMirrored(camSrc.mirrored);
        tracker.reset();
      }
      engine = createGestureEngine({ width: vw, height: vh });
      lastPos.clear();
      updateDebugCanvasSize();
      const myEpoch = ++sessionEpoch;
      startRealtimeSourceLoop(camSrc, myEpoch);
    };

    if (source.kind === 'camera') {
      onSwitchCameraRef = async () => {
        if (switching || !source || source.kind !== 'camera') return;
        switching = true;
        const prevFacing = currentFacing;
        const nextFacing = prevFacing === 'user' ? 'environment' : 'user';
        ui?.setCameraSwitchState({ visible: deviceCount >= 2, facing: prevFacing, busy: true });

        // 停掉旧循环与旧视频流，释放手势触点
        sessionEpoch++;
        for (const ev of engine.flush()) { state.events.push(ev); bridge.handle(ev); }
        bridge.releaseAll();
        shadow.update([]);
        syncArVideo(null);
        source.stop();

        const nextSource = new CameraSource({ facing: nextFacing, exactFacing: true });
        try {
          await nextSource.start();
          bindCameraSession(nextSource, nextFacing);
          saveCameraFacing(nextFacing);
          deviceCount = Math.max(deviceCount, await countVideoInputs());
          ui?.setCameraReady();
          ui?.setCameraSwitchState({ visible: deviceCount >= 2, facing: nextFacing, busy: false });
        } catch (switchErr) {
          // 切换失败（没权限、没有该摄像头）：不打 console.error，提示并恢复原摄像头
          nextSource.stop();
          const restoreSource = new CameraSource({ facing: prevFacing, exactFacing: false });
          try {
            await restoreSource.start();
            bindCameraSession(restoreSource, prevFacing);
            ui?.setCameraSwitchState({ visible: deviceCount >= 2, facing: prevFacing, busy: false });
            const msg = switchErr?.code === 'denied'
              ? '没有该摄像头权限，已回到原摄像头'
              : '未检测到该摄像头，已回到原摄像头';
            ui?.showCameraToast(msg);
          } catch {
            restoreSource.stop();
            ui?.setCameraFallback('摄像头未开启，已退回触摸/鼠标操作');
          }
        } finally {
          switching = false;
        }
      };
    }

    if (source.kind === 'landmarks') {
      source.onended = finishReplay;
      source.run(onFrame);
    } else {
      const initialEpoch = ++sessionEpoch;
      startRealtimeSourceLoop(source, initialEpoch);
    }
    resolveReady(true);
  } catch (e) {
    console.error('input.js 启动失败：' + (e?.message || e));
    resolveReady(false);
  }
}
main();
