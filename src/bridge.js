// bridge：手势事件 → window.squishy 调用（阶段 3 + 阶段 5 爆开触发与自动换新）。
// 约定：事件坐标=用户视角归一化(0..1)；toScreen(x,y) 给出 {x,y} 屏幕 client 像素（mapping.js 默认不翻转）。
// 触点 id = 'hand:<handId>'。pinchend reason:'tograb' 不 up，等同帧 grabstart(from:'pinch') → switchTool。
// 记录每次抓取是否命中（squishy.down 返回值）：bridge.grabs。

export function createBridge({ squishy, toScreen, onGrab = null }) {
  const active = new Map(); // id -> { tool, hit, startT, hist, above70Since, above95Since, everAbove70, bursted, lastF, lastS }
  const grabs = [];         // { handId, tool, hit, t, x, y, from? }
  const pendingToGrab = new Set();
  let lastAllReleasedT = null; // 所有命中的手控触点都释放的最近事件时间戳 t (ms)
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

  // CONTRACT 5.3 / 4.2：当 burst === true 且所有触点已释放 >= 350ms 时，遇到新的 grabstart 先 respawn()
  // 返回 true 表示执行了 respawn（供 input.js 在 autoplace + down 前调用，也可由 start 兜底调用）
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

  function initTrack(tool, hit, ev, s) {
    const t = ev.t ?? 0;
    const f = ev.force ?? 0;
    return {
      tool,
      hit,
      startT: t,
      hist: [{ t, f }],
      above70Since: f > 0.70 ? t : null,
      above95Since: f > 0.95 ? t : null,
      everAbove70: f > 0.70,
      bursted: false,
      lastF: f,
      lastS: s,
    };
  }

  function checkBurstOnMove(cur, ev, s) {
    if (!cur.hit || cur.bursted) return;
    if (!squishy.canBurst?.()) return;
    const t = ev.t ?? 0;
    const f = ev.force ?? 0;
    const vx = ev.vx ?? 0;
    const vy = ev.vy ?? 0;
    const spd = Math.hypot(vx, vy);
    const toy = currentToy();

    // CONTRACT 5.1：忽略持续时间 < 150ms 的短暂 pinch
    if (cur.tool === 'pinch' && t - cur.startT < 150) return;

    // CONTRACT 5.2 葡萄握拳特例：toy === 'grape' && tool === 'grab'
    if (toy === 'grape' && cur.tool === 'grab') {
      const dur70 = cur.above70Since != null ? t - cur.above70Since : 0;
      if (f > 0.70 && (spd >= 0.65 || dur70 >= 220)) {
        if (squishy.burst?.({ vx, vy, clientX: s.x, clientY: s.y })) cur.bursted = true;
      }
      return;
    }

    // CONTRACT 5.2 通用爆开（两指捏 >=150ms，或橘子剥完皮后的握拳等）：
    // 150ms 滑动窗口内从 <0.50 涨到 >0.92，或 >0.95 持续超过 400ms
    let minInWin = f;
    for (const h of cur.hist) if (h.f < minInWin) minInWin = h.f;
    const dur95 = cur.above95Since != null ? t - cur.above95Since : 0;
    if ((f > 0.92 && minInWin < 0.50) || dur95 > 400) {
      if (squishy.burst?.({ vx, vy, clientX: s.x, clientY: s.y })) cur.bursted = true;
    }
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
        cur.tool = 'grab';
        cur.startT = t;
        cur.lastF = f;
        cur.lastS = s;
        cur.hist.push({ t, f });
        if (f > 0.70) { cur.everAbove70 = true; if (cur.above70Since == null) cur.above70Since = t; }
        if (f > 0.95 && cur.above95Since == null) cur.above95Since = t;
        squishy.setForce(id, f);
        grabs.push({ handId: ev.handId, tool, hit: true, t: ev.t, x: s.x, y: s.y, from: 'pinch' });
        checkBurstOnMove(cur, ev, s);
        return;
      }
      // 之前没抓到：用握重新试一次
    }
    if (cur?.hit) squishy.up(id);
    const hit = !!squishy.down(id, s.x, s.y, tool);
    const track = initTrack(tool, hit, ev, s);
    active.set(id, track);
    pendingToGrab.delete(id);
    if (hit) {
      lastAllReleasedT = null;
      squishy.setForce(id, ev.force ?? 0);
      checkBurstOnMove(track, ev, s);
    }
    const rec = { handId: ev.handId, tool, hit, t: ev.t, x: s.x, y: s.y };
    grabs.push(rec);
    onGrab?.(rec);
  }

  function move(ev) {
    const id = idOf(ev.handId);
    const cur = active.get(id);
    if (!cur?.hit) return;
    const s = toScreen(ev.x, ev.y);
    const f = ev.force ?? 0;
    const t = ev.t ?? 0;
    cur.lastF = f;
    cur.lastS = s;
    cur.hist.push({ t, f });
    while (cur.hist.length > 1 && t - cur.hist[0].t > 155) cur.hist.shift();
    if (f > 0.70) {
      cur.everAbove70 = true;
      if (cur.above70Since == null) cur.above70Since = t;
    } else {
      cur.above70Since = null;
    }
    if (f > 0.95) {
      if (cur.above95Since == null) cur.above95Since = t;
    } else {
      cur.above95Since = null;
    }
    squishy.move(id, s.x, s.y);
    squishy.setForce(id, f);
    checkBurstOnMove(cur, ev, s);
  }

  function end(ev) {
    const id = idOf(ev.handId);
    const cur = active.get(id);
    if (!cur) return;
    if (ev.type === 'pinchend' && ev.reason === 'tograb') { pendingToGrab.add(id); return; }
    // CONTRACT 5.2 ③：葡萄握拳在 force 曾 > 0.70 的情况下触发 grabend 且尚未爆开时，立即爆开
    if (cur.hit && !cur.bursted && ev.type === 'grabend' && cur.tool === 'grab' && cur.everAbove70) {
      if (currentToy() === 'grape' && squishy.canBurst?.()) {
        const s = (ev.x != null && ev.y != null) ? toScreen(ev.x, ev.y) : (cur.lastS ?? { x: 0, y: 0 });
        if (squishy.burst?.({ vx: ev.vx ?? 0, vy: ev.vy ?? 0, clientX: s.x, clientY: s.y })) cur.bursted = true;
      }
    }
    const wasHit = cur.hit;
    if (wasHit) squishy.up(id);
    active.delete(id);
    pendingToGrab.delete(id);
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

  // 强制释放所有触点（页面切换玩具/结束时）
  function releaseAll(t = performance.now()) {
    let hadHit = false;
    for (const [id, cur] of active) if (cur.hit) { squishy.up(id); hadHit = true; }
    active.clear();
    pendingToGrab.clear();
    if (hadHit) lastAllReleasedT = t;
  }

  return { handle, releaseAll, maybeRespawnBeforeGrab, grabs, active, pendingToGrab };
}
