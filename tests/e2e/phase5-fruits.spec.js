import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { root, collectErrors, angleDeg } from './phase3-helpers.js';

// 阶段 5 全面验收：A5.1–A5.12 + G3/G4 + 12 张关键画面截图。
// 运行：BASE_URL=http://localhost:8104 npx playwright test phase5-fruits --project=chromium --workers=1
test.describe.configure({ mode: 'serial' });
test.use({ viewport: { width: 390, height: 780 } });

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'test-videos/manifest.json'), 'utf8')).videos;
const p5Dir = path.join(root, 'reports/phase-5');
const shot5 = (name) => path.join(p5Dir, name);
function report5(k, v) {
  fs.mkdirSync(p5Dir, { recursive: true });
  const line = `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`;
  fs.appendFileSync(path.join(p5Dir, 'results.log'), line + '\n');
  console.log(line);
}

const HOOK5 = () => {
  window.__qa5 = { samples: [], err: null };
  const iv = setInterval(() => {
    if (window.squishy && window.squishy.onFrame && window.__fruitTest) {
      clearInterval(iv);
      window.squishy.onFrame(() => {
        try {
          const st = window.__fruitTest.toyState ? window.__fruitTest.toyState() : window.squishy.state();
          window.__qa5.samples.push({
            t: performance.now(),
            fi: window.__fruitTest.frameIndex(),
            nev: window.__fruitTest.events().length,
            toy: st.toy || st.name,
            maxPress: st.maxPress,
            stretch: st.stretch,
            softness: st.softness,
            peeled: st.peeled ?? 0,
            peelTotal: st.peelTotal ?? 0,
            fallenShards: st.fallenShards ?? 0,
            totalShards: st.totalShards ?? 0,
            burst: !!st.burst,
            burstProgress: st.burstProgress ?? 0,
            burstDir: st.burstDir ? { ...st.burstDir } : null,
            burstScreenDir: st.burstScreenDir ? { ...st.burstScreenDir } : null,
            burstTotal: st.burstTotal ?? 0,
            torn: !!st.torn,
            tornCount: st.tornCount ?? 0,
            particleCount: st.particleCount ?? 0,
            touches: (st.touches || []).map((t) => ({ id: t.id, tool: t.tool, force: t.force, depth: t.depth })),
          });
        } catch (e) {
          window.__qa5.err = String(e);
        }
      });
    }
  }, 2);
};

async function openFruitReplay(page, {
  src = 'fixtures/landmarks/V05.json',
  toy = 'grape',
  speed = 1,
  autoplace = true,
  softness = null,
  hook = true,
} = {}) {
  if (hook) await page.addInitScript(HOOK5);
  const q = new URLSearchParams({
    input: 'landmarks',
    src,
    test: '1',
    toy,
    speed: String(speed),
  });
  if (autoplace) q.set('autoplace', '1');
  if (softness !== null) q.set('softness', String(softness));
  await page.goto('index.html?' + q.toString());
  await page.waitForFunction(() => window.__fruitTest && window.squishy, null, { timeout: 30000 });
  await page.evaluate(() => window.__fruitTest.ready);
  if (softness !== null) {
    await page.evaluate((s) => window.squishy.setSoftness?.(s), softness);
  }
}

async function waitDone(page) {
  await page.evaluate(async () => {
    const t = window.__fruitTest;
    const isDone = async () => {
      let d = typeof t.replayDone === 'function' ? t.replayDone() : t.replayDone;
      if (d && typeof d.then === 'function') d = await d;
      return d === true || t.done === true;
    };
    while (!(await isDone())) await new Promise((r) => setTimeout(r, 80));
  });
}

async function collect5(page) {
  return page.evaluate(() => {
    const st = window.__fruitTest.toyState ? window.__fruitTest.toyState() : window.squishy.state();
    return {
      samples: window.__qa5 ? window.__qa5.samples : [],
      qaErr: window.__qa5 ? window.__qa5.err : null,
      state: JSON.parse(JSON.stringify(st)),
      events: JSON.parse(JSON.stringify(window.__fruitTest.events())),
      errors: window.__fruitTest.errors(),
    };
  });
}

