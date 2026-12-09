// 生成合成关键点序列（确定性：固定随机种子）。
// 用法：node scripts/gen-synthetic.mjs
// 张开/捏住两帧优先取自 fixtures/landmarks/V03.json（ratio 最大/最小的帧）；没有时用内置手模型。
// 导出的函数同时被 tests/unit/gestures-synthetic.test.js 使用。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeMetrics } from '../src/hand/gestures.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const W = 720,
  H = 1280,
  FPS = 30;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 内置手模型（掌宽=1 的局部坐标，u 向右，v 向上，v=0 在手腕）----
const OPEN = [
  [0, 0],
  [-0.45, 0.25], [-0.8, 0.6], [-1.05, 0.95], [-1.25, 1.25],
  [-0.5, 1.0], [-0.55, 1.6], [-0.58, 2.0], [-0.6, 2.35],
  [-0.17, 1.05], [-0.17, 1.7], [-0.17, 2.15], [-0.17, 2.5],
  [0.17, 1.0], [0.2, 1.6], [0.2, 2.0], [0.2, 2.35],
  [0.5, 0.9], [0.58, 1.4], [0.62, 1.7], [0.65, 1.95],
];
const FINGER_IDX = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const D2R = Math.PI / 180;

// curls: 四指弯曲 0..1（指在矢状面内逐关节弯折并投影，模拟朝镜头蜷起的透视缩短）
// thumbPinch/thumbFist: 拇指向「食指尖 / 握拳位置」靠拢的程度 0..1
export function pose({ curls = [0, 0, 0, 0], thumbPinch = 0, thumbFist = 0 } = {}) {
  const P = OPEN.map((p) => [...p]);
  FINGER_IDX.forEach(([m, a, b, t], fi) => {
    const c = curls[fi];
    const bones = [OPEN[a], OPEN[b], OPEN[t]].map((p, i) => {
      const q = i === 0 ? OPEN[m] : [OPEN[a], OPEN[b]][i - 1];
      return Math.hypot(p[0] - q[0], p[1] - q[1]);
    });
    const a1 = c * 85 * D2R, a2 = a1 + c * 100 * D2R, a3 = a2 + c * 65 * D2R;
    let v = OPEN[m][1];
    const u0 = OPEN[m][0];
    [a, b, t].forEach((idx, i) => {
      v += bones[i] * Math.cos([a1, a2, a3][i]);
      // 横向略随位置保持（微小聚拢）
      P[idx] = [u0 + (OPEN[idx][0] - u0) * (1 - 0.3 * c), v];
    });
  });
  // 拇指
  const fistTarget = [[-0.1, 0.9], [-0.2, 0.95], [-0.3, 0.9], [-0.35, 0.8]];
  const idxTip = P[8];
  const pinchTarget = [OPEN[1], [OPEN[2][0] * 0.6 + idxTip[0] * 0.4, OPEN[2][1] * 0.6 + idxTip[1] * 0.4], [OPEN[3][0] * 0.3 + idxTip[0] * 0.7, OPEN[3][1] * 0.3 + idxTip[1] * 0.7], [idxTip[0] + 0.02, idxTip[1] - 0.04]];
  for (let i = 0; i < 4; i++) {
    const o = OPEN[1 + i];
    const rest = 1 - thumbPinch - thumbFist;
    P[1 + i] = [
      o[0] * rest + pinchTarget[i][0] * thumbPinch + fistTarget[i][0] * thumbFist,
      o[1] * rest + pinchTarget[i][1] * thumbPinch + fistTarget[i][1] * thumbFist,
    ];
  }
  return P;
}

export const POSES = {
  open: () => pose(),
  pinch: () => pose({ curls: [0.5, 0.15, 0.15, 0.15], thumbPinch: 1 }),
  fist: () => pose({ curls: [1, 1, 1, 1], thumbFist: 1 }),
};

const lerpPose = (A, B, p) => A.map((a, i) => [a[0] + (B[i][0] - a[0]) * p, a[1] + (B[i][1] - a[1]) * p]);

// 局部坐标 → 视频归一化关键点。palmPx：掌宽像素。
export function place(P, cx, cy, palmPx = 0.2 * W) {
  // 局部中心取 v=0.75 附近（掌心）作为放置点
  return P.map(([u, v]) => ({ x: cx + (u * palmPx) / W, y: cy - ((v - 0.75) * palmPx) / H, z: 0 }));
}

