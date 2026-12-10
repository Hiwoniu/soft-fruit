// 葡萄（主打：一捏就爆汁）
// 小、圆微椭圆（size≈0.74），深紫色半透明薄皮质感 + 果粉渐变贴图，紫红色汁液。
// defaultSoftness: 68, burstMode: 'always', burstGrabThreshold: 0.70

const sm01 = t => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

function bakeFruitTex(THREE, S, seed, colorAt) {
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
      const n = 0.97 + 0.06 * rnd();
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

// 葡萄外形：圆润微椭圆，果蒂端（y 偏上）微收并带浅窝，底部轻微托平站稳
export function grapeShape(x, y, z) {
  const rHoriz = Math.hypot(x, z);
  const stemDip = 0.045 * Math.exp(-(rHoriz * rHoriz) / 0.05) * sm01((y - 0.72) / 0.25);
  const taper = 1 - 0.05 * y; // 上端略微饱满或略收，呈自然卵圆葡萄颗粒
  let X = x * 0.74 * taper;
  let Z = z * 0.72 * taper;
  let Y = y * 0.82 - stemDip;
  // 底部微平以在桌面稳定停驻
  const t = Y + 0.64;
  Y = -0.64 + 0.72 * t + 0.28 * Math.sqrt(t * t + 0.012);
  return [X, Y, Z];
}

// 葡萄薄皮分片种子：约 9 大片（共 ~80 片），薄皮受压或爆开时裂成几大片果皮
export function grapeSeeds() {
  const S = [];
  const P = [];
  let seed = 41;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const plates = [];
  // 8 个环向大片 + 1 个顶部大片 = 9 大片
  plates.push([0, 1, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const py = i % 2 === 0 ? 0.15 : -0.35;
    const h = Math.sqrt(1 - py * py);
    plates.push([h * Math.cos(a), py, h * Math.sin(a)]);
  }
  // 黄金螺旋均匀采样 84 个薄皮小片
  const total = 84;
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let k = 0; k < total; k++) {
    const yy = 1 - (k + 0.5) / total * 2;
    const rad = Math.sqrt(Math.max(0, 1 - yy * yy));
    const th = k * ga + (rnd() - 0.5) * 0.18;
    const sx = Math.cos(th) * rad;
    const sz = Math.sin(th) * rad;
    S.push([sx, yy, sz]);
    let best = -2, bp = 0;
    for (let pl = 0; pl < plates.length; pl++) {
      const d = sx * plates[pl][0] + yy * plates[pl][1] + sz * plates[pl][2];
      if (d > best) { best = d; bp = pl; }
    }
    P.push(bp);
  }
  return { S, P };
}

// 葡萄表皮颜色（薄皮蜡壳顶点色渐变）：深紫红 + 白霜果粉（bloom）斑驳感
export function grapeShellGrad(x, y, z) {
  const lin = c => c.map(v => Math.pow(Math.min(1, Math.max(0, v)), 2.2));
  const h = sm01((y - 0.1) / 1.35);
  // 斑驳果粉（果霜 bloom）
  const n1 = Math.sin(x * 7.3 + z * 6.1) * Math.cos(y * 8.2 - x * 4.5);
  const n2 = Math.sin(x * 16.5 - y * 13.1 + z * 11.7);
  const bloom = sm01(0.45 + 0.38 * n1 + 0.22 * n2) * (0.35 + 0.65 * h);
  // 基底深紫到紫红，透出微光，叠加灰紫白果霜
  const base = [
    0.26 + 0.12 * (1 - h),
    0.07 + 0.05 * h,
    0.36 + 0.10 * h,
  ];
  const frost = [0.56, 0.47, 0.66];
  const k = 0.34 * bloom;
  return lin([
    base[0] * (1 - k) + frost[0] * k,
    base[1] * (1 - k) + frost[1] * k,
    base[2] * (1 - k) + frost[2] * k,
  ]);
}

// 葡萄内部晶莹果肉贴图（破皮后露出的半透明紫翠果肉，带细微放射果肉脉络）
export function makeGrapeTex(THREE, alt = false) {
  return bakeFruitTex(THREE, 512, alt ? 211 : 209, (dx, dy, dz) => {
    const rHoriz = Math.hypot(dx, dz);
    const az = Math.atan2(dz, dx);
    // 内部晶莹果肉：中心偏翠绿黄紫，外圈偏紫红（巨峰/夏黑剥皮后的果肉质感）
    const vein = 0.5 + 0.5 * Math.sin(az * 12 + Math.sin(dy * 9) * 1.4);
    const core = sm01(1 - rHoriz * 0.85);
    const top = sm01((dy + 1) * 0.5);
    // 捏紧时（alt=true）紫红汁液感更浓郁
    const pressBoost = alt ? 0.18 : 0;
    const r = 132 + 48 * (1 - core) + 18 * vein + 30 * pressBoost;
    const g = 58 + 72 * core * (1 - pressBoost * 0.6) + 16 * top;
    const b = 138 + 42 * (1 - core) + 14 * vein;
    // 果蒂小深点
    const stem = sm01((dy - 0.94) / 0.05);
    return [
      r * (1 - 0.55 * stem),
      g * (1 - 0.55 * stem),
      b * (1 - 0.55 * stem),
    ];
  });
}

export function createGrapeToy(THREE) {
  return {
    isFruit: true,
    label: '葡萄',
    shape: grapeShape,
    face: alt => makeGrapeTex(THREE, alt),
    size: 0.74,
    // 薄果皮蜡壳：半透明深紫薄皮，爆开时裂成几大片挂在边上或脱落，露出晶莹果肉
    wax: true,
    waxSeeds: grapeSeeds,
    shellT: 0.026,
    shellColor: 0xffffff, // 配合 shellGrad 顶点色精准呈现深紫+果粉
    shellGrad: grapeShellGrad,
    clear: 0.42,
    crackAt: 0.14,
    shatterAt: 0.34,
    radial: true,
    glass: 0.88, // 果肉半透明通透感
    shine: 1.35,
    sound: 'gel',
    tint: [0.68, 0.22, 0.56],
    look: {
      roughness: 0.22,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
      sheen: 0.45,
      sheenColor: new THREE.Color(0xc9b3e6),
      sheenRoughness: 0.55,
      transmission: 0.28,
      thickness: 0.65,
      ior: 1.38,
    },
    defaultSoftness: 68,
    burstMode: 'always',
    burstGrabThreshold: 0.60,
    burstMinForce: 0.60,
    burstHoldMs: 300,
    burstAllowPinch: true,
    burstPinchMinForce: 0.68,
    burstPinchHoldMs: 320,
    juice: {
      fluid: 'water',
      color: 0x7b1458,
      atten: 0x450632,
      stain: [0.46, 0.05, 0.34],
    },
  };
}
