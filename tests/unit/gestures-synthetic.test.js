import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createGestureEngine, computeMetrics, replayFixture } from '../../src/hand/gestures.js';
import { POSES, pose, place, W, H, FPS, rng, makeInterp, framesFromProfile, wrap, slowProfile, fastProfile } from '../../scripts/gen-synthetic.mjs';

const cfgOf = { width: W, height: H };
const count = (ev, type) => ev.filter((e) => e.type === type).length;
const frame = (t, P, cx = 0.5, cy = 0.5) => ({ t, hands: [{ landmarks: place(P, cx, cy), handedness: 'Right', score: 1 }] });
const run = (frames, over = {}) => replayFixture({ width: W, height: H, frames }, over).events;
const sd = (a) => {
  const m = a.reduce((x, y) => x + y, 0) / a.length;
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
};
const readJson = (n) => JSON.parse(fs.readFileSync(new URL(`../../fixtures/landmarks/synthetic/${n}.json`, import.meta.url)));

describe('A2.16 精确计数（合成）', () => {
  it('慢捏 5 次、每次停 1 秒：pinchstart 正好 5 次', () => {
    const { events } = replayFixture(readJson('slow5'));
    expect(count(events, 'pinchstart')).toBe(5);
    expect(count(events, 'pinchend')).toBe(5);
    expect(count(events, 'grabstart')).toBe(0);
  });
  it('快捏 12 次：pinchstart 正好 12 次', () => {
    const { events } = replayFixture(readJson('fast12'));
    expect(count(events, 'pinchstart')).toBe(12);
    expect(count(events, 'pinchend')).toBe(12);
    expect(count(events, 'grabstart')).toBe(0);
  });
  it('多个随机种子下结果稳定', () => {
    const interp = makeInterp();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      expect(count(run(framesFromProfile(slowProfile(5), { seed, interp })), 'pinchstart')).toBe(5);
      expect(count(run(framesFromProfile(fastProfile(12), { seed, interp })), 'pinchstart')).toBe(12);
    }
  });
  it('生成脚本确定性：同种子两次结果相同', () => {
    const interp = makeInterp();
    const a = JSON.stringify(framesFromProfile(fastProfile(3), { seed: 9, interp }));
    const b = JSON.stringify(framesFromProfile(fastProfile(3), { seed: 9, interp }));
    expect(a).toBe(b);
  });
});

describe('A2.10 平滑效果', () => {
  it('静止的手 ±1% 噪声：捏住点抖动标准差 < 0.3% 屏幕宽度', () => {
    const { events } = replayFixture(readJson('static-pinch'));
    const mv = events.filter((e) => e.type === 'pinchmove').slice(10);
    expect(mv.length).toBeGreaterThan(50);
    const aspect = H / W;
    expect(sd(mv.map((e) => e.x))).toBeLessThan(0.003);
    expect(sd(mv.map((e) => e.y * aspect))).toBeLessThan(0.003);
  });
  it('对照：原始关键点中点抖动明显更大', () => {
    const fx = readJson('static-pinch');
    const mids = fx.frames.slice(20).map((f) => (f.hands[0].landmarks[4].x + f.hands[0].landmarks[8].x) / 2);
    expect(sd(mids)).toBeGreaterThan(0.002);
  });
});

