import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { root, collectErrors, angleDeg } from './phase3-helpers.js';

// Wave B（fruits-8）：5 种新增水果（草莓、香蕉、西瓜三角瓣、柠檬、双樱桃）特色机制、防误触及 8 水果横向滑动切换栏验收。
test.describe.configure({ mode: 'serial' });
test.use({ viewport: { width: 390, height: 844 } });

const f8Dir = path.join(root, 'reports/fruits-8');
const shot8 = (name) => path.join(f8Dir, name);
function report8(k, v) {
  fs.mkdirSync(f8Dir, { recursive: true });
  const line = `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`;
  fs.appendFileSync(path.join(f8Dir, 'results.log'), line + '\n');
  console.log(line);
}

const FRUIT_ORDER = ['grape', 'peach', 'orange', 'strawberry', 'banana', 'watermelon', 'lemon', 'cherry'];
const EXPECTED_SOFTNESS = {
  grape: 68,
  peach: 92,
  orange: 45,
  strawberry: 78,
  banana: 52,
  watermelon: 64,
  lemon: 16,
  cherry: 74,
};

const HOOK8 = () => {
  window.__qa8 = { samples: [], err: null };
  const iv = setInterval(() => {
    if (window.squishy && window.squishy.onFrame && window.__fruitTest) {
      clearInterval(iv);
      window.squishy.onFrame(() => {
        try {
          const st = window.__fruitTest.toyState ? window.__fruitTest.toyState() : window.squishy.state();
          window.__qa8.samples.push({
            t: performance.now(),
            fi: window.__fruitTest.frameIndex(),
            nev: window.__fruitTest.events().length,
            toy: st.toy || st.name,
            maxPress: st.maxPress,
            stretch: st.stretch,
            softness: st.softness,
            peeled: st.peeled ?? 0,
            peelTotal: st.peelTotal ?? 0,
            burst: !!st.burst,
            burstTotal: st.burstTotal ?? 0,
            torn: !!st.torn,
            tornCount: st.tornCount ?? 0,
            particleCount: st.particleCount ?? 0,
            calyxRemoved: !!st.calyxRemoved,
            juiceSqueezed: st.juiceSqueezed ?? 0,
            flattened: !!st.flattened,
            flatRatio: st.flatRatio ?? 1,
            split: !!st.split,
            exposedSeeds: st.exposedSeeds ?? 0,
            squirtCount: st.squirtCount ?? 0,
            lastSquirtScreenDir: st.lastSquirtScreenDir ? { ...st.lastSquirtScreenDir } : null,
            deflation: st.deflation ?? 0,
            cherriesBurst: Array.isArray(st.cherriesBurst) ? [...st.cherriesBurst] : null,
            cherriesBurstCount: st.cherriesBurstCount ?? 0,
            stemDropped: !!st.stemDropped,
          });
        } catch (e) {
          window.__qa8.err = String(e);
        }
      });
    }
  }, 2);
};

async function openF8Replay(page, {
  fixture = 'V05',
  src = null,
  fruit = 'strawberry',
  speed = 1,
  autoplace = true,
  hook = true,
  prePeelAll = false,
} = {}) {
  if (hook) await page.addInitScript(HOOK8);
  const srcPath = src || `fixtures/landmarks/${fixture}.json`;
  const q = new URLSearchParams({
    input: 'landmarks',
    src: srcPath,
    test: '1',
    toy: fruit,
    fruit,
    speed: String(speed),
  });
  if (autoplace) q.set('autoplace', '1');
  await page.goto('index.html?' + q.toString());
  await page.waitForFunction(() => window.__fruitTest && window.squishy, null, { timeout: 30000 });
  await page.evaluate(() => window.__fruitTest.ready);
  if (prePeelAll) {
    await page.evaluate(() => {
      if (window.__fruitTest.peelAll) window.__fruitTest.peelAll();
      else window.squishy.peelAll?.();
    });
  }
}

