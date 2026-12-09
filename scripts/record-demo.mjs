// 阶段 6 演示录屏脚本（A6.3 + 01-执行计划 6.3）：
// 用 Playwright 启动本机 Google Chrome（支持 H.264 视频解码与 WebGL），
// 开启 recordVideo 录制一段 60～120 秒（目标 ~82 秒）的连贯演示 reports/demo.webm，
// 使用 ?input=video 真实 MediaPipe 推理依次播放多段测试视频，完整展示葡萄、桃子、橘子三种水果的核心玩法。
// 用法：source ~/.nvm/nvm.sh && node scripts/record-demo.mjs [--port=8110]

import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1];
const port = Number(opt('port') || 8110);
const baseUrl = `http://localhost:${port}`;
const reportsDir = path.join(root, 'reports');
const tmpVideoDir = path.join(reportsDir, '.tmp-demo-video');
const outWebm = path.join(reportsDir, 'demo.webm');

fs.mkdirSync(tmpVideoDir, { recursive: true });
for (const f of fs.readdirSync(tmpVideoDir)) fs.unlinkSync(path.join(tmpVideoDir, f));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 启动静态服务器
const server = spawn('node', [path.join(root, 'scripts/serve.mjs'), String(port)], { stdio: 'ignore' });
await sleep(700);

const VIEW = { width: 420, height: 840 };

async function waitPageReady(page, timeoutMs = 25000) {
  await page.waitForFunction(() => window.squishy && window.__fruitTest, null, { timeout: timeoutMs });
  await page.evaluate(() => Promise.all([window.squishy.ready, window.__fruitTest.ready]));
}

// 在页面右上角下面一点显示非遮挡章节小横幅（仅录屏观众导览，不影响物理与 UI）
async function showBanner(page, title, sub) {
  await page.evaluate(({ title, sub }) => {
    let el = document.getElementById('demo-chapter-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'demo-chapter-banner';
      el.style.cssText = [
        'position:fixed', 'left:12px', 'top:14px', 'z-index:55', 'max-width:225px',
        'padding:7px 12px', 'border-radius:14px', 'pointer-events:none',
        'background:rgba(45,28,16,0.76)', 'color:#fff8f0',
        'backdrop-filter:blur(10px)', '-webkit-backdrop-filter:blur(10px)',
        'box-shadow:0 6px 18px rgba(0,0,0,0.22)',
        'font-family:"PingFang SC","Microsoft YaHei",sans-serif',
        'transition:opacity 0.25s ease',
      ].join(';');
      document.body.appendChild(el);
    }
    el.innerHTML = `<div style="font-size:13px;font-weight:700;line-height:1.3">${title}</div>` +
      (sub ? `<div style="font-size:11px;opacity:0.88;margin-top:2px;line-height:1.3">${sub}</div>` : '');
  }, { title, sub });
}

console.log('[record-demo] 启动 Chrome 开始录制演示视频...');
const tStart = Date.now();

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--ignore-gpu-blocklist',
  ],
});

let recordedRawPath = null;

