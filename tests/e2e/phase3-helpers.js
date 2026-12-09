// 阶段3 端到端测试的公共工具（qa 负责）。
// 通过 window.squishy.onFrame 在每个渲染帧采样 squishy.state() 与 __fruitTest.events() 的长度，
// 回放结束后在 Node 里做数值判定，不靠截图判断对错。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const fx = (id) => JSON.parse(fs.readFileSync(path.join(root, `fixtures/landmarks/${id}.json`), 'utf8'));
export const report = (k, v) => {
  fs.mkdirSync(path.join(root, 'reports/phase-3'), { recursive: true });
  const line = `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`;
  fs.appendFileSync(path.join(root, 'reports/phase-3/results.log'), line + '\n');
  console.log(line);
};
export const shot = (name) => path.join(root, 'reports/phase-3', name);

// 页面最早期就开始轮询，等 squishy 与 __fruitTest 都出现后挂采样器
const HOOK = () => {
  window.__qa = { samples: [], err: null };
  const iv = setInterval(() => {
    if (window.squishy && window.squishy.onFrame && window.__fruitTest) {
      clearInterval(iv);
      if (window.__qaTearCfg && window.squishy.setTear) {
        window.__qaTear = { calls: [] };
        window.squishy.setTear({ enabled: true, threshold: window.__qaTearCfg.threshold, onTear: (info) => window.__qaTear.calls.push(JSON.parse(JSON.stringify(info || {}))) });
      }
      window.squishy.onFrame(() => {
        try {
          const st = window.squishy.state();
          window.__qa.samples.push({
            t: performance.now(),
            fi: window.__fruitTest.frameIndex(),
            nev: window.__fruitTest.events().length,
            maxPress: st.maxPress,
            stretch: st.stretch,
            tornCount: st.tornCount,
            extent: st.shape ? st.shape.extent : undefined,
            deform: st.deform,
            finite: window.squishy.vertexFinite ? window.squishy.vertexFinite() : undefined,
            centroid: st.centroid,
            touches: JSON.parse(JSON.stringify(st.touches || [])),
          });
        } catch (e) {
          window.__qa.err = String(e);
        }
      });
    }
  }, 2);
};

export function collectErrors(page) {
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e));
  page.on('console', (m) => m.type() === 'error' && errs.push('console.error: ' + m.text()));
  return errs;
}

// 打开回放页。opts: {fixture, toy, speed, autoplace, debug, facing, extra}
export async function openReplay(page, opts = {}) {
  const { fixture = 'V03', toy = 'cake', speed = 1, autoplace = true, debug = false, facing = null, extra = '', hook = true } = opts;
  if (opts.tear) await page.addInitScript((th) => { window.__qaTearCfg = { threshold: th }; }, opts.tear);
  if (hook) await page.addInitScript(HOOK);
  const q = new URLSearchParams({ input: 'landmarks', src: `fixtures/landmarks/${fixture}.json`, test: '1', toy, speed: String(speed) });
  if (autoplace) q.set('autoplace', '1');
  if (debug) q.set('debug', '1');
  if (facing) q.set('facing', facing);
  await page.goto('index.html?' + q.toString() + extra);
  await page.waitForFunction(() => window.__fruitTest, null, { timeout: 30000 });
  await page.evaluate(() => window.__fruitTest.ready);
}

// 等回放结束（__fruitTest.replayDone 为 true 或 Promise；兼容 done）
export async function waitReplayDone(page) {
  await page.evaluate(async () => {
    const t = window.__fruitTest;
    const isDone = async () => {
      let d = typeof t.replayDone === 'function' ? t.replayDone() : t.replayDone;
      if (d && typeof d.then === 'function') d = await d;
      return d === true || t.done === true;
    };
    while (!(await isDone())) await new Promise((r) => setTimeout(r, 100));
  });
}

export async function collect(page) {
  return page.evaluate(() => ({
    samples: window.__qa.samples,
    events: JSON.parse(JSON.stringify(window.__fruitTest.events())),
    errors: window.__fruitTest.errors(),
    qaErr: window.__qa.err,
  }));
}

// 事件 k 对应的第一个采样下标（该采样时 events 长度已 > k）
export function eventSampleIndex(samples, k) {
  return samples.findIndex((s) => s.nev > k);
}

// ---- 数值工具 ----
export const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};
export function pearson(xs, ys) {
  const n = xs.length;
  if (n < 3) return NaN;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sx += (xs[i] - mx) ** 2;
    sy += (ys[i] - my) ** 2;
  }
  return sx && sy ? sxy / Math.sqrt(sx * sy) : NaN;
}
export const angleDeg = (ax, ay, bx, by) => {
  const d = Math.hypot(ax, ay) * Math.hypot(bx, by);
  if (!d) return NaN;
  return (Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / d))) * 180) / Math.PI;
};
export const handOf = (t) => (t.id || '').replace(/^hand:/, '');
