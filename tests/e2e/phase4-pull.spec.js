import { test, expect } from '@playwright/test';
import { openReplay, waitReplayDone, collect, collectErrors, eventSampleIndex, report } from './phase3-helpers.js';
// 阶段4 A4.1–A4.5：V06 双手回放。
// 运行：BASE_URL=http://localhost:8104 npx playwright test phase4- --project=chromium --workers=1
test.describe.configure({ mode: 'serial' });
test.use({ viewport: { width: 360, height: 640 } });

// A2.8 的轮次定义：连续出现 twohand 事件的片段；有效轮次 = distance 最大值 ≥ 最小值×1.3
function rounds(events) {
  // 用「相邻事件下标不连续的 twohand」切分：twohand 每帧最多一个，两次之间隔着别的帧就算断开
  let prevFrameT = null;
  const rs = [];
  let cur = null;
  for (let k = 0; k < events.length; k++) {
    const e = events[k];
    if (e.type !== 'twohand') continue;
    const dtGap = prevFrameT === null ? 0 : e.t - prevFrameT;
    if (!cur || dtGap > 40) {
      cur = { k0: k, k1: k, d: [], t0: e.t, t1: e.t };
      rs.push(cur);
    }
    cur.k1 = k;
    cur.t1 = e.t;
    cur.d.push(e.distance);
    prevFrameT = e.t;
  }
  return rs.map((r) => ({ ...r, valid: Math.max(...r.d) >= 1.3 * Math.min(...r.d) }));
}

