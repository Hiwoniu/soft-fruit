// 香蕉（主打：从顶端往下沿长边一条条剥开 5 条香蕉皮；剥完果肉极软，握拳即捏扁成泥）
// 严格对齐 reports/fruits-8/CONTRACT.md 3.2：
// - 导出 createBananaToy(THREE)、bananaShape、bananaSeeds、bananaShellGrad、makeBananaFleshTex、
//   bananaPlateOf、bananaPlateAssign
// - 68° 俯视桌面下呈清晰弯长条五棱弧形（沿 Z 轴微弯延伸，总长 ~2.02、横截面半径 ~0.375 带五棱圆角，
//   顶端果柄在 -Z/+Y 屏幕上方，尾端在 +Z 屏幕下方收成深棕小果脐）
// - wax: true, peelPlates: 5, peelMode: 'strip', shellT: 0.065, shellColor: 0xffe033, shellGrad: bananaShellGrad

const sm01 = (t) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

const STRIPS = 5; // 5 条纵向长果皮（围绕五棱横截面 0..4）

function bakeBananaTex(THREE, S, seed, colorAt) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const img = g.createImageData(S, S);
  const D = img.data;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const u = (px + 0.5) / S - 0.5;
      const v = 0.5 - (py + 0.5) / S;
      const r = Math.hypot(u, v) || 1e-6;
      const th = Math.min(Math.PI, r * 2 * Math.PI);
      const sn = Math.sin(th);
      const dx = (u / r) * sn;
      const dy = (v / r) * sn;
      const dz = Math.cos(th);
      const c = colorAt(dx, dy, dz, rnd);
      const n = 0.975 + 0.05 * rnd();
      const o = (py * S + px) * 4;
      D[o] = Math.min(255, Math.max(0, c[0] * n));
      D[o + 1] = Math.min(255, Math.max(0, c[1] * n));
      D[o + 2] = Math.min(255, Math.max(0, c[2] * n));
      D[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 香蕉中心弯曲脊线（s ∈ [-1, 1]：s = -1 为 -Z/+Y 顶端果柄，s = +1 为 +Z 尾端果脐）
// 在水平桌面 XZ 平面向右弯曲成月牙弧形，同时两端略微上翘呈自然立体香蕉姿态，并预先归零质心偏移
function spineAt(s) {
  const s2 = s * s;
  // 总 Z 跨度约 [-1.00, +1.00]（长约 2.02）
  const cz = 1.00 * s;
  // 水平面月牙弯曲：中段朝 -X 拱出，两端朝 +X 微收，俯视一眼看出弯香蕉弧度（弯曲矢高 ~0.44）
  const cx = 0.14 - 0.44 * (1 - s2) + 0.05 * s;
  // 竖直微翘：中段贴近托盘，顶端果柄（s=-1）翘起更多（朝 -Z/+Y），尾端果脐微翘
  const cy = 0.38 + 0.16 * s2 - 0.09 * s * (1 - 0.3 * s2);
  return [cx, cy, cz];
}

function spineTangent(s) {
  const e = 1e-3;
  const a = spineAt(Math.max(-1, s - e));
  const b = spineAt(Math.min(1, s + e));
  const tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
  const l = Math.hypot(tx, ty, tz) || 1;
  return [tx / l, ty / l, tz / l];
}

// 构造绕脊线无扭转正交标架 (N1, N2)：N1 大致朝水平外凸侧 (+X)，N2 大致朝上 (+Y)
function spineFrame(s) {
  const T = spineTangent(s);
  // 用竖直向上 [0, 1, 0] 与切线叉乘得到水平法向 N1 = up × T
  let n1x = 1 * T[2] - 0 * T[1]; // T[2]
  let n1y = 0;
  let n1z = 0 * T[0] - 1 * T[2]; // -T[0]
  const l1 = Math.hypot(n1x, n1y, n1z) || 1;
  n1x /= l1; n1z /= l1;
  // N2 = T × N1（朝上方偏外法向）
  const n2x = T[1] * n1z - T[2] * n1y;
  const n2y = T[2] * n1x - T[0] * n1z;
  const n2z = T[0] * n1y - T[1] * n1x;
  return { T, N1: [n1x, n1y, n1z], N2: [n2x, n2y, n2z] };
}

// 预计算球面采样质心偏移，保证静止重心严格居中在 (0, *, 0)，在托盘上不侧滑
function computeBananaRaw(dx, dy, dz) {
  // 用 dz 作为纵向主参数（dz=-1 → 顶端果柄 -Z，dz=+1 → 尾端果脐 +Z）
  const u = (dz + 1) * 0.5; // 0..1
  const hl = Math.hypot(dx, dy);
  const ux = hl > 1e-6 ? dx / hl : 1;
  const uy = hl > 1e-6 ? dy / hl : 0;
  const ang = Math.atan2(uy, ux); // 绕香蕉横截面方位角 (-π..π)

  // 纵向分段半径包络：
  // u ∈ [0, 0.13]：顶端果柄（短粗微弯绿柄，半径 ~0.105..0.145，顶头平切微凹）
  // u ∈ [0.13, 0.92]：饱满香蕉果身（最高半径 ~0.375，柔和圆润）
  // u ∈ [0.92, 1.00]：尾端收尖成小深棕果脐（umbo tip）
  let s, baseR, part = 0; // part: 0=果肉/主身, 1=顶端果柄, 2=尾端果脐
  if (u < 0.13) {
    const t = u / 0.13; // 0..1
    part = 1;
    s = -1.03 + 0.17 * t; // -1.03 .. -0.86
    const cap = Math.sqrt(Math.min(1, t / 0.16)); // 顶头圆润封口
    baseR = (0.105 + 0.055 * sm01(t)) * cap;
  } else if (u < 0.93) {
    const t = (u - 0.13) / 0.80; // 0..1
    part = 0;
    s = -0.86 + 1.77 * t; // -0.86 .. +0.91
    // 果肩从柄平滑鼓起，中段饱满 (~0.375)，向尾部渐收
    const neck = sm01(t / 0.13);
    const tail = sm01((1 - t) / 0.16);
    const belly = 1 - 0.14 * Math.pow(2 * t - 1, 2);
    baseR = (0.155 * (1 - neck) + 0.378 * belly * neck) * (0.35 + 0.65 * tail);
  } else {
    const t = (u - 0.93) / 0.07; // 0..1
    part = 2;
    s = 0.91 + 0.10 * t; // +0.91 .. +1.01
    const tipCap = Math.sqrt(Math.max(0, 1 - t * t * 0.98));
    baseR = 0.132 * (1 - 0.45 * t) * tipCap;
  }

  // 五棱圆角横截面（5 条柔和棱脊与 5 条果皮接缝完美对齐）：
  // 棱脊位置在 ang = (k + 0.5) * 2π/5，接缝谷在 ang = k * 2π/5
  const ribWave = -Math.cos(STRIPS * ang); // +1 在棱脊，-1 在接缝浅沟
  const ribAmp = part === 1 ? 0.075 : part === 0 ? 0.058 : 0.03;
  // 横截面略呈自然扁圆（上下略鼓、内外微椭圆）
  const oval = 1 + 0.035 * Math.cos(2 * ang);
  const r = baseR * (1 + ribAmp * ribWave) * oval;

  const C = spineAt(s);
  const { N1, N2 } = spineFrame(s);
  const px = C[0] + r * (ux * N1[0] + uy * N2[0]);
  let py = C[1] + r * (ux * N1[1] + uy * N2[1]);
  const pz = C[2] + r * (ux * N1[2] + uy * N2[2]);

  // 底部轻微托平一点，稳坐托盘不打滚
  const tb = py - 0.02;
  py = 0.02 + 0.68 * tb + 0.32 * Math.sqrt(tb * tb + 0.008);

  return [px, py, pz, s, ang, part, u];
}

// 固定求一次球面均值偏移，使 bananaShape 纯函数确定性地水平居中
const CENTER_OFFSET = (() => {
  let sx = 0, sz = 0, n = 0;
  const ga = Math.PI * (3 - Math.sqrt(5));
  const M = 600;
  for (let i = 0; i < M; i++) {
    const y = 1 - ((i + 0.5) / M) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = i * ga;
    const q = computeBananaRaw(Math.cos(th) * r, y, Math.sin(th) * r);
    sx += q[0];
    sz += q[2];
    n++;
  }
  return [sx / n, sz / n];
})();

export function bananaShape(dx, dy, dz) {
  const q = computeBananaRaw(dx, dy, dz);
  return [q[0] - CENTER_OFFSET[0], q[1], q[2] - CENTER_OFFSET[1]];
}

// 按绕香蕉横截面方位角（或世界静止位置/球面方向）精确划分 5 条纵向长果皮（0..4）：
// 无论传入的是球面单位方向 (dx, dy, dz) 还是 3D 表面坐标 (x, y, z)，均能稳定返回 0..4 号条状果皮！
export function bananaPlateOf(x, y, z) {
  const len2 = x * x + y * y + z * z;
  let ang;
  // 若是单位球面方向（waxSeed 向量长度 ≈ 1 且满足球面采样）：直接用球面 (dx, dy) 绕 dz 轴的方位角，5 条长带笔直贯通首尾！
  if (Math.abs(len2 - 1) < 0.03) {
    ang = Math.atan2(y, x);
  } else {
    // 若传入的是 3D 表面静止坐标 (P[x,y,z])：反求对应脊线截面 s，投影到局部横截面标架 (N1, N2) 求方位角
    const zRaw = z + CENTER_OFFSET[1];
    const s = Math.max(-1, Math.min(1, zRaw / 1.0));
    const C = spineAt(s);
    const { N1, N2 } = spineFrame(s);
    const vx = (x + CENTER_OFFSET[0]) - C[0];
    const vy = y - C[1];
    const vz = zRaw - C[2];
    const u1 = vx * N1[0] + vy * N1[1] + vz * N1[2];
    const u2 = vx * N2[0] + vy * N2[1] + vz * N2[2];
    ang = Math.atan2(u2, u1);
  }
  if (ang < 0) ang += Math.PI * 2;
  return Math.min(STRIPS - 1, Math.floor((ang / (Math.PI * 2)) * STRIPS));
}

export function bananaPlateAssign(seedPt) {
  return bananaPlateOf(seedPt[0], seedPt[1], seedPt[2]);
}

// 5 条沿长边从顶端（-Z）到底端（+Z）贯通的条状香蕉皮种子（共 5 × 32 = 160 片）：
// - 前 5 个种子点 (0..4) 严格对应 0..4 号纵向果皮中段中心（angle = (k+0.5)*2π/5, dz = 0）；
// - 其余 155 个种子（每条再排 31 个，共 32 个/条）沿 dz 从顶到底均匀铺满 5 条长带，
//   使得 Voronoi 单元天然形成 5 条从果柄贯通到果脐的完整纵向长条香蕉皮！
export function bananaSeeds() {
  const S = [];
  const P = [];
  let seed = 521;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sectorW = (Math.PI * 2) / STRIPS;

  // 1) 前 5 个种子点 0..4：严格位于 5 条纵向长果皮的正中方向 (dz = 0)
  for (let pl = 0; pl < STRIPS; pl++) {
    const ang = (pl + 0.5) * sectorW;
    S.push([Math.cos(ang), Math.sin(ang), 0]);
    P.push(pl);
  }

  // 2) 每条果皮补充 31 个小碎片种子（共 5 + 5*31 = 160 片）：
  // 沿纵向 dz 轴（-0.94 → +0.94）分 15 层排布（极点单列、中段双列交错，避开 dz=0 的前 5 个中心点）
  const zLayers = [
    [-0.93, 1],
    [-0.82, 2],
    [-0.70, 2],
    [-0.57, 2],
    [-0.44, 2],
    [-0.31, 2],
    [-0.18, 3],
    [-0.06, 2], // dz=0 中心附近两侧各 1 点，与前 5 个中心种子构成 3 点宽带
    [0.08, 3],
    [0.21, 2],
    [0.34, 2],
    [0.47, 2],
    [0.60, 2],
    [0.73, 2],
    [0.85, 1],
    [0.94, 1],
  ]; // 1+2+2+2+2+2+3+2+3+2+2+2+2+2+1+1 = 31 点/条 -> 总计 32 点/条 × 5 = 160 片！

  for (let pl = 0; pl < STRIPS; pl++) {
    const ang0 = (pl + 0.5) * sectorW;
    for (let li = 0; li < zLayers.length; li++) {
      const [zBase, cols] = zLayers[li];
      for (let c = 0; c < cols; c++) {
        let u;
        if (cols === 1) u = 0;
        else if (zBase === -0.06) u = c === 0 ? -0.33 : 0.33; // 绕开 dz=0 的中心种子
        else u = (c + 0.5) / cols - 0.5;

        const jz = (rnd() - 0.5) * 0.032;
        const ja = (rnd() - 0.5) * 0.07 * sectorW;
        const dz = Math.max(-0.965, Math.min(0.965, zBase + jz));
        const rXY = Math.sqrt(Math.max(1e-4, 1 - dz * dz));
        const ang = ang0 + u * sectorW * 0.80 + ja;
        S.push([rXY * Math.cos(ang), rXY * Math.sin(ang), dz]);
        P.push(pl);
      }
    }
  }
  return { S, P };
}

// 香蕉外皮顶点颜色渐变（配合 shellColor: 0xffe033）：
// 注意 three.js 顶点色与 shellColor(0xffe033 = [1.0, 0.878, 0.20]) 逐通道相乘：
// - 主身保持高明度熟金黄 [1.0, 0.98, 0.92]；
// - 顶端果柄（-Z 端，z < -0.68）平滑过渡为清新嫩青绿（降低 R、抬高 G/B）；
// - 五条棱脊微亮、接缝微暖深，表面点缀自然熟香蕉细微糖斑（sugar spots）；
// - 尾端果脐（+Z 端，z > 0.86）收成深棕黑宿存花柱脐点！
export function bananaShellGrad(x, y, z) {
  // 归一化纵向位置：z 约在 [-1.06, +1.06]
  const u = sm01((z + 1.02) / 2.04); // 0 = -Z 顶端果柄，1 = +Z 尾端果脐
  const stemZone = 1 - sm01((z + 0.60) / 0.34); // -Z 果柄青绿区
  const tipZone = sm01((z - 0.80) / 0.20);      // +Z 尾端黑褐果脐区

  // 熟香蕉表皮极其自然的细小褐色芝麻糖斑（仅在中部熟黄区零星浮现）
  const sp1 = Math.sin(x * 31.7 + z * 27.3) * Math.cos(y * 29.1 - z * 23.5);
  const sp2 = Math.sin(z * 47.9 - x * 41.3 + y * 37.7);
  const freckle = sm01((sp1 * 0.6 + sp2 * 0.4 - 0.72) / 0.22) * (1 - stemZone) * (1 - tipZone);

  // 纵向微弱纤维明暗与五棱高光
  const fiber = 0.97 + 0.05 * Math.sin(x * 18.0 + y * 18.0 + z * 4.0);

  // 基础金黄乘子（乘 0xffe033 后为明亮熟香蕉黄）
  let r = 1.0 * fiber;
  let g = (0.97 + 0.03 * (1 - Math.abs(2 * u - 1))) * fiber;
  let b = 0.88 * fiber;

  // 顶端果柄泛嫩青绿（0xffe033 * [0.56, 1.0, 1.45->clamp 1] => 清新黄绿果柄）
  if (stemZone > 0) {
    r = r * (1 - 0.46 * stemZone);
    g = g * (1 - 0.04 * stemZone);
    b = Math.min(1, b * (1 - stemZone) + 0.96 * stemZone);
  }

  // 芝麻熟斑微褐
  if (freckle > 0) {
    const fk = 0.42 * freckle;
    r *= (1 - 0.45 * fk);
    g *= (1 - 0.58 * fk);
    b *= (1 - 0.65 * fk);
  }

  // 尾端深褐果脐（umbo dark tip）
  if (tipZone > 0) {
    const tk = 0.82 * tipZone;
    r *= (1 - 0.72 * tk);
    g *= (1 - 0.78 * tk);
    b *= (1 - 0.75 * tk);
  }

  return [
    Math.min(1, Math.max(0, r)),
    Math.min(1, Math.max(0, g)),
    Math.min(1, Math.max(0, b)),
  ];
}

// 香蕉内部果肉贴图（剥开明黄厚果皮后露出的象牙奶白偏淡鹅黄软糯果肉）：
// 带有真实的纵向奶油纤维丝纹理、五棱浅槽柔影、残留的淡米白果瓤筋丝，以及捏扁/挤压时（alt=true）透出的中心浅褐退化籽线质感！
export function makeBananaFleshTex(THREE, alt = false) {
  return bakeBananaTex(THREE, 640, alt ? 547 : 541, (dx, dy, dz) => {
    const mix = (a, b, t) => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
    const hl = Math.hypot(dx, dy) || 1e-6;
    const ang = Math.atan2(dy, dx);
    const u = (dz + 1) * 0.5; // 0(果柄端) .. 1(果脐端)

    // 1) 奶白偏淡鹅黄的软糯香蕉肉底色（与外层明黄 0xffe033 形成鲜明层次对比！）
    const ivoryCream = alt ? [248, 233, 178] : [254, 246, 206];
    const warmPulp = alt ? [240, 218, 148] : [250, 236, 176];

    // 2) 沿长边（dz）绵延的细腻纵向果肉纤维丝 + 微妙横纹（香蕉肉特有的横切小细纹）
    const longFiber = 0.5 + 0.5 * Math.sin(ang * 34 + Math.sin(dz * 9) * 0.8);
    const crossGrain = 0.5 + 0.5 * Math.sin(dz * 95 + Math.cos(ang * 7) * 1.4);
    let c = mix(ivoryCream, warmPulp, 0.45 * longFiber + 0.25 * crossGrain);

    // 3) 剥开果皮后贴在果肉五条棱缝上的 5 根浅奶白韧皮纤维筋（phloem bundles）
    const seam = Math.pow(Math.max(0, (1 + Math.cos(STRIPS * ang)) * 0.5), 6.0);
    c = mix(c, [255, 252, 234], seam * 0.58 * sm01(hl / 0.25));

    // 4) 果肉中心隐约透出的浅褐/暖金三室籽芯线（挤压/捏扁 alt=true 时果泥裂开露籽感更明显）
    const seedCore = (0.5 + 0.5 * Math.sin(dz * 130)) * (0.5 + 0.5 * Math.cos(3 * ang));
    const seedMask = (alt ? 0.34 : 0.10) * sm01((seedCore - 0.55) / 0.4) * sm01(1 - Math.abs(2 * u - 1) * 1.2);
    c = mix(c, [178, 134, 68], seedMask);

    // 5) 两端极点微收色泽：果柄断口略偏奶白，尾端小尖略带浅棕晕
    const tipTint = sm01((u - 0.94) / 0.06);
    c = mix(c, [185, 148, 86], tipTint * 0.45);

    return c;
  });
}

export function createBananaToy(THREE) {
  return {
    isFruit: true,
    label: '香蕉',
    shape: bananaShape,
    face: (alt) => makeBananaFleshTex(THREE, alt),
    size: 1.05,
    // 5 条纵向长条香蕉皮（从顶端 -Z 往下 +Z 沿长边成条卷曲剥开）
    wax: true,
    peelPlates: STRIPS,
    peelMode: 'strip',
    waxSeeds: bananaSeeds,
    plateOf: bananaPlateOf,
    plateAssign: bananaPlateAssign,
    shellT: 0.065,
    shellColor: 0xffe033,
    shellGrad: bananaShellGrad,
    clear: 0, // 不透明明黄厚香蕉皮，剥开后露出奶白淡黄果肉对比鲜明
    crackAt: 0.13,
    shatterAt: 0.36,
    sound: 'gel',
    tint: [0.96, 0.86, 0.46],
    // 内部香蕉果肉质感：柔滑软糯微哑光奶油感
    look: {
      roughness: 0.64,
      clearcoat: 0.12,
      clearcoatRoughness: 0.52,
      sheen: 0.65,
      sheenColor: new THREE.Color(0xfff9dc),
      sheenRoughness: 0.45,
    },
    defaultSoftness: 52,
    peeledSoftness: 94,
    squashSpec: {
      afterPeelOnly: true,
      minForce: 0.62,
    },
    burstMode: 'hard',
    burstMinForce: 0.75,
    burstHoldMs: 1250,
    burstHoldMsAfterPeel: 950,
    burstAllowPinch: false,
    juice: {
      fluid: 'jelly',
      color: 0xfff1a8,
      atten: 0xd4b24c,
      stain: [0.95, 0.88, 0.52],
    },
  };
}
