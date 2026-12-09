import { test, expect } from '@playwright/test';
import { replayFixture } from '../../src/hand/gestures.js';
import { fx, openReplay, waitReplayDone, collect, collectErrors, eventSampleIndex, report, median, pearson, angleDeg, handOf } from './phase3-helpers.js';
// 阶段3 A3.2 / A3.3 / A3.4 / A3.5 + G3 / G4。
// 运行：BASE_URL=http://localhost:8104 npx playwright test phase3- --project=chromium（先 node scripts/serve.mjs 8104）
test.describe.configure({ mode: 'serial' });
test.use({ viewport: { width: 360, height: 640 } }); // 小视口：swiftshader 软渲染下帧率更高、采样更密

// 取事件 k 起到对应结束事件（同 handId）之间的采样区间 [i0, i1]
function spans(events, samples, startType, endTypes) {
  const out = [];
  events.forEach((e, k) => {
    if (e.type !== startType) return;
    const kEnd = events.findIndex((x, j) => j > k && x.handId === e.handId && endTypes.includes(x.type));
    const i0 = eventSampleIndex(samples, k);
    const i1 = kEnd >= 0 ? eventSampleIndex(samples, kEnd) : samples.length - 1;
    out.push({ k, handId: e.handId, i0, i1: i1 < 0 ? samples.length - 1 : i1, startEvent: e });
  });
  return out;
}

test('A3.2 捏住生效：V03 每次 pinchstart 都有 pinch 触点，maxPress>0.3', async ({ page }) => {
  const errs = collectErrors(page);
  await openReplay(page, { fixture: 'V03' });
  await waitReplayDone(page);
  await page.waitForTimeout(500);
  const { samples, events, errors } = await collect(page);
  const sp = spans(events, samples, 'pinchstart', ['pinchend']);
  expect(sp.length).toBeGreaterThanOrEqual(8);
  const rows = sp.map((s) => {
    const seg = samples.slice(Math.max(0, s.i0), s.i1 + 1);
    const touched = seg.some((x) => x.touches.some((t) => t.tool === 'pinch' && handOf(t) === String(s.handId)));
    const peak = Math.max(...seg.map((x) => x.maxPress));
    return { k: s.k, touched, peak: +peak.toFixed(3) };
  });
  report('A3.2', { pinchstarts: sp.length, withTouch: rows.filter((r) => r.touched).length, rows });
  for (const r of rows) {
    expect(r.touched, `pinchstart #${r.k} 没产生 pinch 触点`).toBe(true);
    expect(r.peak, `pinchstart #${r.k} maxPress`).toBeGreaterThan(0.3);
  }
  expect(errors).toEqual([]);
  expect(errs).toEqual([]);
});

test('A3.3 力度控制深度：V05 grab 触点 ≥4 指，depth 与 force 相关系数 >0.7', async ({ page }) => {
  await openReplay(page, { fixture: 'V05', speed: 0.5 }); // 慢放：物理（深度逼近）有时间跟上力度
  await waitReplayDone(page);
  await page.waitForTimeout(500);
  const { samples, errors } = await collect(page);
  const ds = [], fs = [];
  let minFingers = Infinity, tools = new Set(), n = 0;
  for (const s of samples)
    for (const t of s.touches) {
      tools.add(t.tool);
      if (t.tool !== 'grab') continue;
      n++;
      minFingers = Math.min(minFingers, t.fingers);
      ds.push(t.depth);
      fs.push(t.force);
    }
  const r = pearson(ds, fs);
  report('A3.3', { grabSamples: n, minFingers, tools: [...tools], corr: r });
  expect(n).toBeGreaterThan(30);
  expect(minFingers).toBeGreaterThanOrEqual(4);
  expect(r).toBeGreaterThan(0.7);
  expect(errors).toEqual([]);
});