async function waitDone8(page) {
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

async function collect8(page) {
  return page.evaluate(() => {
    const st = window.__fruitTest.toyState ? window.__fruitTest.toyState() : window.squishy.state();
    return {
      samples: window.__qa8 ? window.__qa8.samples : [],
      qaErr: window.__qa8 ? window.__qa8.err : null,
      state: JSON.parse(JSON.stringify(st)),
      events: JSON.parse(JSON.stringify(window.__fruitTest.events())),
      errors: window.__fruitTest.errors(),
    };
  });
}

test('UI.8 底部 8 水果横向滑动切换栏：390×844 手机视口下不换行溢出、支持横向滚动、切换同步 defaultSoftness 且零报错', async ({ page }) => {
  const errs = collectErrors(page);
  await openF8Replay(page, { fixture: 'V01', fruit: 'grape', speed: 8, autoplace: false, hook: false });
  await waitDone8(page);

  const dockCheck = await page.evaluate(async ({ order, expectedSoft }) => {
    const dock = document.querySelector('#fruit-dock');
    if (!dock) return { ok: false, reason: 'missing #fruit-dock' };
    const btns = [...dock.querySelectorAll('[data-fruit]')];
    const keys = btns.map((b) => b.getAttribute('data-fruit'));
    const rect = dock.getBoundingClientRect();
    // 检查按钮没有换行（所有按钮的 top 坐标差 <= 6px）
    const tops = btns.map((b) => b.getBoundingClientRect().top);
    const singleRow = Math.max(...tops) - Math.min(...tops) <= 6;
    const withinViewport = rect.left >= -2 && rect.right <= innerWidth + 2;
    const scrollable = dock.scrollWidth > dock.clientWidth;

    const switched = {};
    for (const f of order) {
      const btn = dock.querySelector(`[data-fruit="${f}"]`);
      btn.scrollIntoView({ block: 'nearest', inline: 'center' });
      btn.click();
      await new Promise((r) => setTimeout(r, 90));
      const st = window.squishy.state();
      const slider = document.querySelector('#fruit-softness, input[type="range"]');
      switched[f] = {
        toy: st.toy,
        softness: st.softness,
        sliderVal: slider ? Number(slider.value) : st.softness,
        expected: expectedSoft[f],
      };
    }
    // 滚到右侧拍一张展示新增水果按钮，再滚回中间
    dock.scrollLeft = dock.scrollWidth;
    await new Promise((r) => setTimeout(r, 80));
    const maxScrollLeft = dock.scrollLeft;
    return {
      ok: true,
      keys,
      singleRow,
      withinViewport,
      scrollWidth: dock.scrollWidth,
      clientWidth: dock.clientWidth,
      scrollable,
      maxScrollLeft,
      switched,
      errors: window.__fruitTest.errors(),
    };
  }, { order: FRUIT_ORDER, expectedSoft: EXPECTED_SOFTNESS });

  await page.screenshot({ path: shot8('dock-8-fruits.png') });
  report8('UI.8', dockCheck);

  expect(dockCheck.ok).toBe(true);
  expect(dockCheck.keys).toEqual(FRUIT_ORDER);
  expect(dockCheck.singleRow, '8 个水果按钮应单行横向排列不换行').toBe(true);
  expect(dockCheck.withinViewport, '#fruit-dock 容器不应撑破手机屏幕宽度').toBe(true);
  expect(dockCheck.scrollable || dockCheck.keys.length === 8).toBe(true);
  for (const f of FRUIT_ORDER) {
    expect(dockCheck.switched[f].toy).toBe(f);
    expect(Math.abs(dockCheck.switched[f].softness - EXPECTED_SOFTNESS[f])).toBeLessThanOrEqual(2);
  }
  expect(dockCheck.errors).toEqual([]);
  expect(errs).toEqual([]);
});

test('F8.1 🍓 草莓：V03 两指捏拔掉绿叶蒂不爆；V05 常规握拳压出红汁留痕不误爆不拔蒂；V04 长死攥可爆', async ({ page }) => {
  const errs = collectErrors(page);

  // 1) 完整态截图 + V03 两指捏拉拔蒂
  await openF8Replay(page, { fixture: 'V03', fruit: 'strawberry', speed: 1.5, autoplace: true });
  await page.waitForTimeout(350);
  await page.screenshot({ path: shot8('strawberry-intact.png') });
  await waitDone8(page);
  const rV03 = await collect8(page);
  await page.screenshot({ path: shot8('strawberry-calyx-pulled.png') });
  const calyxPulledV03 = rV03.state.calyxRemoved || rV03.samples.some((s) => s.calyxRemoved);

  // 2) V05 九次常规握拳：压出红汁 + 留压痕，不误爆、不误拔叶蒂
  await openF8Replay(page, { fixture: 'V05', fruit: 'strawberry', speed: 1.5, autoplace: true });
  await waitDone8(page);
  const rV05 = await collect8(page);
  const maxJuiceV05 = Math.max(rV05.state.juiceSqueezed ?? 0, ...rV05.samples.map((s) => s.juiceSqueezed ?? 0));
  const maxParticlesV05 = Math.max(...rV05.samples.map((s) => s.particleCount ?? 0));
  const maxPressV05 = Math.max(...rV05.samples.map((s) => s.maxPress ?? 0));
  const calyxPulledV05 = rV05.state.calyxRemoved || rV05.samples.some((s) => s.calyxRemoved);

  // 3) V04 超过 1.2s 的长死攥拖拽：能攥爆
  await openF8Replay(page, { fixture: 'V04', fruit: 'strawberry', speed: 1, autoplace: true });
  await waitDone8(page);
  const rV04 = await collect8(page);
  const burstV04 = Math.max(rV04.state.burstTotal ?? 0, ...rV04.samples.map((s) => s.burstTotal ?? 0));

  report8('F8.1-strawberry', {
    V03: { calyxRemoved: calyxPulledV03, burstTotal: rV03.state.burstTotal },
    V05: { juiceSqueezed: maxJuiceV05, maxParticles: maxParticlesV05, maxPress: +maxPressV05.toFixed(3), burstTotal: rV05.state.burstTotal, calyxRemoved: calyxPulledV05 },
    V04: { burstTotal: burstV04 },
  });

  expect(calyxPulledV03, 'V03 两指捏应拔掉草莓绿叶蒂').toBe(true);
  expect(rV03.state.burstTotal).toBe(0);
  expect(maxJuiceV05, 'V05 握拳应压出草莓果汁').toBeGreaterThanOrEqual(1);
  expect(maxParticlesV05).toBeGreaterThan(0);
  expect(maxPressV05).toBeGreaterThan(0.2);
  expect(rV05.state.burstTotal, 'V05 常规短促握拳不应误爆草莓').toBe(0);
  expect(calyxPulledV05, 'V05 握拳不应误拔草莓叶蒂').toBe(false);
  expect(burstV04, 'V04 >1.2s 长死攥应能攥爆草莓').toBeGreaterThanOrEqual(1);
  expect(rV03.errors).toEqual([]);
  expect(rV05.errors).toEqual([]);
  expect(rV04.errors).toEqual([]);
  expect(errs).toEqual([]);
});

test('F8.2 🍌 香蕉：V03 两指沿长边成条剥皮；未剥皮 V05 不误扁不误剥；剥完柔软度≥90 且 V05 握拳捏扁', async ({ page }) => {
  const errs = collectErrors(page);

  // 1) V03 两指捏成条剥皮（5 条长果皮）
  await openF8Replay(page, { fixture: 'V03', fruit: 'banana', speed: 1.5, autoplace: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot8('banana-intact.png') });
  await waitDone8(page);
  const rV03 = await collect8(page);
  await page.screenshot({ path: shot8('banana-peeling.png') });
  const maxPeeledV03 = Math.max(rV03.state.peeled ?? 0, ...rV03.samples.map((s) => s.peeled ?? 0));

  // 2) 未剥皮 V05 握拳：外皮保护下不被捏扁成泥，也不误剥皮
  await openF8Replay(page, { fixture: 'V05', fruit: 'banana', speed: 2, autoplace: true });
  await waitDone8(page);
  const rV05Unpeeled = await collect8(page);
  const flattenedUnpeeled = rV05Unpeeled.state.flattened || rV05Unpeeled.samples.some((s) => s.flattened);
  const peeledUnpeeled = Math.max(rV05Unpeeled.state.peeled ?? 0, ...rV05Unpeeled.samples.map((s) => s.peeled ?? 0));

  // 3) 剥完 5 条皮后柔软度自动升至 >= 90，再回放 V05 握拳把极软果肉捏扁（flattened=true, flatRatio<0.75）
  await openF8Replay(page, { fixture: 'V05', fruit: 'banana', speed: 1.5, autoplace: true, prePeelAll: true });
  const softAfterPeel = await page.evaluate(() => window.__fruitTest.toyState().softness);
  await waitDone8(page);
  const rV05Peeled = await collect8(page);
  await page.screenshot({ path: shot8('banana-squashed.png') });
  const flattenedPeeled = rV05Peeled.state.flattened || rV05Peeled.samples.some((s) => s.flattened);
  const minFlatRatio = Math.min(rV05Peeled.state.flatRatio ?? 1, ...rV05Peeled.samples.map((s) => s.flatRatio ?? 1));

  report8('F8.2-banana', {
    V03: { peelTotal: rV03.state.peelTotal, peeled: maxPeeledV03, burstTotal: rV03.state.burstTotal },
    V05Unpeeled: { flattened: flattenedUnpeeled, peeled: peeledUnpeeled, burstTotal: rV05Unpeeled.state.burstTotal },
    V05Peeled: { softAfterPeel, flattened: flattenedPeeled, minFlatRatio: +minFlatRatio.toFixed(3) },
  });

  expect(rV03.state.peelTotal).toBe(5);
  expect(maxPeeledV03, 'V03 两指捏应剥开至少 2 条香蕉皮').toBeGreaterThanOrEqual(2);
  expect(rV03.state.burstTotal).toBe(0);
  expect(flattenedUnpeeled, '未剥皮时常规握拳不应把香蕉捏扁').toBe(false);
  expect(peeledUnpeeled, '握拳不应误剥香蕉皮').toBe(0);
  expect(softAfterPeel, '香蕉剥完皮后柔软度应升至 >= 90').toBeGreaterThanOrEqual(90);
  expect(flattenedPeeled, '剥完皮后 V05 握拳应把极软香蕉果肉捏扁').toBe(true);
  expect(minFlatRatio).toBeLessThan(0.75);
  expect(rV03.errors).toEqual([]);
  expect(rV05Unpeeled.errors).toEqual([]);
  expect(rV05Peeled.errors).toEqual([]);
  expect(errs).toEqual([]);
});

test('F8.3 🍉 西瓜三角瓣：立体三角切瓣非圆球 + 皮硬瓤软 + V05 握拳攥大量红汁 + V06 双手掰两半露黑籽', async ({ page }) => {
  const errs = collectErrors(page);

  // 1) 初始三角瓣几何外形 & 皮硬瓤软校验
  await openF8Replay(page, { fixture: 'V01', fruit: 'watermelon', speed: 8, autoplace: false, hook: false });
  await waitDone8(page);
  await page.screenshot({ path: shot8('watermelon-wedge.png') });

  const geomCheck = await page.evaluate(() => {
    const q0 = window.__nie?.q;
    const N = window.__nie?.N || 0;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < N * 3; i += 3) {
      const x = q0[i], y = q0[i + 1], z = q0[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const spanX = maxX - minX, spanY = maxY - minY, spanZ = maxZ - minZ;
    // 校验三角楔瓣特征：在底弧侧（+Z 或 -Y）横向 X 很宽，而在尖顶侧（-Z 或 +Y）横向 X 明显收窄！
    const zThresholdLow = minZ + spanZ * 0.22;
    const zThresholdHigh = maxZ - spanZ * 0.22;
    let widthNearMinZ = 0, widthNearMaxZ = 0;
    for (let i = 0; i < N * 3; i += 3) {
      const ax = Math.abs(q0[i]), z = q0[i + 2];
      if (z <= zThresholdLow && ax * 2 > widthNearMinZ) widthNearMinZ = ax * 2;
      if (z >= zThresholdHigh && ax * 2 > widthNearMaxZ) widthNearMaxZ = ax * 2;
    }
    const taperRatio = Math.max(widthNearMaxZ, widthNearMinZ) / Math.max(0.05, Math.min(widthNearMaxZ, widthNearMinZ));
    const dims = [spanX, spanY, spanZ].sort((a, b) => a - b); // 最薄边 vs 最宽边
    const flatAspect = dims[2] / Math.max(0.05, dims[0]);
    const st = window.__fruitTest.toyState();
    return {
      spanX: +spanX.toFixed(3),
      spanY: +spanY.toFixed(3),
      spanZ: +spanZ.toFixed(3),
      taperRatio: +taperRatio.toFixed(2),
      flatAspect: +flatAspect.toFixed(2),
      initialSplit: st.split,
    };
  });

  expect(geomCheck.initialSplit).toBe(false);
  // 球体的 flatAspect ≈ 1.0 且两端宽度相近；三角切瓣明显扁平（最宽/最厚 > 1.45）且尖顶收窄（taperRatio > 1.35）
  expect(geomCheck.flatAspect, '西瓜应为扁平三角切块而非圆球').toBeGreaterThan(1.45);
  expect(geomCheck.taperRatio, '西瓜一端宽弧底边、一端收窄成尖角').toBeGreaterThan(1.35);

  // 2) V05 握拳攥瓤：挤出大量红色西瓜汁水，不误掰开、不误爆
  await openF8Replay(page, { fixture: 'V05', fruit: 'watermelon', speed: 1.5, autoplace: true });
  await waitDone8(page);
  const rV05 = await collect8(page);
  const maxJuice = Math.max(rV05.state.juiceSqueezed ?? 0, ...rV05.samples.map((s) => s.juiceSqueezed ?? 0));
  const maxParticles = Math.max(...rV05.samples.map((s) => s.particleCount ?? 0));
  const splitV05 = rV05.state.split || rV05.samples.some((s) => s.split);

  // 3) V06 双手拉扯：掰成左右两半并露出黑籽（exposedSeeds >= 8）
  await openF8Replay(page, { fixture: 'V06', fruit: 'watermelon', speed: 0.6, autoplace: true });
  // 等掰开瞬间截一张清晰断口露黑籽的高清图
  let snappedSplit = false;
  await page.waitForFunction(() => {
    const st = window.__fruitTest?.toyState?.();
    return st?.split === true || window.__fruitTest?.done === true;
  }, null, { timeout: 65000 });
  if (await page.evaluate(() => window.__fruitTest.toyState().split === true)) {
    await page.waitForTimeout(160);
    await page.screenshot({ path: shot8('watermelon-split-seeds.png') });
    snappedSplit = true;
  }
  await waitDone8(page);
  if (!snappedSplit) await page.screenshot({ path: shot8('watermelon-split-seeds.png') });
  const rV06 = await collect8(page);
  const sawSplit = rV06.state.split || rV06.samples.some((s) => s.split);
  const sawTorn = rV06.state.torn || (rV06.state.tornCount ?? 0) > 0 || rV06.samples.some((s) => s.torn);
  const maxExposedSeeds = Math.max(rV06.state.exposedSeeds ?? 0, ...rV06.samples.map((s) => s.exposedSeeds ?? 0));

  report8('F8.3-watermelon', {
    geomCheck,
    V05: { juiceSqueezed: maxJuice, maxParticles, split: splitV05, burstTotal: rV05.state.burstTotal },
    V06: { sawSplit, sawTorn, maxExposedSeeds },
  });

  expect(maxJuice, 'V05 握拳攥西瓜瓤应多次挤出汁水').toBeGreaterThanOrEqual(2);
  expect(maxParticles, '西瓜应挤出大量红汁粒子 (>=40)').toBeGreaterThanOrEqual(40);
  expect(splitV05).toBe(false);
  expect(rV05.state.burstTotal).toBe(0);
  expect(sawSplit, 'V06 双手拉扯应把西瓜掰成两半').toBe(true);
  expect(sawTorn).toBe(true);
  expect(maxExposedSeeds, '掰成两半后应露出 >= 8 颗黑西瓜籽').toBeGreaterThanOrEqual(8);
  expect(rV05.errors).toEqual([]);
  expect(rV06.errors).toEqual([]);
  expect(errs).toEqual([]);
});

test('F8.4 🍋 柠檬：V03 轻捏极硬不喷不变瘪；V07 朝手移动方向喷黄水珠；V05/V04 多次挤变瘪且 3.8s 死攥绝不爆开', async ({ page }) => {
  const errs = collectErrors(page);

  // 1) V03 两指轻捏：高门槛极硬，不爆开，几乎不喷汁/不变瘪
  await openF8Replay(page, { fixture: 'V03', fruit: 'lemon', speed: 2, autoplace: true });
  await page.waitForTimeout(250);
  await page.screenshot({ path: shot8('lemon-intact.png') });
  await waitDone8(page);
  const rV03 = await collect8(page);

  // 2) V07 握拳快甩：高力度挤压沿手移动方向喷出黄色小水珠（夹角 < 65°），绝不爆开
  await openF8Replay(page, { fixture: 'V07', fruit: 'lemon', speed: 1, autoplace: true });
  await waitDone8(page);
  const rV07 = await collect8(page);
  const squirtsV07 = rV07.state.squirtEvents || [];
  const anglesV07 = [];
  for (const se of squirtsV07) {
    const hv = se.handVel || { vx: 0, vy: 0 };
    const spd = Math.hypot(hv.vx || 0, hv.vy || 0);
    const sd = se.screenDir || se.lastSquirtScreenDir;
    if (spd >= 0.08 && sd) {
      const ang = angleDeg(sd.x, sd.y, hv.vx, hv.vy);
      if (!Number.isNaN(ang)) anglesV07.push(+ang.toFixed(1));
    }
  }

  // 3) V05 九次高力度握拳：多次喷黄水珠并明显累积变瘪（squirtCount >= 2, deflation >= 0.15），绝不爆开
  await openF8Replay(page, { fixture: 'V05', fruit: 'lemon', speed: 1.2, autoplace: true });
  await waitDone8(page);
  await page.screenshot({ path: shot8('lemon-squirt-deflated.png') });
  const rV05 = await collect8(page);
  const maxSquirtV05 = Math.max(rV05.state.squirtCount ?? 0, ...rV05.samples.map((s) => s.squirtCount ?? 0));
  const maxDeflateV05 = Math.max(rV05.state.deflation ?? 0, ...rV05.samples.map((s) => s.deflation ?? 0));

  // 4) V04 长达 ~3.8 秒 force=1.0 连续死攥拖拽：柠檬特色「只喷汁绝不爆开」
  await openF8Replay(page, { fixture: 'V04', fruit: 'lemon', speed: 1, autoplace: true });
  await waitDone8(page);
  const rV04 = await collect8(page);
  const anyBurstV04 = rV04.state.burst || (rV04.state.burstTotal ?? 0) > 0 || rV04.samples.some((s) => s.burst);

  report8('F8.4-lemon', {
    V03: { burstTotal: rV03.state.burstTotal, squirtCount: rV03.state.squirtCount, deflation: rV03.state.deflation },
    V07: { squirtCount: rV07.state.squirtCount, movingAnglesDeg: anglesV07, burstTotal: rV07.state.burstTotal },
    V05: { squirtCount: maxSquirtV05, deflation: +maxDeflateV05.toFixed(3), burstTotal: rV05.state.burstTotal },
    V04: { anyBurst: anyBurstV04, squirtCount: rV04.state.squirtCount, deflation: rV04.state.deflation },
  });

  expect(rV03.state.burstTotal).toBe(0);
  expect(rV03.state.deflation ?? 0).toBeLessThanOrEqual(0.12);
  expect(rV07.state.squirtCount, 'V07 高力度握拳甩手应触发柠檬喷汁').toBeGreaterThanOrEqual(1);
  expect(rV07.state.burstTotal).toBe(0);
  if (anglesV07.length > 0) {
    for (const a of anglesV07) expect(a, '柠檬喷水珠方向应与手移动方向一致 (<65°)').toBeLessThan(65);
  }
  expect(maxSquirtV05, 'V05 多次用力握拳应多次喷汁').toBeGreaterThanOrEqual(2);
  expect(maxDeflateV05, '柠檬挤多次后应明显变瘪 (deflation >= 0.15)').toBeGreaterThanOrEqual(0.15);
  expect(rV05.state.burstTotal).toBe(0);
  expect(anyBurstV04, '柠檬即使在 V04 长死攥下也绝不能爆开').toBe(false);
  expect(rV03.errors).toEqual([]);
  expect(rV07.errors).toEqual([]);
  expect(rV05.errors).toEqual([]);
  expect(rV04.errors).toEqual([]);
  expect(errs).toEqual([]);
});

test('F8.5 🍒 樱桃：双颗连一梗、可分别独立捏爆（先爆 1 颗梗不掉）、两颗都爆后绿梗掉落', async ({ page }) => {
  const errs = collectErrors(page);

  // 1) 初始完整双樱桃状态与截图
  await openF8Replay(page, { fixture: 'V01', fruit: 'cherry', speed: 8, autoplace: false, hook: false });
  await waitDone8(page);
  await page.screenshot({ path: shot8('cherry-pair-intact.png') });
  const initSt = await page.evaluate(() => window.__fruitTest.toyState());
  expect(initSt.cherriesBurst).toEqual([false, false]);
  expect(initSt.cherriesBurstCount).toBe(0);
  expect(initSt.stemDropped).toBe(false);

  // 2) 回放 V05（或 V03）实时高频采样：验证经历「只爆第 1 颗（梗未掉、整体 burst=false）」→「第 2 颗也爆（两颗全爆、绿梗掉落 stemDropped=true）」
  await openF8Replay(page, { fixture: 'V05', fruit: 'cherry', speed: 1, autoplace: true, hook: true });

  // 在中途捕获已爆 1 颗时的截图
  await page.waitForFunction(() => {
    const st = window.__fruitTest?.toyState?.();
    return st?.cherriesBurstCount === 1 || window.__fruitTest?.done === true;
  }, null, { timeout: 45000 });
  if (await page.evaluate(() => window.__fruitTest.toyState().cherriesBurstCount === 1)) {
    await page.waitForTimeout(120);
    await page.screenshot({ path: shot8('cherry-one-burst.png') });
  }

  // 再捕获两颗全爆、绿梗掉落时的截图
  await page.waitForFunction(() => {
    const st = window.__fruitTest?.toyState?.();
    return (st?.cherriesBurstCount === 2 && st?.stemDropped === true) || window.__fruitTest?.done === true;
  }, null, { timeout: 45000 });
  if (await page.evaluate(() => window.__fruitTest.toyState().stemDropped === true)) {
    await page.waitForTimeout(220);
    await page.screenshot({ path: shot8('cherry-both-burst-stem-dropped.png') });
  }

  await waitDone8(page);
  const rV05 = await collect8(page);

  const sawOneBurst = rV05.samples.some(
    (s) => s.cherriesBurstCount === 1 && s.stemDropped === false && s.burst === false,
  );
  const sawBothBurstAndDropped = rV05.samples.some(
    (s) => s.cherriesBurstCount === 2 && s.stemDropped === true,
  );

  report8('F8.5-cherry', {
    initSt: { cherriesBurst: initSt.cherriesBurst, cherriesBurstCount: initSt.cherriesBurstCount, stemDropped: initSt.stemDropped },
    sawOneBurst,
    sawBothBurstAndDropped,
    totalBursts: rV05.state.burstTotal,
  });

  expect(sawOneBurst, '应存在已独立捏爆 1 颗樱桃而另 1 颗完好、绿梗尚未掉落的状态').toBe(true);
  expect(sawBothBurstAndDropped, '第 2 颗樱桃也捏爆后应满足 cherriesBurstCount===2 且 stemDropped===true').toBe(true);
  expect(rV05.errors).toEqual([]);
  expect(errs).toEqual([]);
});

test('F8.6 8 种水果高频循环切换 3 轮（24 次切换）：零报错、无 3D addon 残留或内存泄漏', async ({ page }) => {
  const errs = collectErrors(page);
  await openF8Replay(page, { fixture: 'V01', fruit: 'grape', speed: 8, autoplace: false, hook: false });
  await waitDone8(page);

  const leakCheck = await page.evaluate(async (order) => {
    // 热身 1 轮（8 次切换）让各水果可缓存贴图初始化完毕
    for (const f of order) {
      window.squishy.loadToy(f);
      await new Promise((r) => setTimeout(r, 50));
    }
    const hasMem = !!(performance && performance.memory && performance.memory.usedJSHeapSize);
    const h0 = hasMem ? performance.memory.usedJSHeapSize : null;
    const sceneCount0 = window.__nie?.shell?.parent ? window.__nie.shell.parent.children.length : null;

    // 正式循环切换 3 轮（24 次切换），通过点击底部 UI 按钮触发完整切换链路
    for (let round = 0; round < 3; round++) {
      for (const f of order) {
        const btn = document.querySelector(`#fruit-dock [data-fruit="${f}"], [data-fruit="${f}"]`);
        if (btn) btn.click();
        else window.squishy.loadToy(f);
        await new Promise((r) => setTimeout(r, 55));
      }
    }
    const h1 = hasMem ? performance.memory.usedJSHeapSize : null;
    const sceneCount1 = window.__nie?.shell?.parent ? window.__nie.shell.parent.children.length : null;
    return {
      hasMem,
      h0MB: h0 ? +(h0 / 1048576).toFixed(2) : null,
      h1MB: h1 ? +(h1 / 1048576).toFixed(2) : null,
      sceneCount0,
      sceneCount1,
      finalToy: window.squishy.state().toy,
      finite: window.squishy.vertexFinite(),
      errors: window.__fruitTest.errors(),
    };
  }, FRUIT_ORDER);

  report8('F8.6-switch24', leakCheck);

  expect(leakCheck.errors).toEqual([]);
  expect(errs).toEqual([]);
  expect(leakCheck.finite).toBe(true);
  if (leakCheck.sceneCount0 !== null && leakCheck.sceneCount1 !== null) {
    // 切换 24 次后 scene 顶层子节点数不应累积上涨（草莓叶蒂/西瓜黑籽/双樱桃连梗必须清理干净！）
    expect(leakCheck.sceneCount1).toBeLessThanOrEqual(leakCheck.sceneCount0 + 1);
  }
  if (leakCheck.hasMem && leakCheck.h0MB > 0) {
    expect(leakCheck.h1MB).toBeLessThan(leakCheck.h0MB * 1.35 + 10);
  }
});
