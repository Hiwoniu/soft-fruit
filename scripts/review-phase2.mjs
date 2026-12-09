// 阶段2 独立复核脚本（hand 编写，不复用 gestures-real.test.js 的断言）
import fs from 'node:fs'; import path from 'node:path';
import { createGestureEngine, replayFixture } from '../src/hand/gestures.js';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const load = (p) => JSON.parse(fs.readFileSync(path.join(root, 'fixtures/landmarks', p), 'utf8'));
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const cnt = (ev, t) => ev.filter((e) => e.type === t).length;
const out = {};
const rep = (k, v) => { out[k] = v; console.log(k.padEnd(10), typeof v === 'string' ? v : JSON.stringify(v)); };
// 配对检查：每个 start 有同 handId 的 end，且不交叠
function pairing(ev) {
  const open = {}; let bad = 0;
  for (const e of ev) {
    if (/start$/.test(e.type)) { if (open[e.handId]) bad++; open[e.handId] = e.type; }
    else if (/end$/.test(e.type)) { const k = e.type.replace('end', 'start'); if (open[e.handId] !== k) { bad++; } delete open[e.handId]; }
  }
  return bad + Object.keys(open).length;
}
const minGap = (ev, t) => { const ts = ev.filter((e) => e.type === t).map((e) => e.t); let m = Infinity; for (let i = 1; i < ts.length; i++) m = Math.min(m, ts[i] - ts[i - 1]); return m; };
const R = {}; for (const id of ['V01','V02','V03','V04','V05','V06','V07','V08','V09']) { const fx = load(id + '.json'); R[id] = { fx, ...replayFixture(fx) }; }
rep('fixture.mirrored', R.V03.fx.mirrored + ' → replayFixture 又按 mirrored 翻一次 x（见风险）');