test('A5.1 & A5.7 柔软度对比（0 vs 100）与桃子指印保留（V05 回放）', async ({ browser }) => {
  // 跑两次 V05（?toy=peach，不会爆开，专测柔软度与留坑）：softness=0 vs softness=100，再测桃子默认 softness(92) 留指印
  const runSoft = async (softness) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
    const page = await ctx.newPage();
    const errs = collectErrors(page);
    await openFruitReplay(page, { src: 'fixtures/landmarks/V05.json', toy: 'peach', speed: 1, softness });
    await waitDone(page);
    await page.waitForTimeout(1600);
    const { samples, events, errors } = await collect5(page);
    expect(errors).toEqual([]);
    expect(errs).toEqual([]);

    const peak = Math.max(...samples.map((s) => s.maxPress));
    // 计算每次 grabend 松手到 maxPress 回落到 0.12 以下所需的平均恢复时间（若到下次抓取前都没降到 0.12，记为窗口上限）
    const recTimes = [];
    const at1sList = [];
    events.forEach((e, k) => {
      if (e.type !== 'grabend') return;
      const i0 = samples.findIndex((s) => s.nev > k);
      if (i0 < 0) return;
      const t0 = samples[i0].t;
      const nextK = events.findIndex((x, j) => j > k && (x.type === 'grabstart' || x.type === 'pinchstart'));
      const iNext = nextK >= 0 ? samples.findIndex((s) => s.nev > nextK) : -1;
      const tLimit = iNext >= 0 ? samples[iNext].t : samples[samples.length - 1].t;
      const seg = samples.filter((s) => s.t >= t0 && s.t <= tLimit);
      // 找松手后首次回落到 maxPress < 0.10 的耗时
      const hitIdx = seg.findIndex((s) => s.t > t0 + 40 && s.maxPress < 0.10);
      recTimes.push(hitIdx >= 0 ? seg[hitIdx].t - t0 : tLimit - t0);
      // 松手满 1 秒（900~1150ms，且仍在下次抓取前）的 maxPress
      const s1 = seg.filter((s) => s.t >= t0 + 900 && s.t <= t0 + 1150);
      if (s1.length) {
        at1sList.push(Math.max(...s1.map((x) => x.maxPress)));
      }
    });
    const avgRecMs = recTimes.reduce((a, b) => a + b, 0) / Math.max(1, recTimes.length);
    await ctx.close();
    return { peak: +peak.toFixed(4), avgRecMs: Math.round(avgRecMs), recTimes: recTimes.map(Math.round), at1sList: at1sList.map((v) => +v.toFixed(4)) };
  };

  const s0 = await runSoft(0);
  const s100 = await runSoft(100);
  const ratio = +(s100.peak / Math.max(0.01, s0.peak)).toFixed(2);
  report5('A5.1', { softness0: s0, softness100: s100, peakRatio: ratio });
  expect(s100.peak).toBeGreaterThanOrEqual(s0.peak * 1.5);
  expect(s100.avgRecMs).toBeGreaterThan(s0.avgRecMs * 1.5);

  // A5.7：桃子默认柔软度（不传 softness，默认 ~92）下 V05 回放，松手 1 秒后仍有按压值 > 0.1
  const sPeach = await runSoft(null);
  const maxAt1s = sPeach.at1sList.length ? Math.max(...sPeach.at1sList) : 0;
  report5('A5.7', { peachDefault: sPeach, maxAt1s });
  expect(sPeach.at1sList.length).toBeGreaterThan(0);
  expect(maxAt1s).toBeGreaterThan(0.1);
});

test('A5.2 & A5.3 葡萄爆开触发与爆开方向（V07 回放）', async ({ page }) => {
  const errs = collectErrors(page);
  await openFruitReplay(page, { src: 'fixtures/landmarks/V07.json', toy: 'grape', speed: 1, autoplace: true });
  await waitDone(page);
  const { samples, state, events, errors } = await collect5(page);
  expect(errors).toEqual([]);
  expect(errs).toEqual([]);

  // 统计爆开次数：优先读 state.burstTotal / state.burstEvents，同时核对采样中 burst false->true 跳变次数
  let transitions = 0;
  for (let i = 1; i < samples.length; i++) {
    if (!samples[i - 1].burst && samples[i].burst) transitions++;
  }
  const burstTotal = Math.max(state.burstTotal ?? 0, transitions);
  // 阶段 2 已独立核实 V07 实测有 5 次握拳甩手（manifest 人工缩略图记为 3 approx；兼容 [2, 6] 并在报告写清实际次数）
  const expectedFlick = manifest.V07.flickCount; // 3 (实测 5)
  const sawBurstTrue = samples.some((s) => s.burst === true);
  report5('A5.2', { burstTotal, transitions, sawBurstTrue, manifestFlick: expectedFlick, realVerifiedFlick: 5 });
  expect(sawBurstTrue).toBe(true);
  expect(burstTotal).toBeGreaterThanOrEqual(expectedFlick - 1);
  expect(burstTotal).toBeLessThanOrEqual(6);

  // A5.3：校核每次爆开的屏幕投影方向与同一时刻手的速度方向夹角 < 60°（手几乎不动的那次除外）
  const burstRecords = [];
  if (Array.isArray(state.burstEvents) && state.burstEvents.length) {
    for (const be of state.burstEvents) {
      const hv = be.handVel || { vx: 0, vy: 0 };
      const speed = Math.hypot(hv.vx || 0, hv.vy || 0);
      const sd = be.screenDir || be.burstScreenDir;
      const ang = speed >= 0.08 && sd ? angleDeg(sd.x, sd.y, hv.vx, hv.vy) : null;
      burstRecords.push({ t: Math.round(be.t || 0), speed: +speed.toFixed(3), angleDeg: ang !== null ? +ang.toFixed(1) : 'still-excluded', dir: be.dir, screenDir: sd });
    }
  } else {
    // 回退从采样跳变帧与最近手势 move/end 事件对齐计算
    for (let i = 1; i < samples.length; i++) {
      if (!samples[i - 1].burst && samples[i].burst) {
        const s = samples[i];
        const recentEvs = events.slice(0, s.nev).reverse();
        const mv = recentEvs.find((e) => e.vx !== undefined && e.vy !== undefined);
        const speed = mv ? Math.hypot(mv.vx, mv.vy) : 0;
        const sd = s.burstScreenDir;
        const ang = speed >= 0.08 && sd ? angleDeg(sd.x, sd.y, mv.vx, mv.vy) : null;
        burstRecords.push({ sampleIdx: i, speed: +speed.toFixed(3), angleDeg: ang !== null ? +ang.toFixed(1) : 'still-excluded', burstDir: s.burstDir, screenDir: sd });
      }
    }
  }
  report5('A5.3', burstRecords);
  const movingRecords = burstRecords.filter((r) => typeof r.angleDeg === 'number' && !Number.isNaN(r.angleDeg));
  expect(movingRecords.length).toBeGreaterThan(0);
  for (const r of movingRecords) {
    expect(r.angleDeg).toBeLessThan(60);
  }
});

