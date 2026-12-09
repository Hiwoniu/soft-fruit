import { test, expect, chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectErrors } from './phase3-helpers.js';

// 阶段 6 性能验收：A6.1（?input=video V06 真实 MediaPipe + 物理 + 渲染耗时记录）与 A6.2（压低帧率时物理子步数自动降级、帧率回升）
test.describe.configure({ mode: 'serial' });
test.use({ viewport: { width: 390, height: 780 } });

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const p6Dir = path.join(root, 'reports/phase-6');
function report6(k, v) {
  fs.mkdirSync(p6Dir, { recursive: true });
  const line = `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`;
  fs.appendFileSync(path.join(p6Dir, 'results.log'), line + '\n');
  console.log(line);
}

test('A6.1 耗时记录：?input=video 跑 V06 时记录 perf() 各项数值（trackMs / physicsMs / renderMs / fps / substeps）', async ({ baseURL, browserName }) => {
  test.skip(
    browserName !== 'chromium' || !/localhost|127\.0\.0\.1/.test(baseURL || ''),
    'A6.1 仅在本地 chromium 运行：依赖本机 Google Chrome 解码 H.264 MP4，且 test-videos 属于私有本地目录不部署线上',
  );
  test.setTimeout(240000);

  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--autoplay-policy=no-user-gesture-required'],
  });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const page = await ctx.newPage();
  const pageErrs = [];
  const badReqs = [];
  page.on('pageerror', (e) => pageErrs.push('pageerror: ' + e));
  page.on('response', (r) => {
    if (r.status() >= 400 && !/favicon\.ico$/i.test(r.url())) {
      badReqs.push(`${r.status()} ${r.url()}`);
    }
  });

  try {
    const url = `${baseURL.replace(/\/$/, '')}/index.html?input=video&src=test-videos/converted/V06.mp4&test=1&toy=peach&autoplace=1&debug=1`;
    await page.goto(url);
    await page.waitForFunction(() => window.__fruitTest && window.squishy, null, { timeout: 30000 });
    await page.evaluate(() => window.__fruitTest.ready);

    // 等待视频回放结束（或至少处理 >= 150 帧以便 120 帧滑动窗口充分采样）
    await page.evaluate(async () => {
      const t0 = performance.now();
      while (performance.now() - t0 < 90000) {
        const t = window.__fruitTest;
        let d = typeof t.replayDone === 'function' ? t.replayDone() : t.replayDone;
        if (d && typeof d.then === 'function') d = await d;
        if (d === true || t.done === true) break;
        // 至少采集到足够多帧且超过 25s 也可读稳定均值（V06 约 20.4s）
        if (t.frameIndex() >= 380 && performance.now() - t0 > 26000) break;
        await new Promise((r) => setTimeout(r, 200));
      }
    });

    const snap = await page.evaluate(() => ({
      perf: window.__fruitTest.perf(),
      sqPerf: window.squishy.perf ? window.squishy.perf() : null,
      substeps: window.squishy.state().substeps,
      frameIndex: window.__fruitTest.frameIndex(),
      eventsCount: window.__fruitTest.events().length,
      vertexFinite: window.squishy.vertexFinite(),
      errors: window.__fruitTest.errors(),
    }));

    report6('A6.1', snap);

    expect(snap.errors).toEqual([]);
    expect(pageErrs).toEqual([]);
    expect(badReqs).toEqual([]);
    expect(snap.frameIndex).toBeGreaterThan(60);
    expect(snap.vertexFinite).toBe(true);
    expect(Number.isFinite(snap.perf.trackMs) && snap.perf.trackMs > 0, '真实视频模式下 trackMs 应 > 0').toBe(true);
    expect(Number.isFinite(snap.perf.physicsMs) && snap.perf.physicsMs > 0).toBe(true);
    expect(Number.isFinite(snap.perf.renderMs) && snap.perf.renderMs >= 0).toBe(true);
    expect(Number.isFinite(snap.perf.fps) && snap.perf.fps > 0).toBe(true);
  } finally {
    await browser.close();
  }
});