test('A3.4 拖得动：V04 锚点方向与抓住点方向夹角中位数 <30°，质心位移 >0', async ({ page }) => {
  await openReplay(page, { fixture: 'V04' });
  await waitReplayDone(page);
  const { samples, errors } = await collect(page);
  // 相邻采样中同一触点的 锚点世界位移 vs 触点屏幕位移（抓住点）。
  // 世界→屏幕的轴对应关系（俯视相机，可能含符号翻转）在 4 种轴选择里取夹角中位数最小的一种，并写进报告。
  const pairs = [];
  for (let i = 1; i < samples.length; i++)
    for (const t of samples[i].touches) {
      const p = samples[i - 1].touches.find((x) => x.id === t.id && x.tool === 'grab');
      if (!p || t.tool !== 'grab' || !t.screen || !p.screen || !t.anchor || !p.anchor) continue;
      const sdx = t.screen.x - p.screen.x, sdy = t.screen.y - p.screen.y;
      if (Math.hypot(sdx, sdy) < 1.5) continue; // 抓住点几乎没动（<1.5px）的帧不统计
      pairs.push({ sdx, sdy, a: [t.anchor.x - p.anchor.x, t.anchor.y - p.anchor.y, t.anchor.z - p.anchor.z] });
    }
  const cands = { 'x,-z': (a) => [a[0], -a[2]], 'x,z': (a) => [a[0], a[2]], 'x,-y': (a) => [a[0], -a[1]], 'x,y': (a) => [a[0], a[1]] };
  let best = null;
  for (const [name, f] of Object.entries(cands)) {
    const ang = pairs.map((p) => { const [ax, ay] = f(p.a); return angleDeg(p.sdx, p.sdy, ax, ay); }).filter((v) => !isNaN(v));
    const m = median(ang);
    if (!best || m < best.m) best = { name, m, n: ang.length };
  }
  const c0 = samples.find((s) => s.centroid)?.centroid;
  let maxDisp = 0;
  for (const s of samples) if (s.centroid && c0) maxDisp = Math.max(maxDisp, Math.hypot(s.centroid.x - c0.x, s.centroid.y - c0.y, s.centroid.z - c0.z));
  report('A3.4', { pairs: pairs.length, bestAxes: best, centroidMaxDisp: maxDisp });
  expect(pairs.length).toBeGreaterThan(20);
  expect(best.m).toBeLessThan(30);
  expect(maxDisp).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

test('A3.5 松手回弹（回放）：松手满 2 秒时 maxPress ≤ max(0.05, 静置基线+0.02)（V03、V05）', async ({ page }) => {
  for (const fixture of ['V03', 'V05']) {
    await openReplay(page, { fixture });
    await waitReplayDone(page);
    await page.waitForTimeout(2500);
    const { samples, events, errors } = await collect(page);
    // 静置基线：第一次抓取之前、无触点的采样（跳过开头 0.5 秒的加载抖动）取平均
    const firstStart = events.findIndex((e) => e.type === 'pinchstart' || e.type === 'grabstart');
    const iFirst = eventSampleIndex(samples, firstStart);
    const pre = samples.slice(0, iFirst).filter((x) => x.t - samples[0].t > 500 && !x.touches.length);
    const baseline = pre.length ? avg(pre.map((x) => x.maxPress)) : 0;
    const limit = Math.max(0.05, baseline + 0.02);
    const rows = [];
    events.forEach((e, k) => {
      if (!(e.type === 'pinchend' || e.type === 'grabend') || e.reason === 'tograb') return;
      const i0 = eventSampleIndex(samples, k);
      if (i0 < 0) return;
      const t0 = samples[i0].t;
      const nextStart = events.findIndex((x, j) => j > k && (x.type === 'pinchstart' || x.type === 'grabstart'));
      const iNext = nextStart >= 0 ? eventSampleIndex(samples, nextStart) : -1;
      // 2.1 秒内又开始新抓取则无法读「恰好 2 秒」的值，这次记为 skipped（由下面的直接 API 用例严格覆盖）
      if (iNext >= 0 && samples[iNext].t - t0 < 2100) return rows.push({ k, skipped: true });
      const seg = samples.filter((x) => x.t >= t0 + 1900 && x.t <= t0 + 2100);
      if (!seg.length) return rows.push({ k, skipped: true });
      rows.push({ k, type: e.type, at2s: +avg(seg.map((x) => x.maxPress)).toFixed(4) });
    });
    const judged = rows.filter((r) => !r.skipped);
    report('A3.5-replay-' + fixture, { baseline: +baseline.toFixed(4), limit: +limit.toFixed(4), ends: rows.length, judged: judged.length, rows: judged });
    expect(judged.length).toBeGreaterThan(0);
    for (const r of judged) expect(r.at2s, `${fixture} end #${r.k}`).toBeLessThanOrEqual(limit);
    expect(errors).toEqual([]);
  }
});

test('A3.5 松手回弹（直接 API，严格）：force=1 捏/握 1.5 秒后松手，2 秒时 maxPress ≤ max(0.05, 基线+0.02)', async ({ page }) => {
  await openReplay(page, { fixture: 'V01', speed: 8, autoplace: false });
  await waitReplayDone(page);
  const res = await page.evaluate(async () => {
    const sq = window.squishy;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const reading = async (ms) => { const v = []; const t0 = performance.now(); while (performance.now() - t0 < ms) { v.push(sq.state().maxPress); await sleep(40); } return v.reduce((a, b) => a + b, 0) / v.length; };
    const cx = innerWidth / 2, cy = innerHeight / 2;
    sq.placeAt(cx, cy);
    await sleep(1200);
    const baseline = await reading(800);
    const out = { baseline, tools: {} };
    for (const tool of ['pinch', 'grab']) {
      const hit = sq.down('hand:qa', cx, cy, tool);
      if (hit) { sq.setForce('hand:qa', 1); await sleep(1500); }
      const peak = sq.state().maxPress;
      sq.up('hand:qa');
      await sleep(1900);
      const at2s = await reading(200);
      await sleep(1500);
      out.tools[tool] = { hit, peak, at2s };
    }
    return out;
  });
  const limit = Math.max(0.05, res.baseline + 0.02);
  report('A3.5-direct', { ...res, limit });
  for (const tool of ['pinch', 'grab']) {
    expect(res.tools[tool].hit, tool + ' 应命中').toBe(true);
    expect(res.tools[tool].peak, tool + ' 应按下去').toBeGreaterThan(0.3);
    expect(res.tools[tool].at2s, tool + ' 2s 后').toBeLessThanOrEqual(limit);
  }
});

test('G4 回放确定：同一 JSON 连放 2 次，events 序列完全一致，且与纯逻辑引擎一致', async ({ browser }) => {
  const runs = [];
  for (let i = 0; i < 2; i++) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await openReplay(page, { fixture: 'V06', speed: 4, hook: false, autoplace: false });
    await waitReplayDone(page);
    const r = await page.evaluate(() => ({ ev: JSON.parse(JSON.stringify(window.__fruitTest.events())), err: window.__fruitTest.errors() }));
    expect(r.err).toEqual([]);
    runs.push(r.ev);
    await ctx.close();
  }
  expect(runs[0].length).toBeGreaterThan(50);
  expect(JSON.stringify(runs[1])).toBe(JSON.stringify(runs[0]));
  // 与 Node 里直接跑手势引擎的结果一致（输入源/bridge 没有改动事件）
  const ref = replayFixture(fx('V06')).events;
  const key = (e) => e.type + ':' + (e.handId ?? '') + ':' + (e.reason ?? '');
  const sig = (arr) => arr.filter((e) => /start|end/.test(e.type)).map(key);
  expect(sig(runs[0])).toEqual(sig(ref));
  report('G4', { events: runs[0].length, identical: true });
});
