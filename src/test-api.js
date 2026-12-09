// window.__fruitTest（仅 ?test=1）：供 Playwright 读状态（阶段 3 + 阶段 4 + 阶段 5 完整字段透传）。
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
    toyState: () => {
      const s = st();
      if (!s) {
        return {
          name: null, toy: null, maxPress: 0, stretch: 1, softness: 50,
          peeled: 0, peelTotal: 0, fallenShards: 0, totalShards: 0,
          burst: false, burstDir: null, burstScreenDir: null, burstTotal: 0, burstEvents: [],
          torn: false, tornCount: 0, particleCount: 0, touches: [],
        };
      }
      const toy = s.toy ?? s.name ?? null;
      return {
        name: s.name ?? toy,
        toy,
        maxPress: s.maxPress ?? 0,
        stretch: s.stretch ?? 1,
        softness: s.softness ?? sq()?.getSoftness?.() ?? 50,
        peeled: s.peeled ?? 0,
        peelTotal: s.peelTotal ?? 0,
        fallenShards: s.fallenShards ?? 0,
        totalShards: s.totalShards ?? 0,
        burst: !!s.burst,
        burstDir: s.burstDir ?? null,
        burstScreenDir: s.burstScreenDir ?? null,
        burstTotal: s.burstTotal ?? 0,
        burstEvents: s.burstEvents ?? [],
        torn: !!s.torn,
        tornCount: s.tornCount ?? 0,
        particleCount: s.particleCount ?? 0,
        ...s,
      };
    },
    perf: () => { const f = ctx.perfFrame?.() ?? {}, q = sq()?.perf?.() ?? {}; return { trackMs: f.trackMs ?? 0, physicsMs: 0, renderMs: 0, fps: f.fps ?? 0, ...q }; },
    errors: () => {
      const pageErrs = sq()?.errors?.() ?? window.__pageErrors ?? [];
      return [...new Set([...pageErrs, ...errors])];
    },
    get done() { return !!ctx.replayDone(); },
    replayDone: () => !!ctx.replayDone(),
  };
  return api;
}
