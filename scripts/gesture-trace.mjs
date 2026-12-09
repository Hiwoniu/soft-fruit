// 调试用：打印某个 fixture 的逐帧 ratio / curl / 状态。 node scripts/gesture-trace.mjs V03 [from] [to]
import fs from 'node:fs';
import { replayFixture } from '../src/hand/gestures.js';
const [v, a = 0, b = 1e9] = process.argv.slice(2);
const fx = JSON.parse(fs.readFileSync(`fixtures/landmarks/${v}.json`, 'utf8'));
const r = replayFixture(fx);
r.perFrame.forEach((pf, i) => {
  if (i < a || i > b) return;
  const h = pf.hands[0];
  const ev = pf.events.filter((e) => !/move|twohand/.test(e.type)).map((e) => e.type + (e.reason ? ':' + e.reason : '')).join(',');
  console.log(i, h ? `${h.state.padEnd(8)} r=${h.ratio.toFixed(2)} c=${h.curl.toFixed(2)} f=${h.force.toFixed(2)}` : '-', ev);
});