// 用 V03 的真实两帧（若存在）构造 open/pinch 关键点（直接是归一化关键点）
export function loadRealPair() {
  const f = path.join(ROOT, 'fixtures/landmarks/V03.json');
  if (!fs.existsSync(f)) return null;
  const fx = JSON.parse(fs.readFileSync(f, 'utf8'));
  let best = null, worst = null;
  const cfg = { width: fx.width, height: fx.height };
  for (const fr of fx.frames) {
    if (!fr.hands?.length) continue;
    const m = computeMetrics(fr.hands[0].landmarks, cfg);
    if (m.curl > 0.3) continue;
    if (!best || m.ratio > best.r) best = { r: m.ratio, lm: fr.hands[0].landmarks };
    if (!worst || m.ratio < worst.r) worst = { r: m.ratio, lm: fr.hands[0].landmarks };
  }
  return best && worst ? { open: best.lm, pinch: worst.lm, width: fx.width, height: fx.height, openRatio: best.r, pinchRatio: worst.r } : null;
}

function toArr(lm) {
  return lm.map((p) => [p.x ?? p[0], p.y ?? p[1]]);
}

// 构造逐帧 "p"（0=张开，1=捏住）→ 关键点的函数
export function makeInterp({ useReal = true } = {}) {
  const real = useReal ? loadRealPair() : null;
  if (real) {
    const A = toArr(real.open), B = toArr(real.pinch);
    const pal = (A) => Math.hypot(A[5][0] - A[17][0], (A[5][1] - A[17][1]) * real.height / real.width);
    return { source: 'V03', width: real.width, height: real.height, at: (p) => lerpPose(A, B, p).map(([x, y]) => ({ x, y, z: 0 })), palm: pal(A) };
  }
  const A = POSES.open(), B = POSES.pinch();
  return { source: 'builtin', width: W, height: H, at: (p) => place(lerpPose(A, B, p), 0.5, 0.5), palm: 0.2 };
}

function noisy(lm, rand, amp, aspectW, aspectH) {
  if (!amp) return lm;
  return lm.map((p) => ({ x: p.x + (rand() * 2 - 1) * amp, y: p.y + ((rand() * 2 - 1) * amp * aspectW) / aspectH, z: 0 }));
}

// profile: [[durationMs, pStart, pEnd], ...]（分段线性，p 为 0..1），返回 frames
export function framesFromProfile(profile, { seed = 1, noise = 0.01, interp = makeInterp(), fps = FPS, startT = 0 } = {}) {
  const rand = rng(seed);
  const frames = [];
  let t = startT;
  for (const [dur, p0, p1] of profile) {
    const n = Math.max(1, Math.round((dur / 1000) * fps));
    for (let i = 0; i < n; i++) {
      const p = p0 + ((p1 - p0) * (i + 1)) / n;
      const lm = noisy(interp.at(p), rand, noise, interp.width, interp.height);
      frames.push({ t: Math.round(t), hands: [{ landmarks: lm, world: [], handedness: 'Right', score: 0.99 }] });
      t += 1000 / fps;
    }
  }
  return frames;
}

export const wrap = (frames, interp, extra = {}) => ({ video: 'synthetic', width: interp.width, height: interp.height, fps: FPS, mirrored: false, source: interp.source, ...extra, frames });

export const slowProfile = (n = 5) => {
  const pr = [[500, 0, 0]];
  for (let i = 0; i < n; i++) pr.push([400, 0, 1], [1000, 1, 1], [400, 1, 0], [1000, 0, 0]);
  return pr;
};
export const fastProfile = (n = 12) => {
  const pr = [[400, 0, 0]];
  for (let i = 0; i < n; i++) pr.push([120, 0, 1], [100, 1, 1], [120, 1, 0], [60, 0, 0]);
  pr.push([400, 0, 0]);
  return pr;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.join(ROOT, 'fixtures/landmarks/synthetic');
  fs.mkdirSync(out, { recursive: true });
  const interp = makeInterp();
  const files = {
    'slow5.json': framesFromProfile(slowProfile(5), { seed: 11, interp }),
    'fast12.json': framesFromProfile(fastProfile(12), { seed: 22, interp }),
    'static-pinch.json': framesFromProfile([[300, 0, 0], [300, 0, 1], [3000, 1, 1]], { seed: 33, interp }),
  };
  for (const [name, frames] of Object.entries(files)) {
    fs.writeFileSync(path.join(out, name), JSON.stringify(wrap(frames, interp)));
    console.log('wrote', name, frames.length, 'frames, source =', interp.source);
  }
}
