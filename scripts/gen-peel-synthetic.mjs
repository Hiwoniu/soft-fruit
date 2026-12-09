// 生成橘子剥皮合成关键点序列（A5.8）：
// 从 V03 里提取真实张开帧与真实两指捏帧，围绕圆周 12 个方位角依次执行：
// 「张开定位到果皮外圈 (r=0.055) → 两指捏合 → 沿该方位向外拉动 (dr=0.19) → 松开」
// 固定随机种子叠加微小噪声保证完全确定性，且在不开启 ?autoplace=1（橘子固定在屏幕中心）
// 或开启 ?autoplace=1 下都能命中果皮不同大片并外拉剥离，单次剥 ≥1 片，跑完 12 轮把 10 大片果皮全部剥完。
// 用法：node scripts/gen-peel-synthetic.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { replayFixture } from '../src/hand/gestures.js';
import { loadRealPair, POSES, place, rng, W, H, FPS } from './gen-synthetic.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function shiftToPinchMid(lm, tx, ty) {
  const mx = (lm[4].x + lm[8].x) / 2;
  const my = (lm[4].y + lm[8].y) / 2;
  const dx = tx - mx;
  const dy = ty - my;
  return lm.map((p) => ({ x: p.x + dx, y: p.y + dy, z: p.z ?? 0 }));
}

function lerpLm(A, B, t) {
  return A.map((a, i) => ({
    x: a.x + (B[i].x - a.x) * t,
    y: a.y + (B[i].y - a.y) * t,
    z: (a.z ?? 0) + ((B[i].z ?? 0) - (a.z ?? 0)) * t,
  }));
}

export function generateOrangePeelFixture({
  strokes = 12,
  seed = 508,
  noise = 0.002,
  fps = FPS,
} = {}) {
  const real = loadRealPair();
  const width = real ? real.width : W;
  const height = real ? real.height : H;
  const openBase = real ? real.open : place(POSES.open(), 0.5, 0.5);
  const pinchBase = real ? real.pinch : place(POSES.pinch(), 0.5, 0.5);
  const rand = rng(seed);

  const addNoise = (lm) =>
    !noise
      ? lm
      : lm.map((p) => ({
          x: p.x + (rand() * 2 - 1) * noise,
          y: p.y + ((rand() * 2 - 1) * noise * width) / height,
          z: p.z ?? 0,
        }));

  // 屏幕中心对应归一化坐标 (0.5, 0.5)。
  // 橘子在 360x640 视口下屏幕半径约 50~62px，归一化 workArea(0.8) 下：
  // 落点半径 r0X=0.055 (~25px)、r0Y=0.032 (~25px)，确保稳稳命中橘子表面 10 个不同方位的大片；
  // 外拉终点 r1X=0.235 (~106px)、r1Y=0.145 (~116px)，屏幕拖动距离 ~85px (>24px，世界位移 >0.60)，确保掀起并脱离！
  const cx = 0.5, cy = 0.505;
  const r0X = 0.055, r0Y = 0.032;
  const r1X = 0.235, r1Y = 0.145;

  const frames = [];
  let t = 0;
  const pushSeg = (durMs, fn) => {
    const n = Math.max(1, Math.round((durMs / 1000) * fps));
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n;
      const { p, x, y } = fn(u);
      const posed = lerpLm(openBase, pinchBase, p);
      const placed = shiftToPinchMid(posed, x, y);
      frames.push({
        t: Math.round(t),
        hands: [{ landmarks: addNoise(placed), world: [], handedness: 'Right', score: 0.99 }],
      });
      t += 1000 / fps;
    }
  };

  // 先张开静置 300ms 让手势引擎 armed
  pushSeg(300, () => ({ p: 0, x: cx, y: cy }));

  for (let k = 0; k < strokes; k++) {
    // 覆盖全圆周 12 个方位角（稍微交错覆盖顶/底/四周全部 10 片果皮）
    const theta = (k / strokes) * Math.PI * 2 + 0.15;
    const x0 = cx + Math.cos(theta) * r0X;
    const y0 = cy + Math.sin(theta) * r0Y;
    const x1 = cx + Math.cos(theta) * r1X;
    const y1 = cy + Math.sin(theta) * r1Y;

    // 1) 张开手移到落点 (240ms)
    pushSeg(240, () => ({ p: 0, x: x0, y: y0 }));
    // 2) 在落点合拢两指捏住 (180ms) 并停顿抓稳 (200ms)
    pushSeg(180, (u) => ({ p: u, x: x0, y: y0 }));
    pushSeg(200, () => ({ p: 1, x: x0, y: y0 }));
    // 3) 捏住向外匀速拉出 (420ms) 并在外侧停 100ms
    pushSeg(420, (u) => ({ p: 1, x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u }));
    pushSeg(100, () => ({ p: 1, x: x1, y: y1 }));
    // 4) 松开两指 (180ms) + 张开停顿冷却 (300ms > cooldownMs)
    pushSeg(180, (u) => ({ p: 1 - u, x: x1, y: y1 }));
    pushSeg(300, () => ({ p: 0, x: cx, y: cy }));
  }

  return {
    video: 'synthetic-orange-peel',
    width,
    height,
    fps,
    mirrored: true,
    source: real ? 'V03' : 'builtin',
    strokes,
    frames,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = path.join(ROOT, 'fixtures/landmarks/synthetic');
  fs.mkdirSync(outDir, { recursive: true });
  const fx = generateOrangePeelFixture({ strokes: 12 });
  const outPath = path.join(outDir, 'orange-peel.json');
  fs.writeFileSync(outPath, JSON.stringify(fx));
  const { events } = replayFixture(fx);
  const starts = events.filter((e) => e.type === 'pinchstart');
  const ends = events.filter((e) => e.type === 'pinchend');
  const grabs = events.filter((e) => e.type === 'grabstart');
  console.log(
    `wrote ${outPath}: ${fx.frames.length} frames (source=${fx.source}), pinchstart=${starts.length}, pinchend=${ends.length}, grabstart=${grabs.length}`,
  );
}