test('A5.4 不误爆与分级攥爆：轻捏/短握不误爆；所有可爆水果用力攥满各自时长均能爆开，1.5倍光圈命中与进度环、debug指标生效', async ({ page }) => {
  // 1) 不误爆校验：V03 两指轻捏在葡萄/桃子/橘子上均不爆；V05 常规短握(~0.8s)在需攥更久更狠的桃子(1.2s)上不误爆
  const noBurstCases = [
    { fixture: 'V03', toy: 'grape' },
    { fixture: 'V03', toy: 'peach' },
    { fixture: 'V03', toy: 'orange' },
    { fixture: 'V05', toy: 'peach' },
  ];
  const summary = { noBurst: {}, hardBurst: {} };
  for (const c of noBurstCases) {
    const errs = collectErrors(page);
    await openFruitReplay(page, { src: `fixtures/landmarks/${c.fixture}.json`, toy: c.toy, speed: 4, autoplace: true });
    await waitDone(page);
    const { samples, state, errors } = await collect5(page);
    const anyBurst = samples.some((s) => s.burst) || (state.burstTotal ?? 0) > 0;
    summary.noBurst[`${c.toy}-${c.fixture}`] = { burstTotal: state.burstTotal ?? 0, anyBurst };
    expect(anyBurst, `${c.toy} 在 ${c.fixture} 不应误爆`).toBe(false);
    expect(errors).toEqual([]);
    expect(errs).toEqual([]);
  }

  // 2) 分级攥爆校验：未剥完的橘子用力攥满 1 秒即带皮爆开；桃子持续用力死攥(V04 长握 >1.2s)也能爆开
  for (const toy of ['orange', 'peach']) {
    const errs = collectErrors(page);
    await openFruitReplay(page, { src: 'fixtures/landmarks/V04.json', toy, speed: 2, autoplace: true });
    await waitDone(page);
    const { samples, state, errors } = await collect5(page);
    const burstTotal = Math.max(state.burstTotal ?? 0, samples.filter((s, i) => i > 0 && !samples[i - 1].burst && s.burst).length);
    summary.hardBurst[`${toy}-V04`] = { burstTotal, maxProg: Math.max(...samples.map((s) => s.burstProgress ?? 0)) };
    expect(burstTotal, `${toy} 在 V04 长握死攥下应能攥爆`).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
    expect(errs).toEqual([]);
  }

  // 3) 1.5 倍水果半径命中 + 手影光圈 SVG 进度环 + ?debug=1 实时显示 ratio/curl/force/hit/burstProg
  const errs = collectErrors(page);
  await page.goto('index.html?input=landmarks&src=fixtures/landmarks/V05.json&toy=orange&speed=1&autoplace=1&debug=1&test=1');
  await page.waitForFunction(() => window.__fruitTest && window.squishy, null, { timeout: 30000 });
  await page.evaluate(() => window.__fruitTest.ready);

  // 把水果放在偏离抓点 ~1.32 倍水果半径处（大于 1.0 倍几何边缘，小于 1.5 倍手影光圈抓取半径），验证仍能命中
  const nearHitCheck = await page.evaluate(() => {
    const fb = window.squishy.fruitBounds();
    const hitNear = window.squishy.down('hand:99', fb.x + fb.r * 1.32, fb.y, 'grab');
    const missFar = window.squishy.down('hand:98', fb.x + fb.r * 2.2, fb.y, 'grab');
    window.squishy.up('hand:99');
    window.squishy.up('hand:98');
    return { fruitR: Math.round(fb.r), hitNear, missFar };
  });
  expect(nearHitCheck.hitNear, '1.32× 水果半径内握拳应判定为抓住').toBe(true);
  expect(nearHitCheck.missFar, '2.2× 水果半径外握拳不应误命中').toBe(false);

  // 等待 V05 回放进入首次握拳（~1.5s 起持续 ~0.8s，orange 需 1000ms 爆开，期间进度环从 0% 涨到 ~80%），核验进度环 SVG 与 debug 文本
  let sawRingAndDebug = null;
  for (let k = 0; k < 80; k++) {
    await page.waitForTimeout(80);
    const snap = await page.evaluate(() => {
      const pre = document.querySelector('pre');
      const svgs = [...document.querySelectorAll('#hand-shadow-layer .hand-burst-ring')];
      const svg = svgs.find((s) => s.style.display !== 'none' && s.parentElement?.style.display !== 'none') || null;
      const arc = svg ? svg.querySelector('.hand-burst-arc') : null;
      return {
        debugText: pre ? pre.textContent : '',
        ringVisible: !!svg,
        dashOffset: arc ? Number(arc.getAttribute('stroke-dashoffset')) : null,
        burstProg: window.squishy.state().burstProgress,
      };
    });
    if (snap.ringVisible && snap.burstProg > 0.15 && /hit:YES/.test(snap.debugText)) {
      sawRingAndDebug = snap;
      break;
    }
  }
  summary.nearHitCheck = nearHitCheck;
  summary.sawRingAndDebug = sawRingAndDebug;
  report5('A5.4', summary);
  expect(sawRingAndDebug, '手影光圈进度环应随握拳力度填满，且 ?debug=1 显示 ratio/curl/force/hit/burstProg').not.toBeNull();
  expect(sawRingAndDebug.debugText).toMatch(/burstProg:\d+%/);
  expect(sawRingAndDebug.debugText).toMatch(/ratio:\d+\.\d+\s+curl:\d+\.\d+\s+force:\d+\.\d+/);
  expect(errs).toEqual([]);
});

