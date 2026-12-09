// window.__fruitTest（仅 ?test=1）：供 Playwright 读状态。
// ctx: { events():[], frameIndex():number, replayDone():bool, ready:Promise, perfFrame():{trackMs,fps}, grabs():[] }

export function installTestApi(ctx) {
  const errors = [];
  addEventListener('error', (e) => errors.push(String(e.message)));
  addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  const origErr = console.error;
  console.error = (...a) => { errors.push(a.join(' ')); origErr.apply(console, a); };
  const sq = () => window.squishy;
  const st = () => { try { return sq()?.state?.() ?? null; } catch (e) { errors.push(String(e)); return null; } };
  const api = window.__fruitTest = {
    ready: ctx.ready,
    frameIndex: () => ctx.frameIndex(),
    events: () => ctx.events(),
    grabs: () => ctx.grabs?.() ?? [],
    touches: () => (st()?.touches ?? []).map((t) => ({ ...t })),
    toyState: () => { const s = st(); return s ? { name: s.toy, ...s } : { name: null, maxPress: 0, touches: [] }; },
    perf: () => { const f = ctx.perfFrame?.() ?? {}, q = sq()?.perf?.() ?? {}; return { trackMs: f.trackMs ?? 0, physicsMs: 0, renderMs: 0, fps: f.fps ?? 0, ...q }; },
    errors: () => errors.slice(),
    get done() { return !!ctx.replayDone(); },
    replayDone: () => !!ctx.replayDone(),
  };
  return api;
}