describe('A2.11 延迟', () => {
  it('ratio 越过阈值后 pinchstart 最多晚 2 帧（含快捏 4 帧斜坡）', () => {
    for (const rampMs of [400, 200, 120]) {
      const interp = makeInterp();
      const frames = framesFromProfile([[500, 0, 0], [rampMs, 0, 1], [500, 1, 1]], { noise: 0, interp });
      const ev = run(frames);
      const start = ev.find((e) => e.type === 'pinchstart');
      expect(start).toBeTruthy();
      const raw = frames.findIndex((f) => computeMetrics(f.hands[0].landmarks, cfgOf).ratio < 0.25);
      const got = frames.findIndex((f) => f.t === start.t);
      expect(got - raw).toBeLessThanOrEqual(2);
      expect(got - raw).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('A2.12 丢手处理', () => {
  const build = (P, gapMs) => {
    const f = [];
    let t = 0;
    for (let i = 0; i < 15; i++, t += 1000 / FPS) f.push(frame(Math.round(t), POSES.open()));
    for (let i = 0; i < 15; i++, t += 1000 / FPS) f.push(frame(Math.round(t), P));
    for (let i = 0; i < Math.round((gapMs / 1000) * FPS); i++, t += 1000 / FPS) f.push({ t: Math.round(t), hands: [] });
    for (let i = 0; i < 10; i++, t += 1000 / FPS) f.push(frame(Math.round(t), POSES.open()));
    return f;
  };
  it('捏住时手消失 > 150ms：pinchend reason lost', () => {
    const ev = run(build(POSES.pinch(), 250));
    const ends = ev.filter((e) => e.type === 'pinchend');
    expect(count(ev, 'pinchstart')).toBe(1);
    expect(ends).toHaveLength(1);
    expect(ends[0].reason).toBe('lost');
  });
  it('握住时手消失 > 150ms：grabend reason lost', () => {
    const ev = run(build(POSES.fist(), 250));
    const ends = ev.filter((e) => e.type === 'grabend');
    expect(count(ev, 'grabstart')).toBe(1);
    expect(ends).toHaveLength(1);
    expect(ends[0].reason).toBe('lost');
  });
  it('消失 ≤ 150ms（漏检 3 帧）：不结束，handId 不变', () => {
    const ev = run(build(POSES.pinch(), 100));
    expect(count(ev, 'pinchstart')).toBe(1);
    const lost = ev.filter((e) => e.type === 'pinchend');
    expect(lost.every((e) => e.reason !== 'lost' || e.t > 0)).toBe(true);
    // 恢复为张开后 release，而不是 lost
    expect(lost).toHaveLength(1);
    expect(lost[0].reason).toBe('release');
    const ids = new Set(ev.filter((e) => e.handId).map((e) => e.handId));
    expect(ids.size).toBe(1);
  });
});

describe('A2.14 捏转握', () => {
  it('先两指捏再逐渐握拳：同一帧 pinchend(tograb) + grabstart(from:pinch)，中间无空档', () => {
    const f = [];
    let t = 0;
    const push = (P) => {
      f.push(frame(Math.round(t), P));
      t += 1000 / FPS;
    };
    for (let i = 0; i < 10; i++) push(POSES.open());
    for (let i = 1; i <= 6; i++) push(lerp(POSES.open(), POSES.pinch(), i / 6));
    for (let i = 0; i < 15; i++) push(POSES.pinch());
    for (let i = 1; i <= 24; i++) {
      const s = i / 24;
      push(pose({ curls: [0.5 + 0.5 * s, 0.15 + 0.85 * s, 0.15 + 0.85 * s, 0.15 + 0.85 * s], thumbPinch: 1 - s, thumbFist: s }));
    }
    for (let i = 0; i < 10; i++) push(POSES.fist());
    const ev = run(f);
    const types = ev.filter((e) => e.type !== 'pinchmove' && e.type !== 'grabmove');
    const iEnd = types.findIndex((e) => e.type === 'pinchend');
    expect(iEnd).toBeGreaterThanOrEqual(0);
    expect(types[iEnd].reason).toBe('tograb');
    expect(types[iEnd + 1].type).toBe('grabstart');
    expect(types[iEnd + 1].from).toBe('pinch');
    expect(types[iEnd + 1].t).toBe(types[iEnd].t);
    expect(types[iEnd + 1].handId).toBe(types[iEnd].handId);
    expect(count(ev, 'pinchstart')).toBe(1);
    expect(count(ev, 'grabstart')).toBe(1);
  });
});

function lerp(A, B, p) {
  return A.map((a, i) => [a[0] + (B[i][0] - a[0]) * p, a[1] + (B[i][1] - a[1]) * p]);
}

describe('A2.15 两种抓法分得开', () => {
  it('标准握拳（含从张开逐渐握紧）只出 grab', () => {
    const f = [];
    let t = 0;
    for (let i = 0; i < 10; i++, t += 33) f.push(frame(t, POSES.open()));
    for (let i = 1; i <= 6; i++, t += 33) f.push(frame(t, pose({ curls: [i / 6, i / 6, i / 6, i / 6], thumbFist: i / 6 })));
    for (let i = 0; i < 30; i++, t += 33) f.push(frame(t, POSES.fist()));
    const ev = run(f);
    expect(count(ev, 'grabstart')).toBe(1);
    expect(count(ev, 'pinchstart')).toBe(0);
  });
  it('标准两指捏（其余三指伸直）只出 pinch', () => {
    const f = [];
    let t = 0;
    for (let i = 0; i < 10; i++, t += 33) f.push(frame(t, POSES.open()));
    for (let i = 1; i <= 6; i++, t += 33) f.push(frame(t, lerp(POSES.open(), POSES.pinch(), i / 6)));
    for (let i = 0; i < 30; i++, t += 33) f.push(frame(t, POSES.pinch()));
    const ev = run(f);
    expect(count(ev, 'pinchstart')).toBe(1);
    expect(count(ev, 'grabstart')).toBe(0);
  });
  const curlOf = (c) => computeMetrics(place(pose({ curls: [c, c, c, c], thumbFist: c }), 0.5, 0.5), cfgOf).curl;
  const solve = (target) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (curlOf(mid) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  it('curl 在 0.45~0.65 之间来回抖动：空闲时不进入 grab', () => {
    const lo = solve(0.47), hi = solve(0.63);
    const f = [];
    for (let i = 0; i < 120; i++) {
      const c = lo + ((hi - lo) * (1 + Math.sin(i * 0.9))) / 2;
      f.push(frame(i * 33, pose({ curls: [c, c, c, c], thumbFist: c })));
    }
    const ev = run(f);
    expect(count(ev, 'grabstart')).toBe(0);
  });
  it('curl 在 0.45~0.65 之间来回抖动：握住时不松开', () => {
    const lo = solve(0.47), hi = solve(0.63);
    const f = [];
    let t = 0;
    for (let i = 0; i < 10; i++, t += 33) f.push(frame(t, POSES.fist()));
    for (let i = 0; i < 120; i++, t += 33) {
      const c = lo + ((hi - lo) * (1 + Math.sin(i * 0.9))) / 2;
      f.push(frame(t, pose({ curls: [c, c, c, c], thumbFist: c })));
    }
    const ev = run(f);
    expect(count(ev, 'grabstart')).toBe(1);
    expect(ev.filter((e) => e.type === 'grabend' && e.reason === 'release')).toHaveLength(0);
  });
});

describe('引擎基础', () => {
  it('空帧无事件；handId 稳定；mirrored 翻转 x', () => {
    const e = createGestureEngine(cfgOf);
    expect(e.feed({ t: 0, hands: [] })).toEqual([]);
    const a = createGestureEngine({ ...cfgOf, mirrored: true });
    const b = createGestureEngine(cfgOf);
    const fr = frame(0, POSES.fist(), 0.3, 0.5);
    const xa = a.feed(fr)[0].x, xb = b.feed(fr)[0].x;
    expect(xa + xb).toBeCloseTo(1, 1);
  });
  it('两只手各自 handId，且发 twohand', () => {
    const e = createGestureEngine(cfgOf);
    let ev = [];
    for (let i = 0; i < 6; i++) e.feed({ t: i * 33, hands: [{ landmarks: place(POSES.open(), 0.3, 0.5) }, { landmarks: place(POSES.open(), 0.7, 0.5) }] });
    for (let i = 6; i < 16; i++) {
      ev = ev.concat(e.feed({ t: i * 33, hands: [{ landmarks: place(POSES.fist(), 0.3, 0.5) }, { landmarks: place(POSES.pinch(), 0.7, 0.5) }] }));
    }
    const th = ev.filter((x) => x.type === 'twohand');
    expect(th.length).toBeGreaterThan(5);
    expect(th[0].a).not.toBe(th[0].b);
    expect(th[0].kinds.sort()).toEqual(['grab', 'pinch']);
    expect(th[0].distance).toBeGreaterThan(0.25);
    expect(th[0].distance).toBeLessThan(0.45);
  });
});