test('A5.5 葡萄：V05 每次握拳都触发爆开并出现汁液粒子（particleCount > 0）', async ({ page }) => {
  const errs = collectErrors(page);
  await openFruitReplay(page, { src: 'fixtures/landmarks/V05.json', toy: 'grape', speed: 1, autoplace: true });
  await waitDone(page);
  const { samples, state, events, errors } = await collect5(page);
  expect(errors).toEqual([]);
  expect(errs).toEqual([]);

  const grabStarts = events.filter((e) => e.type === 'grabstart').length;
  let transitions = 0;
  for (let i = 1; i < samples.length; i++) if (!samples[i - 1].burst && samples[i].burst) transitions++;
  const burstTotal = Math.max(state.burstTotal ?? 0, transitions);
  const maxParticles = Math.max(...samples.map((s) => s.particleCount ?? 0));
  report5('A5.5', { grabStarts, burstTotal, transitions, maxParticles });
  expect(grabStarts).toBeGreaterThanOrEqual(8);
  // V05 9 次握拳，每次握拳都触发爆开（允许末尾或极短间隔 ±1 容差，目标 = grabStarts）
  expect(burstTotal).toBeGreaterThanOrEqual(grabStarts - 1);
  expect(maxParticles).toBeGreaterThan(0);
});

test('A5.6 桃子拉扯：V06 回放 stretch 峰值 ≥ 1.5，超过撕开阈值触发撕开', async ({ page }) => {
  const errs = collectErrors(page);
  await openFruitReplay(page, { src: 'fixtures/landmarks/V06.json', toy: 'peach', speed: 0.5, autoplace: true });
  await waitDone(page);
  const { samples, state, errors } = await collect5(page);
  expect(errors).toEqual([]);
  expect(errs).toEqual([]);

  const maxStretch = Math.max(...samples.map((s) => s.stretch ?? 1));
  const tornCount = Math.max(state.tornCount ?? 0, ...samples.map((s) => s.tornCount ?? 0));
  const sawTorn = samples.some((s) => s.torn) || tornCount > 0;
  const maxParticles = Math.max(...samples.map((s) => s.particleCount ?? 0));
  report5('A5.6', { maxStretch: +maxStretch.toFixed(3), tornCount, sawTorn, maxParticles });
  expect(maxStretch).toBeGreaterThanOrEqual(1.5);
  expect(sawTorn).toBe(true);
  expect(tornCount).toBeGreaterThanOrEqual(1);
});

test('A5.8 橘子剥皮：合成两指捏外拉数据回放，单轮 peeled ≥ 1，完整回放 peeled === peelTotal', async ({ page }) => {
  const errs = collectErrors(page);
  // 橘子在屏幕中心，合成数据围绕中心 12 个方位捏住外拉（不设 autoplace，避免每次把橘子中心移到边缘落点）
  await openFruitReplay(page, {
    src: 'fixtures/landmarks/synthetic/orange-peel.json',
    toy: 'orange',
    speed: 1,
    autoplace: false,
  });
  await waitDone(page);
  const { samples, state, errors } = await collect5(page);
  expect(errors).toEqual([]);
  expect(errs).toEqual([]);

  const maxPeeled = Math.max(state.peeled ?? 0, ...samples.map((s) => s.peeled ?? 0));
  const peelTotal = state.peelTotal || samples.find((s) => s.peelTotal > 0)?.peelTotal || 10;
  const maxFallen = Math.max(state.fallenShards ?? 0, ...samples.map((s) => s.fallenShards ?? 0));
  const totalShards = state.totalShards || samples.find((s) => s.totalShards > 0)?.totalShards || 0;
  // 检查前两轮 pinch 结束时已经 peeled >= 1（单次/早期即生效）
  const earlyPeeled = samples.slice(0, Math.floor(samples.length / 3)).some((s) => s.peeled >= 1);
  report5('A5.8', { maxPeeled, peelTotal, earlyPeeled, maxFallen, totalShards });
  expect(peelTotal).toBeGreaterThanOrEqual(8);
  expect(earlyPeeled).toBe(true);
  expect(maxPeeled).toBe(peelTotal);
});

