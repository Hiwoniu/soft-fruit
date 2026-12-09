import { test, expect, chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// 阶段1验收 A1.1–A1.7。运行：BASE_URL=http://localhost:8101 npx playwright test hand- --project=chromium
// （先 `node scripts/serve.mjs 8101`；A1.7 截图用本机 Google Chrome 解码 H.264）
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const fx = id => JSON.parse(fs.readFileSync(path.join(root, `fixtures/landmarks/${id}.json`), 'utf8'));
const info = JSON.parse(fs.readFileSync(path.join(root, 'test-videos/converted/info.json'), 'utf8'));
const hasFx = id => fs.existsSync(path.join(root, `fixtures/landmarks/${id}.json`));
const ids = ['V01','V02','V03','V04','V05','V06','V07','V08','V09'];
const rep = (k, v) => { fs.mkdirSync(path.join(root, 'reports/phase-1'), { recursive: true }); fs.appendFileSync(path.join(root, 'reports/phase-1/results.log'), `${k}: ${v}\n`); console.log(k + ': ' + v); };

test('A1.1 空镜不误认：V01 有手帧 ≤2%', () => {
  const d = fx('V01'); const n = d.frames.filter(f => f.hands.length).length;
  rep('A1.1', `V01 有手帧 ${n}/${d.frames.length} = ${(100 * n / d.frames.length).toFixed(2)}%`);
  expect(n / d.frames.length).toBeLessThanOrEqual(0.02);
});

test('A1.2 单手能认出：V03 ≥95%（手在画面内区间）', () => {
  const d = fx('V03'); const idx = d.frames.map((f, i) => f.hands.length ? i : -1).filter(i => i >= 0);
  const first = idx[0], last = idx[idx.length - 1];
  const span = d.frames.slice(first, last + 1); const ok = span.filter(f => f.hands.length >= 1).length;
  rep('A1.2', `V03 全片 ${idx.length}/${d.frames.length}=${(100 * idx.length / d.frames.length).toFixed(1)}%；手在场区间[${first},${last}] ${ok}/${span.length}=${(100 * ok / span.length).toFixed(1)}%`);
  expect(ok / span.length).toBeGreaterThanOrEqual(0.95);
  // 首尾空镜以外占比也不应太低（防止区间取巧）：全片 ≥ 90%
  expect(idx.length / d.frames.length).toBeGreaterThanOrEqual(0.9);
});

test('A1.3 双手能认出：V06 有手帧中同时 2 只手 ≥85%', () => {
  // V06 里手多次整只或部分出画（0 手的整块区间），分母取“至少检出 1 只手”的帧
  const d = fx('V06'); const any = d.frames.filter(f => f.hands.length >= 1).length;
  const two = d.frames.filter(f => f.hands.length === 2).length;
  rep('A1.3', `V06 有手帧中 2 手占 ${two}/${any}=${(100 * two / any).toFixed(1)}%（全片 ${two}/${d.frames.length}=${(100 * two / d.frames.length).toFixed(1)}%，0手帧=手出画，已看图确认）`);
  expect(two / any).toBeGreaterThanOrEqual(0.85);
});

test('A1.4 左右手修正：V09 左≥90%，V03 右≥90%', () => {
  const frac = (id, side) => { const hs = fx(id).frames.flatMap(f => f.hands); return hs.filter(h => h.handedness === side).length / hs.length; };
  const l = frac('V09', 'Left'), r = frac('V03', 'Right');
  rep('A1.4', `V09 判左手 ${(100 * l).toFixed(1)}%；V03 判右手 ${(100 * r).toFixed(1)}%（mirrored=${fx('V03').mirrored}）`);
  expect(l).toBeGreaterThanOrEqual(0.9); expect(r).toBeGreaterThanOrEqual(0.9);
});

test('A1.5 关键点数据：V01–V09 帧数与视频相差 ≤2%，格式正确', () => {
  const lines = [];
  for (const id of ids) {
    expect(hasFx(id), id + ' 缺 fixture').toBe(true);
    const d = fx(id); const diff = Math.abs(d.frames.length - info[id].frames) / info[id].frames;
    lines.push(`${id}:${d.frames.length}/${info[id].frames}`);
    expect(diff).toBeLessThanOrEqual(0.02);
    expect(d).toMatchObject({ width: info[id].width, height: info[id].height, mirrored: true });
    expect(d.fps).toBe(30);
    for (const f of d.frames) for (const h of f.hands) {
      expect(h.landmarks).toHaveLength(21); expect(h.world).toHaveLength(21);
      expect(['Left', 'Right']).toContain(h.handedness); expect(h.score).toBeGreaterThan(0);
    }
    // 时间戳严格递增
    for (let i = 1; i < d.frames.length; i++) expect(d.frames[i].t).toBeGreaterThan(d.frames[i - 1].t);
  }
  rep('A1.5', lines.join(' '));
});

test('A1.6 关键点回放不加载 MediaPipe（无 wasm/模型/bundle 请求）', async ({ page }) => {
  const reqs = []; page.on('request', r => reqs.push(r.url()));
  await page.goto('pages/hand-debug.html?input=landmarks&src=../fixtures/landmarks/V03.json&speed=4&debug=1');
  expect(await page.waitForFunction(() => window.__hand).then(() => page.evaluate(() => window.__hand.ready))).toBe(true);
  await page.waitForFunction(() => window.__hand.frames > 50, null, { timeout: 20000 });
  const bad = reqs.filter(u => /\.wasm|\.task|vision_bundle|vendor\/mediapipe|tracker\.js/.test(u));
  expect(bad).toEqual([]);
  expect(await page.evaluate(() => window.__hand.errors)).toEqual([]);
  expect(await page.evaluate(() => window.__hand.tracker)).toBeNull();
  rep('A1.6', `回放 ${reqs.length} 个请求，MediaPipe 相关 0 个`);
});

test('回放确定性：同一 JSON 两次回放帧序列一致', async ({ page }) => {
  const run = async () => {
    await page.goto('pages/hand-debug.html?input=landmarks&src=../fixtures/landmarks/V06.json&speed=20');
    await page.waitForFunction(() => window.__hand.ended === true, null, { timeout: 60000 });
    return page.evaluate(() => window.__hand.frames);
  };
  const a = await run(), b = await run();
  expect(a).toBe(fx('V06').frames.length); expect(b).toBe(a);
});

test.describe('A1.7 调试画面截图（真实 MediaPipe）', () => {
  const shots = async (baseURL, id, pick) => {
    const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
    const page = await browser.newPage();
    try {
    await page.goto(`${baseURL.replace(/\/$/, '')}/pages/hand-debug.html?input=video&src=../test-videos/converted/${id}.mp4&manual=1&delegate=cpu&mirrored=1&debug=1`);
    await page.waitForFunction(() => !!window.__hand); const ok = await page.evaluate(() => window.__hand.ready); expect(ok).toBe(true);
    const d = fx(id); const frames = pick(d); 
    // 顺序处理到各目标帧（VIDEO 模式时间戳需递增，所以先预热前一小段）
    for (const [k, i] of frames.entries()) {
      await page.evaluate(async i => { for (let j = Math.max(0, i - 3); j <= i; j++) await window.__hand.processFrame(j); }, i);
      const nh = await page.evaluate(() => window.__hand.last.hands.length);
      await page.locator('#c').screenshot({ path: path.join(root, `reports/phase-1/${id}_${k + 1}.png`) });
      rep('A1.7', `${id}_${k + 1}.png 帧${i} 手数${nh}`);
      expect(nh).toBeGreaterThanOrEqual(1);
    }
    expect(await page.evaluate(() => window.__hand.errors)).toEqual([]);
    } finally { await browser.close(); }
  };
  test('V03 三张', async ({ baseURL }, ti) => {
    test.skip(ti.project.name !== 'chromium' || !/localhost|127\.0\.0\.1/.test(baseURL), '仅本地 chromium 跑：需本机 Chrome 解码 H.264，且 test-videos 是私有的、不部署到线上'); test.setTimeout(240000);
    await shots(baseURL, 'V03', d => { const idx = d.frames.map((f, i) => f.hands.length ? i : -1).filter(i => i >= 0); return [idx[Math.floor(idx.length * .15)], idx[Math.floor(idx.length * .5)], idx[Math.floor(idx.length * .85)]]; });
  });
  test('V06 三张（含双手）', async ({ baseURL }, ti) => {
    test.skip(ti.project.name !== 'chromium' || !/localhost|127\.0\.0\.1/.test(baseURL), '仅本地 chromium 跑：需本机 Chrome 解码 H.264，且 test-videos 是私有的、不部署到线上'); test.setTimeout(240000);
    await shots(baseURL, 'V06', d => { const idx = d.frames.map((f, i) => f.hands.length === 2 ? i : -1).filter(i => i >= 0); return [idx[Math.floor(idx.length * .15)], idx[Math.floor(idx.length * .5)], idx[Math.floor(idx.length * .85)]]; });
  });
});

test('线上/本地：landmarks 页面加载无报错（相对路径，兼容子路径）', async ({ page }) => {
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  const bad = []; page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) bad.push(r.status() + ' ' + r.url()); });
  await page.goto('pages/hand-debug.html?input=landmarks&src=../fixtures/landmarks/V03.json');
  await page.waitForFunction(() => window.__hand);
  expect(await page.evaluate(() => window.__hand.ready)).toBe(true);
  await page.waitForFunction(() => window.__hand.frames > 20, null, { timeout: 20000 });
  expect(errs).toEqual([]); expect(bad).toEqual([]);
  expect(await page.evaluate(() => window.__hand.errors)).toEqual([]);
});