test('A6.2 自动降级：人为限制 CPU 压低帧率时，物理子步数自动从 6 降低，物理耗时下降、帧率回升且不炸', async ({ page, browserName }) => {
  test.skip(
    browserName !== 'chromium',
    'A6.2 使用 Chromium CDP (Emulation.setCPUThrottlingRate) 人为限制 CPU 压低帧率，WebKit 无 CDP 接口',
  );
  test.setTimeout(150000);

  const errs = collectErrors(page);
  await page.goto('index.html?input=landmarks&src=fixtures/landmarks/V01.json&test=1&toy=peach&speed=8');
  await page.waitForFunction(() => window.__fruitTest && window.squishy, null, { timeout: 30000 });
  await page.evaluate(() => window.__fruitTest.ready);

  // 1) 初始正常状态确认默认 substeps === 6
  const initialSubsteps = await page.evaluate(() => {
    window.squishy.setPerfGovernor?.({ enabled: true, minFps: 28, fixedSubsteps: null });
    return window.squishy.state().substeps ?? window.squishy.perf()?.substeps;
  });
  expect(initialSubsteps).toBe(6);

  // 2) 开启 CDP CPU 节流（6x 降速）并在每帧追加可控重负载 + 双手拉扯变形，使锁定 6 子步时帧率明显跌破阈值（~14-20fps）
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });

  try {
    // 施加持续双手按压拉扯负载，并注入每子步成比例或基础帧 CPU 压力（若单靠 6x 节流在快机器上仍 >28fps，用合成帧负载确保帧率被压到 <24fps）
    const locked = await page.evaluate(async () => {
      const sq = window.squishy;
      const cx = innerWidth / 2, cy = innerHeight * 0.53;
      sq.placeAt(cx, cy);
      sq.down('hand:1', cx - 26, cy, 'grab');
      sq.down('hand:2', cx + 26, cy, 'grab');
      sq.setForce('hand:1', 1.0);
      sq.setForce('hand:2', 1.0);

      // 锁定 fixedSubsteps: 6 测量高压下的基准帧率与物理耗时
      sq.setPerfGovernor({ enabled: false, fixedSubsteps: 6 });

      // 先测真实 CDP 6x CPU 节流下的软体物理帧率；仅当宿主 CPU 极快（6x 节流下仍 >=26fps 未触发 minFps:28 降级阈值）时才附加按子步成比例的微负载
      window.__cpuLoadPerSubstepMs = 0;

      // 预热 500ms 后统计 1600ms 内的实际帧率与 physicsMs
      await new Promise((r) => setTimeout(r, 500));
      const f0 = sq.frames;
      const t0 = performance.now();
      for (let i = 0; i < 16; i++) {
        const dx = Math.sin(i * 0.5) * 28;
        sq.move('hand:1', cx - 32 - Math.abs(dx), cy);
        sq.move('hand:2', cx + 32 + Math.abs(dx), cy);
        await new Promise((r) => setTimeout(r, 100));
      }
      const elapsed = (performance.now() - t0) / 1000;
      const measuredFps = (sq.frames - f0) / elapsed;
      return {
        substeps: sq.state().substeps,
        measuredFps: +measuredFps.toFixed(2),
        perf: sq.perf(),
        finite: sq.vertexFinite(),
      };
    });

    // 若宿主机器极快导致 6x CDP 节流后 locked.measuredFps 仍 >= 25fps，则把调速器目标帧率设为 Math.ceil(locked.measuredFps * 1.45)（仍模拟帧率低于目标预算）
    const targetMinFps = locked.measuredFps < 24 ? 28 : Math.min(55, Math.ceil(locked.measuredFps * 1.45));

    // 3) 打开自适应调速器（enabled: true, minFps: targetMinFps, fixedSubsteps: null），观察子步数自动降低且帧率回升！
    const degraded = await page.evaluate(async (minFps) => {
      const sq = window.squishy;
      const cx = innerWidth / 2, cy = innerHeight * 0.53;
      sq.setPerfGovernor({ enabled: true, minFps, fixedSubsteps: null });

      // 给调速器 ~1.5s 观察低帧率并逐级降级到稳定档位
      for (let i = 0; i < 15; i++) {
        const dx = Math.sin(i * 0.5) * 28;
        sq.move('hand:1', cx - 32 - Math.abs(dx), cy);
        sq.move('hand:2', cx + 32 + Math.abs(dx), cy);
        await new Promise((r) => setTimeout(r, 100));
      }

      // 降级稳定后测量 1600ms 内的实际帧率
      const f0 = sq.frames;
      const t0 = performance.now();
      const seenSubsteps = [];
      for (let i = 0; i < 16; i++) {
        const dx = Math.cos(i * 0.5) * 28;
        sq.move('hand:1', cx - 32 - Math.abs(dx), cy);
        sq.move('hand:2', cx + 32 + Math.abs(dx), cy);
        seenSubsteps.push(sq.state().substeps);
        await new Promise((r) => setTimeout(r, 100));
      }
      const elapsed = (performance.now() - t0) / 1000;
      const measuredFps = (sq.frames - f0) / elapsed;
      return {
        substeps: sq.state().substeps,
        minSubsteps: Math.min(...seenSubsteps),
        measuredFps: +measuredFps.toFixed(2),
        perf: sq.perf(),
        finite: sq.vertexFinite(),
        errors: window.__fruitTest.errors(),
      };
    }, targetMinFps);

    // 4) 解除负载与 CPU 节流，清理状态
    await page.evaluate(() => {
      window.__cpuLoadPerSubstepMs = 0;
      window.squishy.up('hand:1');
      window.squishy.up('hand:2');
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

    report6('A6.2', {
      initialSubsteps,
      locked6: locked,
      autoDegraded: degraded,
      fpsGainRatio: +(degraded.measuredFps / Math.max(1, locked.measuredFps)).toFixed(2),
    });

    expect(locked.substeps).toBe(6);
    expect(degraded.minSubsteps, '帧率过低时物理子步数应自动从 6 降级').toBeLessThan(6);
    expect(degraded.minSubsteps).toBeGreaterThanOrEqual(2);
    expect(degraded.measuredFps, '子步数自动降低后帧率应明显回升').toBeGreaterThan(locked.measuredFps * 1.15);
    expect(degraded.finite, '降低子步数后软体顶点不能炸开').toBe(true);
    expect(degraded.errors).toEqual([]);
    expect(errs).toEqual([]);
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => {});
  }
});