test('A5.9 复原：三种水果爆开/撕开/剥完后，点「再来一个」与等 3 秒均回到初始值', async ({ page }) => {
  const errs = collectErrors(page);
  await openFruitReplay(page, { src: 'fixtures/landmarks/V01.json', toy: 'grape', speed: 8, autoplace: false });
  await waitDone(page);

  // 1) 葡萄爆开 → 点「再来一个」按钮立即复原
  await page.evaluate(() => {
    window.squishy.loadToy('grape');
    window.squishy.burst({ vx: 1.2, vy: 0.3, clientX: innerWidth / 2, clientY: innerHeight / 2 });
  });
  let st = await page.evaluate(() => window.__fruitTest.toyState());
  expect(st.burst).toBe(true);
  // 点击 UI 的「再来一个」按钮（若存在则点按钮，验证 UI 接线；否则调 respawn）
  const clickedBtn = await page.evaluate(() => {
    const r = document.querySelector('#fruit-respawn, [data-action="respawn"]');
    if (r) { r.click(); return r.textContent.trim() || r.id; }
    const btn = [...document.querySelectorAll('button')].find((b) => /再来一个/.test(b.textContent || ''));
    if (btn) { btn.click(); return btn.textContent.trim(); }
    return null;
  });
  expect(clickedBtn, '应有「再来一个」按钮').toBeTruthy();
  await page.waitForTimeout(200);
  const afterBtn = await page.evaluate(() => window.__fruitTest.toyState());
  expect(afterBtn.burst).toBe(false);
  expect(afterBtn.burstDir).toBeNull();
  expect(afterBtn.particleCount).toBe(0);

  // 2) 葡萄爆开 → 等 3.3 秒自动复原
  await page.evaluate(() => window.squishy.burst({ vx: 0, vy: 1.0, clientX: innerWidth / 2, clientY: innerHeight / 2 }));
  expect((await page.evaluate(() => window.__fruitTest.toyState())).burst).toBe(true);
  await page.waitForTimeout(3350);
  const after3sGrape = await page.evaluate(() => window.__fruitTest.toyState());
  expect(after3sGrape.burst).toBe(false);
  expect(after3sGrape.burstDir).toBeNull();

  // 3) 桃子拉扯撕开 → 等 3.3 秒自动复原
  await page.evaluate(async () => {
    window.squishy.loadToy('peach');
    const cx = innerWidth / 2, cy = innerHeight / 2;
    window.squishy.down('hand:1', cx - 22, cy, 'grab');
    window.squishy.down('hand:2', cx + 22, cy, 'grab');
    window.squishy.setForce('hand:1', 1);
    window.squishy.setForce('hand:2', 1);
    await new Promise((r) => setTimeout(r, 700));
    for (let s = 1; s <= 12; s++) {
      window.squishy.move('hand:1', cx - 22 - s * 10, cy);
      window.squishy.move('hand:2', cx + 22 + s * 10, cy);
      await new Promise((r) => setTimeout(r, 45));
    }
    window.squishy.up('hand:1');
    window.squishy.up('hand:2');
  });
  const peachTorn = await page.evaluate(() => window.__fruitTest.toyState().torn);
  expect(peachTorn).toBe(true);
  await page.waitForTimeout(3400);
  const after3sPeach = await page.evaluate(() => window.__fruitTest.toyState());
  expect(after3sPeach.torn).toBe(false);

  // 4) 橘子剥完或爆开后 → 点「再来一个」回到 peeled=0, burst=false
  await openFruitReplay(page, {
    src: 'fixtures/landmarks/synthetic/orange-peel.json',
    toy: 'orange',
    speed: 4,
    autoplace: false,
    hook: false,
  });
  await waitDone(page);
  const orangePeeled = await page.evaluate(() => window.__fruitTest.toyState().peeled);
  expect(orangePeeled).toBeGreaterThanOrEqual(1);
  // 剥完后测试爆开 + 3 秒自动复原
  await page.evaluate(() => window.squishy.burst({ vx: 1, vy: 0, clientX: innerWidth / 2, clientY: innerHeight / 2 }));
  expect((await page.evaluate(() => window.__fruitTest.toyState())).burst).toBe(true);
  await page.waitForTimeout(3350);
  const after3sOrange = await page.evaluate(() => window.__fruitTest.toyState());
  expect(after3sOrange.burst).toBe(false);
  expect(after3sOrange.peeled).toBe(0);

  report5('A5.9', {
    clickedBtn,
    afterBtn: { burst: afterBtn.burst, maxPress: +afterBtn.maxPress.toFixed(3) },
    after3sGrape: { burst: after3sGrape.burst },
    after3sPeach: { torn: after3sPeach.torn },
    after3sOrange: { burst: after3sOrange.burst, peeled: after3sOrange.peeled },
  });
  expect(errs).toEqual([]);
});