test('A4.1 两个触点：V06 回放同一时刻有 2 个活动触点（握拳）', async ({ page }) => {
  const errs = collectErrors(page);
  await openReplay(page, { fixture: 'V06', speed: 0.5 });
  await waitReplayDone(page);
  const { samples, errors } = await collect(page);
  const two = samples.filter((s) => s.touches.length >= 2);
  const twoGrab = two.filter((s) => s.touches.filter((t) => t.tool === 'grab').length >= 2);
  const maxTouches = Math.max(...samples.map((s) => s.touches.length));
  report('A4.1', { samples: samples.length, samplesWith2Touches: two.length, withTwoGrab: twoGrab.length, maxTouches });
  expect(maxTouches).toBeGreaterThanOrEqual(2);
  expect(twoGrab.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  expect(errs).toEqual([]);
});

test('A4.2/A4.3 拉得开、回得来：有效轮次 stretch 峰值 ≥1.3；松手后 2 秒内回到 1.0±0.05', async ({ page }) => {
  await openReplay(page, { fixture: 'V06', speed: 0.5 });
  await waitReplayDone(page);
  await page.waitForTimeout(2500);
  const { samples, events, errors } = await collect(page);
  const rs = rounds(events);
  const valid = rs.filter((r) => r.valid);
  const rows = valid.map((r) => {
    const i0 = eventSampleIndex(samples, r.k0), i1 = eventSampleIndex(samples, r.k1);
    const seg = i0 >= 0 ? samples.slice(i0, (i1 < 0 ? samples.length - 1 : i1) + 1) : [];
    const peak = seg.length ? Math.max(...seg.map((s) => s.stretch ?? 1)) : NaN;
    return { t0: Math.round(r.t0), t1: Math.round(r.t1), distRatio: +(Math.max(...r.d) / Math.min(...r.d)).toFixed(2), stretchPeak: +peak.toFixed(3), samples: seg.length };
  });
  const reached = rows.filter((r) => r.stretchPeak >= 1.3);
  const overall = Math.max(...samples.map((s) => s.stretch ?? 1));
  report('A4.2', { rounds: rs.length, validRounds: valid.length, reached13: reached.length, overallPeak: overall, rows });
  expect(valid.length).toBeGreaterThanOrEqual(2);
  expect(reached.length).toBeGreaterThanOrEqual(2);
  expect(overall).toBeGreaterThanOrEqual(1.3);

  // A4.3：每次「不再有任何活动触点」之后 2 秒（窗口内取 1.9–2.1s 均值，若期间又有触点则不判）stretch 回到 1±0.05；
  // 同时若页面提供 shape.extent（包围盒/静止包围盒），也要求回到 1±0.05（stretch 在无触点时按定义恒为 1，单看它没有信息量）。
  const rec = [];
  for (let i = 1; i < samples.length; i++) {
    if (samples[i - 1].touches.length > 0 && samples[i].touches.length === 0) {
      const t0 = samples[i].t;
      const later = samples.slice(i).find((s) => s.t > t0 && s.touches.length > 0);
      if (later && later.t - t0 < 2100) continue;
      const seg = samples.filter((s) => s.t >= t0 + 1900 && s.t <= t0 + 2100);
      if (!seg.length) continue;
      const m = (f) => seg.reduce((a, s) => a + f(s), 0) / seg.length;
      rec.push({ t0: Math.round(t0), stretch: +m((s) => s.stretch ?? 1).toFixed(3), extent: seg[0].extent === undefined ? null : +m((s) => s.extent).toFixed(3), deform: seg[0].deform === undefined ? null : +m((s) => s.deform).toFixed(3) });
    }
  }
  report('A4.3', rec);
  expect(rec.length).toBeGreaterThan(0);
  for (const r of rec) {
    expect(Math.abs(r.stretch - 1)).toBeLessThanOrEqual(0.05);
    if (r.extent !== null) expect(Math.abs(r.extent - 1)).toBeLessThanOrEqual(0.05);
  }
  expect(errors).toEqual([]);
});

test('A4.4 拉断开关：阈值 1.3 时 V06 回放触发断裂回调', async ({ page }) => {
  await openReplay(page, { fixture: 'V06', speed: 0.5, tear: 1.3 });
  await waitReplayDone(page);
  const r = await page.evaluate(() => ({ calls: window.__qaTear ? window.__qaTear.calls : null, torn: window.squishy.state().tornCount, errors: window.__fruitTest.errors() }));
  report('A4.4', r);
  expect(r.calls, 'setTear 钩子未挂上').not.toBeNull();
  expect(r.calls.length).toBeGreaterThanOrEqual(1);
  expect(r.torn).toBeGreaterThanOrEqual(1);
  expect(r.errors).toEqual([]);
});

test('A4.4b 开关默认关闭：不开时 V06 回放不会拉断', async ({ page }) => {
  await openReplay(page, { fixture: 'V06', speed: 2 });
  await waitReplayDone(page);
  const torn = await page.evaluate(() => window.squishy.state().tornCount ?? 0);
  report('A4.4b', { torn });
  expect(torn).toBe(0);
});

test('A4.5 不炸：回放全程顶点有限，质心有界，无报错', async ({ page }) => {
  const errs = collectErrors(page);
  await openReplay(page, { fixture: 'V06', speed: 0.5, tear: 1.3 }); // 含拉断路径一起测
  await waitReplayDone(page);
  await page.waitForTimeout(2500);
  const { samples, errors } = await collect(page);
  const withFinite = samples.filter((s) => s.finite !== undefined);
  const bad = withFinite.filter((s) => s.finite !== true).length;
  const cm = samples.filter((s) => s.centroid).map((s) => Math.max(Math.abs(s.centroid.x), Math.abs(s.centroid.y), Math.abs(s.centroid.z)));
  const finiteNums = samples.every((s) => Number.isFinite(s.maxPress) && (s.centroid ? [s.centroid.x, s.centroid.y, s.centroid.z].every(Number.isFinite) : true));
  report('A4.5', { samples: samples.length, finiteChecked: withFinite.length, notFinite: bad, maxCentroidAbs: Math.max(...cm), finiteNums });
  expect(withFinite.length).toBeGreaterThan(50);
  expect(bad).toBe(0);
  expect(finiteNums).toBe(true);
  expect(Math.max(...cm)).toBeLessThan(20);
  expect(errors).toEqual([]);
  expect(errs).toEqual([]);
});
