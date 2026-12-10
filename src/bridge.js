// bridge：手势事件 → window.squishy 调用（阶段 3 + 阶段 5 + 真机分级攥爆与爆开进度环）。
// 约定：事件坐标=用户视角归一化(0..1)；toScreen(x,y) 给出 {x,y} 屏幕 client 像素（mapping.js 默认不翻转）。
// 触点 id = 'hand:<handId>'。pinchend reason:'tograb' 不 up，等同帧 grabstart(from:'pinch') → switchTool。
// 记录每次抓取是否命中（squishy.down 返回值）：bridge.grabs。

export function createBridge({ squishy, toScreen, onGrab = null }) {
  const active = new Map(); // id -> { handId, tool, hit, startT, lastT, hist, progress, everAbove60, bursted, lastF, lastS }
  const grabs = [];         // { handId, tool, hit, t, x, y, from? }
  const pendingToGrab = new Set();
  let lastAllReleasedT = null;
  const idOf = (h) => 'hand:' + h;

  const hasAnyHit = () => {
    for (const a of active.values()) if (a.hit) return true;
    return false;
  };

  function currentToy() {
    try {
      const st = squishy.state?.();
      return st?.toy ?? st?.name ?? null;
    } catch {
      return null;
    }
  }

  function resolveBurstSpec() {
    if (typeof squishy.getBurstSpec === 'function') {
      return squishy.getBurstSpec();
    }
    const can = !!squishy.canBurst?.();
    if (!can) return { canBurst: false, minForce: 1, holdMs: Infinity, allowPinch: false };
    const toy = currentToy();
    if (toy === 'grape' || toy === 'cherry') {
      return { canBurst: true, minForce: 0.60, holdMs: 300, allowPinch: true, pinchMinForce: 0.68, pinchHoldMs: 320 };
    }
    return { canBurst: true, minForce: 0.60, holdMs: 400, allowPinch: true, pinchMinForce: 0.70, pinchHoldMs: 400 };
  }

  function syncBurstProgress() {
    let maxP = 0;
    for (const a of active.values()) {
      if (a.hit && !a.bursted && a.progress > maxP) maxP = a.progress;
    }
    squishy.setBurstProgress?.(maxP);
    return maxP;
  }

  function getBurstProgress(handId = null) {
    if (handId != null) {
      const a = active.get(idOf(handId));
      return a && a.hit ? a.progress : 0;
    }
    let maxP = 0;
    for (const a of active.values()) if (a.hit && a.progress > maxP) maxP = a.progress;
    return maxP;
  }

  function isHandHit(handId) {
    const a = active.get(idOf(handId));
    return !!(a && a.hit);
  }

  // 当 burst === true 且所有触点已释放 >= 350ms 时，遇到新的 grabstart 先 respawn()
  function maybeRespawnBeforeGrab(ev) {
    if (ev.type !== 'grabstart' || ev.from === 'pinch') return false;
    if (hasAnyHit()) return false;
    const st = squishy.state?.();
    if (!st?.burst) return false;
    const t = ev.t ?? performance.now();
    if (lastAllReleasedT != null && t - lastAllReleasedT < 350) return false;
    squishy.respawn?.();
    return true;
  }

  function initTrack(handId, tool, hit, ev, s) {
    const t = ev.t ?? 0;
    const f = ev.force ?? 0;
    return {
      handId,
      tool,
      hit,
      startT: t,
      lastT: t,
      hist: [{ t, f }],
      progress: 0,
      everAbove60: f > 0.60,
      bursted: false,
      lastF: f,
      lastS: s,
    };
  }

  function checkBurstOnMove(cur, ev, s, dtMs) {
    if (!cur.hit || cur.bursted) return;
    const spec = resolveBurstSpec();
    if (!spec.canBurst) {
      cur.progress = 0;
      syncBurstProgress();
      return;
    }

    const t = ev.t ?? 0;
    const f = ev.force ?? 0;
    const vx = ev.vx ?? 0;
    const vy = ev.vy ?? 0;
    const spd = Math.hypot(vx, vy);
    const toy = currentToy();

    const isPinch = cur.tool === 'pinch';
    if (isPinch && !spec.allowPinch) {
      cur.progress = 0;
      syncBurstProgress();
      return;
    }
    // 忽略 < 150ms 的极短瞬时误捏（樱桃除外，单颗小一捏即爆）
    if (isPinch && toy !== 'cherry' && t - cur.startT < 150) {
      syncBurstProgress();
      return;
    }

    const reqForce = isPinch ? (spec.pinchMinForce ?? spec.minForce) : spec.minForce;
    const reqHold = Math.max(80, isPinch ? (spec.pinchHoldMs ?? spec.holdMs) : spec.holdMs);
    const stepMs = Math.max(0, Math.min(1000, dtMs));

    if (f > reqForce) {
      cur.progress = Math.min(1, cur.progress + stepMs / reqHold);
    } else {
      cur.progress = Math.max(0, cur.progress - stepMs / 260);
    }

    // 快速猛攥冲击（150ms 窗口内从 <0.50 骤升至 >0.92）对易爆水果立即填满；葡萄/樱桃甩手加速也立即爆开
    let minInWin = f;
    for (const h of cur.hist) if (h.f < minInWin) minInWin = h.f;
    const easyFruit = toy === 'grape' || toy === 'cherry' || reqHold <= 400;
    const fastFlick = easyFruit && cur.tool === 'grab' && f > 0.60 && spd >= 0.65 && (t - cur.startT >= 120 || cur.progress >= 0.35);
    const slamImpulse = easyFruit && f > 0.92 && minInWin < 0.50;

    if (cur.progress >= 1 || fastFlick || slamImpulse) {
      cur.progress = 1;
      syncBurstProgress();
      if (squishy.burst?.({ vx, vy, clientX: s.x, clientY: s.y })) {
        cur.bursted = true;
        cur.progress = 0;
        syncBurstProgress();
      }
      return;
    }
    syncBurstProgress();
  }

  function start(ev, tool) {
    maybeRespawnBeforeGrab(ev);
    const id = idOf(ev.handId);
    const s = toScreen(ev.x, ev.y);
    const cur = active.get(id);
    if (ev.from === 'pinch' && cur) {
      pendingToGrab.delete(id);
      if (cur.hit) {
        squishy.switchTool(id, 'grab');
        const f = ev.force ?? 0;
        const t = ev.t ?? 0;
        const dtMs = Math.max(0, t - (cur.lastT ?? t));
        cur.tool = 'grab';
        cur.startT = t;
        cur.lastT = t;
        cur.lastF = f;
        cur.lastS = s;
        cur.hist.push({ t, f });
        if (f > 0.60) cur.everAbove60 = true;
        squishy.setForce(id, f);
        grabs.push({ handId: ev.handId, tool, hit: true, t: ev.t, x: s.x, y: s.y, from: 'pinch' });
        checkBurstOnMove(cur, ev, s, dtMs);
        return;
      }
    }
    if (cur?.hit) squishy.up(id);
    const hit = !!squishy.down(id, s.x, s.y, tool);
    const track = initTrack(ev.handId, tool, hit, ev, s);
    active.set(id, track);
    pendingToGrab.delete(id);
    if (hit) {
      lastAllReleasedT = null;
      squishy.setForce(id, ev.force ?? 0);
      checkBurstOnMove(track, ev, s, 0);
    } else {
      syncBurstProgress();
    }
    const rec = { handId: ev.handId, tool, hit, t: ev.t, x: s.x, y: s.y };
    grabs.push(rec);
    onGrab?.(rec);
  }

  function move(ev) {
    const id = idOf(ev.handId);
    const cur = active.get(id);
    if (!cur) return;
    const s = toScreen(ev.x, ev.y);
    const f = ev.force ?? 0;
    const t = ev.t ?? 0;
    const dtMs = Math.max(0, t - (cur.lastT ?? t));
    cur.lastT = t;
    cur.lastF = f;
    cur.lastS = s;

    // 真机容差：若用户先在远处握拳再把拳头移到水果 1.5 倍半径范围内，自动补抓
    if (!cur.hit) {
      if (cur.tool === 'grab' && squishy.isNearFruit?.(s.x, s.y, 1.5)) {
        const caught = !!squishy.down(id, s.x, s.y, 'grab');
        if (caught) {
          cur.hit = true;
          cur.startT = t;
          cur.progress = 0;
          lastAllReleasedT = null;
          squishy.setForce(id, f);
          grabs.push({ handId: ev.handId, tool: 'grab', hit: true, t, x: s.x, y: s.y, caughtOnMove: true });
        }
      }
      if (!cur.hit) return;
    }

    cur.hist.push({ t, f });
    while (cur.hist.length > 1 && t - cur.hist[0].t > 155) cur.hist.shift();
    if (f > 0.60) cur.everAbove60 = true;

    squishy.move(id, s.x, s.y);
    squishy.setForce(id, f);
    checkBurstOnMove(cur, ev, s, dtMs);
  }

  function end(ev) {
    const id = idOf(ev.handId);
    const cur = active.get(id);
    if (!cur) return;
    if (ev.type === 'pinchend' && ev.reason === 'tograb') { pendingToGrab.add(id); return; }
    // 葡萄/樱桃握拳在 force 曾 > 0.60 的情况下快速甩手松开（如 V07 短促猛甩）立即爆开
    const toy = currentToy();
    if (cur.hit && !cur.bursted && ev.type === 'grabend' && cur.tool === 'grab' && cur.everAbove60) {
      if ((toy === 'grape' || toy === 'cherry') && squishy.canBurst?.()) {
        const s = (ev.x != null && ev.y != null) ? toScreen(ev.x, ev.y) : (cur.lastS ?? { x: 0, y: 0 });
        if (squishy.burst?.({ vx: ev.vx ?? 0, vy: ev.vy ?? 0, clientX: s.x, clientY: s.y })) cur.bursted = true;
      }
    }
    const wasHit = cur.hit;
    if (wasHit) squishy.up(id);
    active.delete(id);
    pendingToGrab.delete(id);
    syncBurstProgress();
    if (wasHit && !hasAnyHit()) lastAllReleasedT = ev.t ?? performance.now();
  }

  function handle(ev) {
    switch (ev.type) {
      case 'pinchstart': return start(ev, 'pinch');
      case 'grabstart': return start(ev, 'grab');
      case 'pinchmove': case 'grabmove': return move(ev);
      case 'pinchend': case 'grabend': return end(ev);
      default: return;
    }
  }

  function releaseAll(t = performance.now()) {
    let hadHit = false;
    for (const [id, cur] of active) if (cur.hit) { squishy.up(id); hadHit = true; }
    active.clear();
    pendingToGrab.clear();
    syncBurstProgress();
    if (hadHit) lastAllReleasedT = t;
  }

  return {
    handle,
    releaseAll,
    maybeRespawnBeforeGrab,
    getBurstProgress,
    isHandHit,
    grabs,
    active,
    pendingToGrab,
  };
}