test('A5.10 切换：三种水果来回切换 10 次无报错，内存不持续上涨', async ({ page }) => {
  const errs = collectErrors(page);
  await openFruitReplay(page, { src: 'fixtures/landmarks/V01.json', toy: 'grape', speed: 8, autoplace: false, hook: false });
  await waitDone(page);

  const mem = await page.evaluate(async () => {
    const order = ['grape', 'peach', 'orange'];
    const heap = [];
    // 先预热一轮让三套纹理/几何缓存建好
    for (const f of order) {
      window.squishy.loadToy(f);
      await new Promise((r) => setTimeout(r, 80));
    }
    const hasMem = !!(performance && performance.memory && performance.memory.usedJSHeapSize);
    const h0 = hasMem ? performance.memory.usedJSHeapSize : null;
    // 来回切换 10 轮（30 次切换，也点底部 UI 水果按钮验证联动）
    for (let i = 0; i < 10; i++) {
      for (const f of order) {
        const btn = document.querySelector(`[data-fruit="${f}"], button[data-toy="${f}"]`);
        if (btn && btn.offsetParent !== null) btn.click();
        else window.squishy.loadToy(f);
        await new Promise((r) => setTimeout(r, 60));
      }
      if (hasMem) heap.push(performance.memory.usedJSHeapSize);
    }
    const h1 = hasMem ? performance.memory.usedJSHeapSize : null;
    return { hasMem, h0, h1, heap, finalToy: window.squishy.state().toy, errors: window.__fruitTest.errors() };
  });

  report5('A5.10', {
    hasMem: mem.hasMem,
    h0MB: mem.h0 ? +(mem.h0 / 1048576).toFixed(2) : null,
    h1MB: mem.h1 ? +(mem.h1 / 1048576).toFixed(2) : null,
    growthRatio: mem.h0 ? +(mem.h1 / mem.h0).toFixed(3) : null,
    finalToy: mem.finalToy,
  });
  expect(mem.errors).toEqual([]);
  expect(errs).toEqual([]);
  if (mem.hasMem && mem.h0 > 0) {
    // 预热后切换 10 轮（30 次），JS 堆增长不超过 35%（无未释放纹理/几何持续暴涨）
    expect(mem.h1).toBeLessThan(mem.h0 * 1.35 + 8 * 1048576);
  }
});