// A2.1 / A2.2
rep('A2.1', { pinchstart: cnt(R.V01.events, 'pinchstart'), grabstart: cnt(R.V01.events, 'grabstart') });
const segs = (fx) => { let n = 0, prev = false, gap = 0; for (const f of fx.frames) { const h = f.hands.length > 0; if (h && !prev) n++; prev = h; } return n; };
rep('A2.2', { pinchstart: cnt(R.V02.events, 'pinchstart'), grabstart: cnt(R.V02.events, 'grabstart'), segmentsRaw: segs(R.V02.fx) });
// 手出现片段：容忍<=5帧间隙合并
const segs2 = (fx, tol = 5) => { let n = 0, last = -999; fx.frames.forEach((f, i) => { if (f.hands.length) { if (i - last > tol) n++; last = i; } }); return n; };
rep('A2.2b', { segmentsTol5: segs2(R.V02.fx) });
// 独立 pinch 计数：原始 thumb-index / 掌宽，迟滞 0.5/0.8，取单手
function rawPinchCount(fx, enter = 0.5, exit = 0.8) {
  let on = false, n = 0; const series = [];
  for (const f of fx.frames) { const h = f.hands[0]; if (!h) { on = false; continue; } const l = h.landmarks; const r = D(l[4], l[8]) / D(l[5], l[17]); series.push(r); if (!on && r < enter) { on = true; n++; } else if (on && r > exit) on = false; }
  return { n, min: Math.min(...series).toFixed(2), p10: [...series].sort((a, b) => a - b)[Math.floor(series.length * .1)].toFixed(2) };
}
for (const id of ['V03', 'V09']) {
  const ev = R[id].events;
  rep('A2.3/4 ' + id, { pinchstart: cnt(ev, 'pinchstart'), pinchend: cnt(ev, 'pinchend'), grabstart: cnt(ev, 'grabstart'), unpaired: pairing(ev), minGapMs: minGap(ev, 'pinchstart'), raw05_08: rawPinchCount(R[id].fx), raw04_07: rawPinchCount(R[id].fx, .4, .7), raw065_085: rawPinchCount(R[id].fx, .65, .85) });
}
// A2.5
rep('A2.5', { V03: minGap(R.V03.events, 'pinchstart'), V05grab: minGap(R.V05.events, 'grabstart') });
// A2.6 V04
{
  const ev = R.V04.events, fx = R.V04.fx, aspect = fx.height / fx.width;
  const pinchDuring = cnt(ev, 'pinchstart');
  // 握住期间抓住点逐帧位移与原始掌心位移夹角
  const palmByT = new Map(fx.frames.map((f) => [f.t, f.hands]));
  let path = 0, angs = [], prev = null;
  for (const pf of R.V04.perFrame) {
    const hs = pf.hands.filter((h) => h.state === 'grabbing');
    if (!hs.length) { prev = null; continue; }
    const h = hs[0]; const rawHands = palmByT.get(pf.t / 1) || palmByT.get(pf.t);
    const raw = rawHands && rawHands.length ? rawHands.reduce((b, c) => (!b || D(c.landmarks[0], { x: 1 - h.x, y: h.y * aspect }) < D(b.landmarks[0], { x: 1 - h.x, y: h.y * aspect }) ? c : b), null) : null;
    // 注意 replay 又翻转了一次 → raw 在 engine 坐标里 x' = 1-x
    const pal = raw ? { x: 1 - raw.landmarks[0].x, y: raw.landmarks[0].y / aspect } : null;
    if (prev && prev.id === h.handId) {
      const dx = h.x - prev.x, dy = h.y - prev.y; path += Math.hypot(dx, dy);
      if (pal && prev.pal) { const px = pal.x - prev.pal.x, py = pal.y - prev.pal.y; const mg = Math.hypot(dx, dy), mp = Math.hypot(px, py); if (mg > 0.002 && mp > 0.002) angs.push(Math.acos(Math.max(-1, Math.min(1, (dx * px + dy * py) / (mg * mp)))) * 180 / Math.PI); }
    }
    prev = { id: h.handId, x: h.x, y: h.y, pal };
  }
  rep('A2.6', { grabstart: cnt(ev, 'grabstart'), pinchstartTotal: pinchDuring, pathScreenW: +path.toFixed(2), angleMedianDeg: +med(angs).toFixed(1), nAngles: angs.length, unpaired: pairing(ev) });
}
// A2.7 V05
{
  const pf = R.V05.perFrame; const peaks = []; let cur = null, openMax = 0, idleN = 0;
  for (const p of pf) { const g = p.hands.find((h) => h.state === 'grabbing'); if (g) { cur = Math.max(cur ?? 0, g.force); } else { if (cur !== null) { peaks.push(+cur.toFixed(2)); cur = null; } for (const h of p.hands) if (h.state === 'idle' && h.curl < 0.2) { openMax = Math.max(openMax, h.force); idleN++; } } }
  if (cur !== null) peaks.push(+cur.toFixed(2));
  rep('A2.7', { grabstart: cnt(R.V05.events, 'grabstart'), pinchstart: cnt(R.V05.events, 'pinchstart'), peaks, minPeak: Math.min(...peaks), openMaxForce: +openMax.toFixed(3), idleOpenFrames: idleN, unpaired: pairing(R.V05.events) });
}
// A2.8 V06
{
  const th = R.V06.events.filter((e) => e.type === 'twohand'); const rounds = []; let cur = [], lastT = -1;
  for (const e of th) { if (cur.length && e.t - lastT > 40) { rounds.push(cur); cur = []; } cur.push(e); lastT = e.t; } if (cur.length) rounds.push(cur);
  const ratios = rounds.map((r) => { const d = r.map((e) => e.distance); return +(Math.max(...d) / Math.min(...d)).toFixed(2); });
  rep('A2.8', { twohandFrames: th.length, ids: [...new Set(th.map((e) => e.a + '-' + e.b))], hasGrab: th.some((e) => e.kinds.includes('grab')), rounds: rounds.length, ratios, roundsGE1_3: ratios.filter((x) => x >= 1.3).length });
}
// A2.9 V07
{
  const fx = R.V07.fx, ev = R.V07.events; const ends = ev.filter((e) => e.type === 'grabend');
  // 原始掌心位移方向：松手后 200ms（lost 则用消失前 200ms）
  const aspect = fx.height / fx.width; const palmAt = (tMs) => { let best = null; for (const f of fx.frames) if (f.hands.length && Math.abs(f.t - tMs) < 17) best = { x: 1 - f.hands[0].landmarks[0].x, y: f.hands[0].landmarks[0].y / aspect }; return best; };
  const rows = ends.map((e) => {
    const sp = Math.hypot(e.vx, e.vy); let a, b;
    if (e.reason === 'lost') { // 找最后一个有手帧
      let li = -1; fx.frames.forEach((f, i) => { if (f.t <= e.t && f.hands.length) li = i; });
      const lt = fx.frames[li].t; a = palmAt(lt - 200) || palmAt(lt - 233); b = palmAt(lt);
    } else { a = palmAt(e.t); b = palmAt(e.t + 200) || palmAt(e.t + 167); }
    let ang = NaN; if (a && b) { const px = b.x - a.x, py = b.y - a.y; ang = Math.acos((e.vx * px + e.vy * py) / (sp * Math.hypot(px, py))) * 180 / Math.PI; }
    return { t: Math.round(e.t), reason: e.reason, speed: +sp.toFixed(2), angDeg: +ang.toFixed(1) };
  });
  rep('A2.9', { grabend: ends.length, rows });
  // 独立甩手计数：fist→open 过渡（指尖-手腕/掌长）
  const open = fx.frames.map((f) => { const h = f.hands[0]; if (!h) return null; const l = h.landmarks; const pl = D(l[0], l[9]); return [8, 12, 16, 20].reduce((s, i) => s + D(l[i], l[0]), 0) / 4 / pl; });
  let state = 'x', n = 0, fistRuns = 0; const times = [];
  open.forEach((v, i) => { if (v == null) { return; } if (v < 1.15 && state !== 'fist') { state = 'fist'; fistRuns++; } else if (v > 1.6 && state === 'fist') { state = 'open'; n++; times.push(i); } });
  rep('A2.9 raw', { fistRuns, fistToOpen: n, frames: times });
  // 手速峰：palm 速度 > 1.5 宽/秒 的连续段
  let seg = 0, inSeg = false, prevP = null; const peaks = [];
  fx.frames.forEach((f, i) => { const h = f.hands[0]; if (!h) { prevP = null; inSeg = false; return; } const p = h.landmarks[0]; if (prevP) { const s = Math.hypot(p.x - prevP.x, (p.y - prevP.y) * aspect) * 30; if (s > 1.5 && !inSeg) { seg++; inSeg = true; peaks.push(i); } else if (s < 0.8) inSeg = false; } prevP = p; });
  rep('A2.9 speed', { segmentsOver1p5: seg, frames: peaks });
}
// A2.13 V08
rep('A2.13', { pinchstart: cnt(R.V08.events, 'pinchstart'), grabstart: cnt(R.V08.events, 'grabstart'), twohand: cnt(R.V08.events, 'twohand'), unpaired: pairing(R.V08.events) });
// 误触：V01/V02/V05 pinch，全部视频 pinch/grab 概览
for (const id of Object.keys(R)) rep('overview ' + id, { pinchstart: cnt(R[id].events, 'pinchstart'), grabstart: cnt(R[id].events, 'grabstart'), unpaired: pairing(R[id].events) });
// G4：两次独立回放（含新引擎实例）事件序列一致
const g4 = {}; for (const id of Object.keys(R)) { const a = JSON.stringify(replayFixture(load(id + '.json')).events), b = JSON.stringify(replayFixture(load(id + '.json')).events); g4[id] = a === b; }
rep('G4', g4);
// 合成
for (const f of fs.readdirSync(path.join(root, 'fixtures/landmarks/synthetic'))) {
  const fx = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/landmarks/synthetic', f), 'utf8')); const ev = replayFixture(fx).events;
  rep('synth ' + f, { pinchstart: cnt(ev, 'pinchstart'), pinchend: cnt(ev, 'pinchend'), grabstart: cnt(ev, 'grabstart'), mirrored: fx.mirrored, unpaired: pairing(ev) });
}
// 抖动：engine.feed 异常
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
fs.writeFileSync('/tmp/review-phase2.json', JSON.stringify(out, null, 1));
