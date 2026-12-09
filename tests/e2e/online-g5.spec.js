import { test, expect } from '@playwright/test';
import { openReplay, waitReplayDone, collect, collectErrors, report } from './phase3-helpers.js';
// G5 线上轻量用例：本地与 Pages 都能跑（相对路径）。
//   本地：BASE_URL=http://localhost:8104 npx playwright test online-g5 --project=chromium
//   线上：BASE_URL=https://hiwoniu.github.io/soft-fruit/ npx playwright test online-g5 --project=chromium
test.use({ viewport: { width: 360, height: 640 } });

test('G5 线上：三种水果均可加载，V03 回放 done，errors 为空，产生 pinch 触点，无 4xx/5xx', async ({ page }) => {
  const errs = collectErrors(page);
  const bad = [];
  page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  await openReplay(page, { fixture: 'V03', toy: 'grape', speed: 4, autoplace: true });
  await waitReplayDone(page);
  const { samples, errors } = await collect(page);
  const grabs = await page.evaluate(() => window.__fruitTest.grabs().map((g) => ({ tool: g.tool, hit: g.hit })));
  const pinchHits = grabs.filter((g) => g.tool === 'pinch' && g.hit).length;
  const touchSamples = samples.filter((s) => s.touches.some((t) => t.tool === 'pinch')).length;

  // 校验三种水果都能切换加载
  const fruitsOk = await page.evaluate(() => {
    const out = {};
    for (const f of ['grape', 'peach', 'orange']) {
      const ok = window.squishy.loadToy(f);
      const st = window.squishy.state();
      out[f] = { ok, toy: st.toy, softness: st.softness, peelTotal: st.peelTotal };
    }
    return out;
  });

  report('G5', { url: page.url().split('?')[0], grabs: grabs.length, pinchHits, touchSamples, fruitsOk, errors, bad });
  expect(errors).toEqual([]);
  expect(errs).toEqual([]);
  expect(bad).toEqual([]);
  expect(pinchHits).toBeGreaterThanOrEqual(5);
  expect(fruitsOk.grape.toy).toBe('grape');
  expect(fruitsOk.peach.toy).toBe('peach');
  expect(fruitsOk.orange.toy).toBe('orange');
  expect(fruitsOk.orange.peelTotal).toBeGreaterThanOrEqual(8);
});