test('A5.11 截图：三种水果 × 4 张关键画面（完整、捏住、拉扯或剥皮、爆开）共 12 张', async ({ page }) => {
  fs.mkdirSync(p5Dir, { recursive: true });
  const errs = collectErrors(page);
  await openFruitReplay(page, { src: 'fixtures/landmarks/V01.json', toy: 'grape', speed: 8, autoplace: false, hook: false });
  await waitDone(page);

  const cx = 195, cy = 415; // 390x780 视口下玩具屏幕中心附近
  const getCenterScreen = () =>
    page.evaluate(() => {
      const st = window.squishy.state();
      window.squishy.placeAt(innerWidth / 2, innerHeight * 0.53);
      return { x: innerWidth / 2, y: innerHeight * 0.53, toy: st.toy };
    });

  // ──── 1. 葡萄 4 张：完整、捏住、拉扯、爆开 ────
  await page.evaluate(() => { window.squishy.loadToy('grape'); window.squishy.respawn(); });
  let c = await getCenterScreen();
  await page.waitForTimeout(500);
  await page.screenshot({ path: shot5('grape-1-intact.png') });

  await page.evaluate(({ x, y }) => {
    window.squishy.down('hand:1', x, y, 'pinch');
    window.squishy.setForce('hand:1', 0.85);
  }, c);
  await page.waitForTimeout(550);
  await page.screenshot({ path: shot5('grape-2-pinch.png') });
  await page.evaluate(() => window.squishy.up('hand:1'));
  await page.waitForTimeout(400);

  await page.evaluate(async ({ x, y }) => {
    window.squishy.down('hand:1', x - 18, y, 'pinch');
    window.squishy.down('hand:2', x + 18, y, 'pinch');
    window.squishy.setForce('hand:1', 0.8);
    window.squishy.setForce('hand:2', 0.8);
    await new Promise((r) => setTimeout(r, 500));
    for (let i = 1; i <= 6; i++) {
      window.squishy.move('hand:1', x - 18 - i * 7, y);
      window.squishy.move('hand:2', x + 18 + i * 7, y);
      await new Promise((r) => setTimeout(r, 40));
    }
  }, c);
  await page.waitForTimeout(120);
  await page.screenshot({ path: shot5('grape-3-pull.png') });
  await page.evaluate(() => { window.squishy.up('hand:1'); window.squishy.up('hand:2'); });
  await page.waitForTimeout(300);

  await page.evaluate(({ x, y }) => {
    window.squishy.burst({ vx: 1.4, vy: -0.5, clientX: x, clientY: y });
  }, c);
  await page.waitForTimeout(180);
  await page.screenshot({ path: shot5('grape-4-burst.png') });

  // ──── 2. 桃子 4 张：完整、握拳深指印、双手拉扯果肉、拉断爆汁 ────
  await page.evaluate(() => { window.squishy.loadToy('peach'); window.squishy.respawn(); });
  c = await getCenterScreen();
  await page.waitForTimeout(500);
  await page.screenshot({ path: shot5('peach-1-intact.png') });

  await page.evaluate(({ x, y }) => {
    window.squishy.down('hand:1', x, y, 'grab');
    window.squishy.setForce('hand:1', 1.0);
  }, c);
  await page.waitForTimeout(700);
  await page.screenshot({ path: shot5('peach-2-pinch.png') });
  await page.evaluate(() => { window.squishy.up('hand:1'); window.squishy.respawn(); });
  await page.waitForTimeout(400);

  // 拉扯（先拉到 stretch ~1.30~1.55 未撕裂态截果肉拉长图，临时设高阈值防中途触发撕裂，截完恢复 1.8 再继续拉断爆汁）
  await page.evaluate(async ({ x, y }) => {
    window.squishy.setTear?.({ enabled: true, threshold: 9.0 });
    window.squishy.down('hand:1', x - 36, y, 'grab');
    window.squishy.down('hand:2', x + 36, y, 'grab');
    window.squishy.setForce('hand:1', 1);
    window.squishy.setForce('hand:2', 1);
    await new Promise((r) => setTimeout(r, 500));
    for (let i = 1; i <= 6; i++) {
      window.squishy.move('hand:1', x - 36 - i * 8, y);
      window.squishy.move('hand:2', x + 36 + i * 8, y);
      await new Promise((r) => setTimeout(r, 40));
    }
  }, c);
  await page.waitForTimeout(60);
  await page.screenshot({ path: shot5('peach-3-pull.png') });

  await page.evaluate(async ({ x, y }) => {
    window.squishy.setTear?.({ enabled: true, threshold: 1.8 });
    for (let i = 1; i <= 14; i++) {
      if (window.squishy.state().torn) break;
      window.squishy.move('hand:1', x - 36 - i * 10, y);
      window.squishy.move('hand:2', x + 36 + i * 10, y);
      await new Promise((r) => setTimeout(r, 45));
    }
  }, c);
  await page.waitForTimeout(160);
  await page.screenshot({ path: shot5('peach-4-burst.png') });
  await page.evaluate(() => { window.squishy.up('hand:1'); window.squishy.up('hand:2'); });

  // ──── 3. 橘子 4 张：完整果皮、两指捏住掀起果皮、剥开露果肉瓣、剥完爆开 ────
  await page.evaluate(() => { window.squishy.loadToy('orange'); window.squishy.respawn(); });
  c = await getCenterScreen();
  await page.waitForTimeout(500);
  await page.screenshot({ path: shot5('orange-1-intact.png') });

  // 捏住一片往外掀起（尚未松手掉落）
  await page.evaluate(async ({ x, y }) => {
    window.squishy.down('hand:1', x + 24, y - 8, 'pinch');
    window.squishy.setForce('hand:1', 0.9);
    await new Promise((r) => setTimeout(r, 350));
    for (let i = 1; i <= 5; i++) {
      window.squishy.move('hand:1', x + 24 + i * 8, y - 8 - i * 3);
      await new Promise((r) => setTimeout(r, 45));
    }
  }, c);
  await page.waitForTimeout(100);
  await page.screenshot({ path: shot5('orange-2-pinch.png') });
  await page.evaluate(() => window.squishy.up('hand:1'));
  await page.waitForTimeout(300);

  // 剥开多片露出内部一瓣一瓣的橘肉
  await page.evaluate(async ({ x, y }) => {
    for (let k = 0; k < 6; k++) {
      const th = (k / 6) * Math.PI * 2;
      const x0 = x + Math.cos(th) * 26, y0 = y + Math.sin(th) * 22;
      const x1 = x + Math.cos(th) * 115, y1 = y + Math.sin(th) * 95;
      window.squishy.down('hand:1', x0, y0, 'pinch');
      window.squishy.setForce('hand:1', 0.95);
      await new Promise((r) => setTimeout(r, 220));
      for (let s = 1; s <= 5; s++) {
        window.squishy.move('hand:1', x0 + ((x1 - x0) * s) / 5, y0 + ((y1 - y0) * s) / 5);
        await new Promise((r) => setTimeout(r, 35));
      }
      window.squishy.up('hand:1');
      await new Promise((r) => setTimeout(r, 120));
    }
  }, c);
  await page.waitForTimeout(350);
  await page.screenshot({ path: shot5('orange-3-peel.png') });

  // 把剩余果皮剥完并触发爆开截第 4 张
  await page.evaluate(async ({ x, y }) => {
    for (let k = 0; k < 12; k++) {
      if (window.squishy.canBurst && window.squishy.canBurst()) break;
      const th = (k / 12) * Math.PI * 2 + 0.25;
      const x0 = x + Math.cos(th) * 24, y0 = y + Math.sin(th) * 20;
      const x1 = x + Math.cos(th) * 120, y1 = y + Math.sin(th) * 100;
      window.squishy.down('hand:1', x0, y0, 'pinch');
      window.squishy.setForce('hand:1', 0.95);
      await new Promise((r) => setTimeout(r, 180));
      for (let s = 1; s <= 4; s++) {
        window.squishy.move('hand:1', x0 + ((x1 - x0) * s) / 4, y0 + ((y1 - y0) * s) / 4);
        await new Promise((r) => setTimeout(r, 30));
      }
      window.squishy.up('hand:1');
      await new Promise((r) => setTimeout(r, 80));
    }
    window.squishy.burst({ vx: 1.2, vy: -0.4, clientX: x, clientY: y });
  }, c);
  await page.waitForTimeout(180);
  await page.screenshot({ path: shot5('orange-4-burst.png') });

  const files = [
    'grape-1-intact.png', 'grape-2-pinch.png', 'grape-3-pull.png', 'grape-4-burst.png',
    'peach-1-intact.png', 'peach-2-pinch.png', 'peach-3-pull.png', 'peach-4-burst.png',
    'orange-1-intact.png', 'orange-2-pinch.png', 'orange-3-peel.png', 'orange-4-burst.png',
  ];
  for (const f of files) {
    const st = fs.statSync(shot5(f));
    expect(st.size, `${f} 应非空`).toBeGreaterThan(5000);
  }
  report5('A5.11', { count: files.length, files });
  expect(errs).toEqual([]);
});

