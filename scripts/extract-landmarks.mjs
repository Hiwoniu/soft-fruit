// 用 Playwright 逐帧（确定性 seek）跑 test-videos/converted/V0x.mp4，输出 fixtures/landmarks/V0x.json
// 用法：node scripts/extract-landmarks.mjs [V03 V09 ...] [--mirrored=0|1] [--port=8101] [--browser=chromium|chrome]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = k => (args.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
const port = Number(opt('port') || 8101);
const ids = args.filter(a => !a.startsWith('--'));
const info = JSON.parse(fs.readFileSync(path.join(root, 'test-videos/converted/info.json'), 'utf8'));
const list = ids.length ? ids : Object.keys(info).sort();
// mirrored 缺省：A1.4 校准结果，见 DECISIONS.md；--mirrored 覆盖
const MIRRORED = { default: 1 };
const outDir = opt('out') ? path.resolve(opt('out')) : path.join(root, 'fixtures/landmarks');
fs.mkdirSync(outDir, { recursive: true });

const server = spawn('node', [path.join(root, 'scripts/serve.mjs'), String(port)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browserName = opt('browser') || 'chrome';
const browser = await chromium.launch({
  channel: browserName === 'chrome' ? 'chrome' : undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
try {
  for (const id of list) {
    const mirrored = opt('mirrored') ?? String(MIRRORED[id] ?? MIRRORED.default);
    const page = await browser.newPage();
    page.on('pageerror', e => console.error('pageerror', e.message));
    const url = `http://localhost:${port}/pages/hand-debug.html?input=video&src=${encodeURIComponent('/test-videos/converted/' + info[id].file)}&extract=1&delegate=cpu&mirrored=${mirrored}`;
    await page.goto(url);
    if (!(await page.evaluate(() => window.__hand.ready))) throw new Error('页面初始化失败 ' + id);
    const t0 = Date.now();
    const data = await page.evaluate(() => window.__hand.extract());
    const hf = data.frames.filter(f => f.hands.length > 0).length;
    data.video = info[id].file;
    // 保留 3 位小数，缩小体积
    const r = v => Math.round(v * 1e5) / 1e5;
    for (const f of data.frames) {
      f.t = Math.round(f.t * 1000) / 1000;
      for (const h of f.hands) { h.landmarks = h.landmarks.map(p => ({ x: r(p.x), y: r(p.y), z: r(p.z) })); h.world = h.world.map(p => ({ x: r(p.x), y: r(p.y), z: r(p.z) })); h.score = r(h.score); }
    }
    fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify(data));
    console.log(`${id}: frames=${data.frames.length}/${info[id].frames} withHand=${hf} mirrored=${mirrored} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    await page.close();
  }
} finally { await browser.close(); server.kill(); }
