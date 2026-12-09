// A3.5 严格复核：松手后恰好 2s 末尾 maxPress（不是窗口最小值）
import { chromium } from '@playwright/test';
const base = process.argv[2] || 'http://localhost:8106';
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
for (const toy of ['cake', 'crisp']) for (const tool of ['pinch', 'grab']) for (const hold of [0.5, 2]) {
  const p = await b.newPage({ viewport: { width: 390, height: 780 } });
  await p.goto(`${base}/index.html?toy=${toy}&test=1`);
  await p.waitForFunction(() => window.squishy); await p.evaluate(() => window.squishy.ready);
  await p.waitForTimeout(800);
  const r = await p.evaluate(async ({ tool, hold }) => {
    const s = window.squishy, sleep = ms => new Promise(r => setTimeout(r, ms));
    const x = innerWidth / 2, y = innerHeight / 2;
    const ok = s.down('h1', x, y, tool); s.setForce('h1', 1);
    let peak = 0; const t0 = performance.now();
    while (performance.now() - t0 < hold * 1000) { await sleep(50); peak = Math.max(peak, s.state().maxPress); }
    s.up('h1'); const out = { ok, peak: +peak.toFixed(3) }; const t1 = performance.now();
    for (const at of [500, 1000, 1500, 2000, 2500]) { await sleep(Math.max(0, at - (performance.now() - t1))); out['t' + at] = +s.state().maxPress.toFixed(3); }
    return out;
  }, { tool, hold });
  console.log(toy, tool, 'hold', hold, JSON.stringify(r)); await p.close();
}
await b.close();