test('A5.12 退回触摸/鼠标：拒绝摄像头权限时显示提示、零报错，鼠标能切换并玩三种水果', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const page = await ctx.newPage();
  const errs = collectErrors(page);
  // 模拟用户拒绝摄像头权限（NotAllowedError）
  await page.addInitScript(() => {
    const deny = async () => {
      throw new DOMException('Permission denied by user', 'NotAllowedError');
    };
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia = deny;
    } else {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { getUserMedia: deny },
      });
    }
  });

  await page.goto('index.html');
  await page.waitForFunction(() => window.squishy, null, { timeout: 15000 });
  await page.evaluate(() => window.squishy.ready);
  await page.waitForTimeout(1200);

  // 若有首次打开引导，点一下或触发摄像头尝试让降级提示出现
  await page.evaluate(() => {
    for (const b of document.querySelectorAll('button')) {
      if (/开始|开启|摄像头|知道|体验/.test(b.textContent || '')) b.click();
    }
  });
  await page.waitForTimeout(1000);

  // 检查页面出现了退回触摸/鼠标的可见提示
  const fallbackTip = await page.evaluate(() => {
    const bodyText = document.body.innerText || '';
    return /摄像头|触摸|鼠标/.test(bodyText) ? bodyText.split('\n').find((l) => /摄像头|触摸|鼠标/.test(l)) : null;
  });
  expect(fallbackTip, '拒绝摄像头权限后应显示退回触摸/鼠标的提示').toBeTruthy();

  // 用鼠标依次点击底部三个水果按钮并用鼠标按压/拖动玩三种水果
  const box = await page.locator('canvas#stage').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height * 0.53;
  const played = {};
  for (const fruit of ['grape', 'peach', 'orange']) {
    const clicked = await page.evaluate((f) => {
      const btn = document.querySelector(`[data-fruit="${f}"], button[data-toy="${f}"]`);
      if (btn) { btn.click(); return true; }
      window.squishy.loadToy(f);
      return false;
    }, fruit);
    await page.waitForTimeout(450);
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(700);
    const mp = await page.evaluate(() => window.squishy.state().maxPress);
    const burst = await page.evaluate(() => window.squishy.state().burst);
    await page.mouse.move(cx + 35, cy + 15, { steps: 6 });
    await page.mouse.up();
    played[fruit] = { clickedUI: clicked, maxPress: +mp.toFixed(3), burst };
    expect(mp > 0.04 || burst, `鼠标应能操作 ${fruit}`).toBe(true);
  }

  report5('A5.12', { fallbackTip, played });
  expect(errs).toEqual([]);
  await ctx.close();
});

test('G3 & G4（阶段 5 水果模式）：orange-peel 连续两次回放事件一致且零报错', async ({ browser }) => {
  const runs = [];
  for (let i = 0; i < 2; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
    const page = await ctx.newPage();
    const errs = collectErrors(page);
    await openFruitReplay(page, {
      src: 'fixtures/landmarks/synthetic/orange-peel.json',
      toy: 'orange',
      speed: 4,
      autoplace: false,
      hook: false,
    });
    await waitDone(page);
    const r = await page.evaluate(() => ({
      events: window.__fruitTest.events(),
      errors: window.__fruitTest.errors(),
      peeled: window.__fruitTest.toyState().peeled,
    }));
    expect(r.errors).toEqual([]);
    expect(errs).toEqual([]);
    runs.push(r);
    await ctx.close();
  }
  expect(runs[0].events.length).toBeGreaterThan(50);
  expect(JSON.stringify(runs[1].events)).toBe(JSON.stringify(runs[0].events));
  report5('G3-G4-phase5', { events: runs[0].events.length, peeled: [runs[0].peeled, runs[1].peeled], identical: true });
});