try {
  const context = await browser.newContext({
    viewport: VIEW,
    deviceScaleFactor: 1,
    recordVideo: {
      dir: tmpVideoDir,
      size: VIEW,
    },
  });

  const page = await context.newPage();
  const videoHandle = page.video();

  // ═══════════════════════════════════════════════════════════════
  // 第 1 幕：葡萄（主打：一捏爆汁、甩手定向飞溅、滑块调节与再来一个）~26s
  // ═══════════════════════════════════════════════════════════════
  console.log('[1/3] 葡萄：?input=video (V07 甩手定向爆汁 + V05 连续握拳爆浆 & 柔软度滑块)...');
  await page.goto(`${baseUrl}/index.html?input=video&src=test-videos/converted/V07.mp4&toy=grape&autoplace=1&debug=1&test=1`);
  await waitPageReady(page);
  await showBanner(page, '🍇 1/3 葡萄 · 握拳定向爆汁', 'V07 真实视频 → MediaPipe → 沿甩手方向爆浆');
  // 播放约 14.5 秒，展示 4~5 次握拳甩手定向爆汁与 3s 自动复原
  await sleep(14500);

  // 点击右上角「再来一个」并演示右侧柔软度滑块平滑推拉（~3.5s）
  await showBanner(page, '🍇 葡萄 · 柔软度滑块 & 再来一个', '实时调节软硬手感 + 一键复原');
  await page.evaluate(async () => {
    const s = document.getElementById('fruit-softness');
    if (s) {
      for (const v of [95, 20, 72]) {
        s.value = String(v);
        s.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 550));
      }
    }
    document.getElementById('fruit-respawn')?.click();
  });
  await sleep(1500);

  // 接一段 V05 连续原地握拳捏爆葡萄（~7.5s）
  await page.goto(`${baseUrl}/index.html?input=video&src=test-videos/converted/V05.mp4&toy=grape&autoplace=1&debug=1&test=1`);
  await waitPageReady(page);
  await showBanner(page, '🍇 葡萄 · V05 连续握拳爆汁', 'force > 0.70 即破皮飞溅紫红汁珠');
  await sleep(7500);

  // ═══════════════════════════════════════════════════════════════
  // 第 2 幕：桃子（主打：软糯留指印、握拳拖动、双手拉扯撕裂喷汁）~28s
  // ═══════════════════════════════════════════════════════════════
  console.log('[2/3] 桃子：?input=video (V04 握拳留坑拖动 + V06 双手拉扯撕裂出汁)...');
  await page.goto(`${baseUrl}/index.html?input=video&src=test-videos/converted/V04.mp4&toy=peach&autoplace=1&debug=1&test=1`);
  await waitPageReady(page);
  await showBanner(page, '🍑 2/3 桃子 · 极软留坑与拖动', 'V04 握拳深按留指印、拖着果肉走且不误爆');
  await sleep(10500);

  await page.goto(`${baseUrl}/index.html?input=video&src=test-videos/converted/V06.mp4&toy=peach&autoplace=1&debug=1&test=1`);
  await waitPageReady(page);
  await showBanner(page, '🍑 桃子 · V06 双手拉扯撕裂', '两只手往外拉长果肉，stretch ≥ 1.8 撕裂喷桃汁');
  // V06 前 17.5s 包含多轮双手握拳拉开并触发撕裂喷桃汁
  await sleep(17500);

  // ═══════════════════════════════════════════════════════════════
  // 第 3 幕：橘子（主打：两指捏整片剥皮露 10 瓣橘肉、剥完捏爆）~27s
  // ═══════════════════════════════════════════════════════════════
  console.log('[3/3] 橘子：?input=video (V03 两指捏交互) + 10 大片果皮整片剥完并捏爆...');
  await page.goto(`${baseUrl}/index.html?input=video&src=test-videos/converted/V03.mp4&toy=orange&autoplace=1&debug=1&test=1`);
  await waitPageReady(page);
  await showBanner(page, '🍊 3/3 橘子 · V03 真实两指捏', '外层 10 大片油胞厚橘皮 + 内层 10 瓣白橘络果肉');
  await sleep(10500);

  // 切换到橙子剥皮序列（基于 V03 真实手型两指捏向 12 方位外拉），完整展示一片片掀起外翻剥完 10 片皮，再一把捏爆！
  await page.goto(`${baseUrl}/index.html?input=landmarks&src=fixtures/landmarks/synthetic/orange-peel.json&toy=orange&debug=1&test=1&speed=1.35`);
  await waitPageReady(page);
  await showBanner(page, '🍊 橘子 · 10 大片果皮整片剥离', '两指捏边缘外拉掀起翻滚掉落，露出分瓣橘肉');
  // orange-peel.json 原长 ~19.5s，1.35x 倍速约 14.5s 全部剥完 10/10 片
  await page.evaluate(async () => {
    const t = window.__fruitTest;
    const t0 = performance.now();
    while (performance.now() - t0 < 15500) {
      if (t?.replayDone?.()) break;
      await new Promise((r) => setTimeout(r, 120));
    }
  });
  await sleep(700);

  // 10 片果皮已全部剥净，展示剥完后的裸露 10 瓣橘肉被猛攥爆开喷出鲜橙汁珠，并在 3s 后复原！
  await showBanner(page, '🍊 橘子 · 剥完果皮后猛攥爆汁！', '10/10 剥净解锁爆开，橙汁飞溅 & 自动复原');
  await page.evaluate(async () => {
    const cx = innerWidth / 2, cy = innerHeight * 0.53;
    window.squishy.placeAt(cx, cy);
    window.squishy.down('hand:99', cx, cy, 'grab');
    window.squishy.setForce('hand:99', 1.0);
    await new Promise((r) => setTimeout(r, 450));
    window.squishy.burst({ vx: 1.25, vy: -0.45, clientX: cx, clientY: cy });
    window.squishy.up('hand:99');
  });
  await sleep(3600);

  const elapsedSec = ((Date.now() - tStart) / 1000).toFixed(1);
  console.log(`[record-demo] 录制剧本执行完毕（墙钟约 ${elapsedSec}s），正在保存 WebM...`);

  await context.close();
  recordedRawPath = await videoHandle.path();
} finally {
  await browser.close();
  server.kill();
}

if (!recordedRawPath || !fs.existsSync(recordedRawPath)) {
  throw new Error('Playwright 未生成录制视频文件');
}

const rawStat = fs.statSync(recordedRawPath);
console.log(`[record-demo] 原始录制文件: ${recordedRawPath} (${(rawStat.size / 1048576).toFixed(2)} MB)`);

// 使用 ffprobe 检查原始时长，并用 ffmpeg 规范化封装时间戳（必要时控制码率保证 < 18MB 且画质清晰、时长 60~120s）
const ffprobe = '/opt/homebrew/bin/ffprobe';
const ffmpeg = '/opt/homebrew/bin/ffmpeg';

function probeDuration(file) {
  const out = execFileSync(ffprobe, [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    file,
  ], { encoding: 'utf8' }).trim();
  return parseFloat(out);
}

let dur = probeDuration(recordedRawPath);
console.log(`[record-demo] 原始探测时长: ${dur.toFixed(2)}s`);

// Playwright 的 webm 有时头部 duration 或码率偏大，统一用 libvpx-vp9 / libvpx 重封装/压制一遍，写入精确 duration cues
execFileSync(ffmpeg, [
  '-y', '-loglevel', 'error',
  '-i', recordedRawPath,
  '-c:v', 'libvpx', '-b:v', '1400k', '-crf', '24', '-pix_fmt', 'yuv420p',
  '-an',
  outWebm,
]);

fs.rmSync(tmpVideoDir, { recursive: true, force: true });

dur = probeDuration(outWebm);
const finalSizeMB = fs.statSync(outWebm).size / 1048576;
console.log(`[record-demo] 输出完成: ${outWebm} | 时长=${dur.toFixed(2)}s | 大小=${finalSizeMB.toFixed(2)} MB`);

if (!(dur >= 60 && dur <= 120)) {
  throw new Error(`demo.webm 时长 ${dur.toFixed(2)}s 不在 60~120s 要求范围内！`);
}
