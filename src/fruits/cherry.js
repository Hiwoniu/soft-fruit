// 樱桃（主打：左右两颗小樱桃连在一根 3D 翠绿弯曲 Y 形果梗与带锯齿叶脉小叶上，可分别捏爆，两颗都爆后绿梗重力翻滚掉落）
// 单颗小巧饱满心圆形（size: 0.50, pairOffset: 0.56），玛瑙深红高光清漆质感 + 薄脆果皮，暗红樱桃汁。
// defaultSoftness: 74, burstMode: 'always', burstMinForce: 0.52, burstHoldMs: 200, burstAllowPinch: true

const CHERRY_SIZE = 0.50;
const CHERRY_PAIR_OFFSET = 0.56;
const CHERRY_SHELL_T = 0.022;

const sm01 = t => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

const mix3 = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function createCanvasOrDataTex(THREE, S, seed, fillPixels, postDraw) {
  let seedVal = seed;
  const rnd = () => (seedVal = (seedVal * 16807) % 2147483647) / 2147483647;

  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext && cv.getContext('2d');
    if (g) {
      const img = g.createImageData(S, S);
      fillPixels(img.data, S, rnd);
      g.putImageData(img, 0, 0);
      if (postDraw) postDraw(g, S, rnd);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      return tex;
    }
  }

  const data = new Uint8Array(S * S * 4);
  fillPixels(data, S, rnd);
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

function bakeFruitTex(THREE, S, seed, colorAt) {
  return createCanvasOrDataTex(THREE, S, seed, (D, size, rnd) => {
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const u = (px + 0.5) / size - 0.5;
        const v = 0.5 - (py + 0.5) / size;
        const r = Math.hypot(u, v) || 1e-6;
        const th = Math.min(Math.PI, r * 2 * Math.PI);
        const sn = Math.sin(th);
        const dx = (u / r) * sn;
        const dy = (v / r) * sn;
        const dz = Math.cos(th);
        const c = colorAt(dx, dy, dz, rnd);
        const n = 0.975 + 0.05 * rnd();
        const o = (py * size + px) * 4;
        D[o] = Math.min(255, Math.max(0, c[0] * n));
        D[o + 1] = Math.min(255, Math.max(0, c[1] * n));
        D[o + 2] = Math.min(255, Math.max(0, c[2] * n));
        D[o + 3] = 255;
      }
    }
  });
}

// 单颗小巧饱满的心圆樱桃外形（size: 0.50）：
// 1) 顶部中央有圆润微凹的果蒂窝，肩部饱满鼓起呈经典车厘子心圆肩；
// 2) 正面（+Z 侧）有一道浅浅的纵向樱桃缝线与两侧饱满果腮；
// 3) 下半部自然微收成心圆果尖，底部柔和托平稳坐桌面。
export function cherryShape(x, y, z) {
  const rHoriz = Math.hypot(x, z);
  const az = Math.atan2(x, z); // az = 0 在 +Z 正面

  // 顶部果蒂凹窝 + 周围心形饱满果肩隆起
  const stemDip = 0.092 * Math.exp(-(rHoriz * rHoriz) / 0.105) * sm01((y - 0.50) / 0.46);
  const heartShoulder = 0.048 * sm01((y - 0.04) / 0.76) * (1 - Math.exp(-(rHoriz * rHoriz) / 0.095));

  // 上宽下微收的心圆比例
  const heartTaper = 1.0 + 0.062 * y - 0.052 * sm01((-y - 0.24) / 0.76);

  // 一侧（+Z）浅浅的樱桃纵缝线 + 缝线两侧微鼓果腮
  const sutureAng = Math.exp(-(az * az) / 0.115);
  const sutureLat = sm01((y + 0.82) / 0.30) * sm01((0.93 - y) / 0.20);
  const suture = 0.028 * sutureAng * sutureLat;
  const cheek = 0.017 * Math.sin(Math.min(Math.PI, Math.abs(az) * 1.32)) * (1 - y * y * 0.45);

  const rad = 0.486 * heartTaper - suture + cheek;
  const X = x * rad * 1.03;
  const Z = z * rad * 0.97;
  let Y = y * 0.475 + heartShoulder - stemDip;

  // 底部轻柔托平以稳坐托盘，同时保留心圆饱满弧度
  const t = Y + 0.415;
  Y = -0.415 + 0.74 * t + 0.26 * Math.sqrt(t * t + 0.0075);
  return [X, Y, Z];
}

// 樱桃薄脆果皮分片种子：8 大片（1 顶部果蒂环片 + 7 环向花瓣片），共 78 小碎片（<= WAX.max 236）
export function cherrySeeds() {
  const S = [];
  const P = [];
  let seed = 83;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const plates = [[0, 1, 0]];
  for (let i = 0; i < 7; i++) {
    // 让前侧缝线附近刚好处于两瓣分界，爆开时沿缝线自然裂皮
    const a = ((i + 0.5) / 7) * Math.PI * 2;
    const py = i % 2 === 0 ? 0.12 : -0.30;
    const h = Math.sqrt(1 - py * py);
    plates.push([h * Math.sin(a), py, h * Math.cos(a)]);
  }

  const total = 78;
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let k = 0; k < total; k++) {
    const yy = 1 - ((k + 0.5) / total) * 2;
    const rad = Math.sqrt(Math.max(0, 1 - yy * yy));
    const th = k * ga + (rnd() - 0.5) * 0.16;
    const sx = Math.cos(th) * rad;
    const sz = Math.sin(th) * rad;
    S.push([sx, yy, sz]);
    let best = -2;
    let bp = 0;
    for (let pl = 0; pl < plates.length; pl++) {
      const d = sx * plates[pl][0] + yy * plates[pl][1] + sz * plates[pl][2];
      if (d > best) {
        best = d;
        bp = pl;
      }
    }
    P.push(bp);
  }
  return { S, P };
}

// 计算玛瑙深红果皮 sRGB 色彩（0..1），供 cherryShellGrad 与右樱桃完整网格共用以保证左右双生果色泽完全一致
function evalCherrySkinSRGB(x, y, z) {
  const rHoriz = Math.hypot(x, z);
  const az = Math.atan2(x, z);
  // shellBuild 传入的 y 范围为 [0, ~0.89]；若单测传入球面方向 [-1, 1] 亦平滑兼容
  const h = sm01((y + 0.12) / 0.96);
  const sun = sm01((z * 0.55 + x * 0.35 + 0.55) / 1.25);

  // 车厘子表皮极细微的浅金红果点星斑（lenticels）
  const sp1 = Math.sin(x * 31.7 + z * 27.3) * Math.cos(y * 29.1 - x * 23.5);
  const sp2 = Math.sin(x * 53.9 - y * 47.3 + z * 49.1);
  const speckle = sm01((sp1 * 0.6 + sp2 * 0.4 - 0.62) / 0.32);

  // 玛瑙黑红基底 → 红宝石向阳亮面 → 底部与缝线深紫红酒色
  const darkWine = [0.27, 0.009, 0.048];
  const agateCrimson = [0.54, 0.022, 0.095];
  const rubyGlow = [0.74, 0.052, 0.145];

  let c = mix3(darkWine, agateCrimson, 0.35 + 0.65 * h);
  c = mix3(c, rubyGlow, (0.28 + 0.54 * sun) * sm01((h - 0.15) / 0.72));

  // 正面浅缝线略显深邃玛瑙红
  const seam = Math.exp(-(az * az) / 0.08) * sm01((h - 0.08) / 0.35);
  c = mix3(c, [0.22, 0.006, 0.042], seam * 0.38);

  // 顶部果蒂窝边缘一圈微暖琥珀胭脂晕，中心小果蒂印偏褐绿
  const pitRing = sm01((h - 0.76) / 0.20) * Math.exp(-((rHoriz - 0.09) * (rHoriz - 0.09)) / 0.008);
  c = mix3(c, [0.64, 0.13, 0.14], pitRing * 0.34);
  const pitCore = sm01((h - 0.80) / 0.16) * Math.exp(-(rHoriz * rHoriz) / 0.0045);
  c = mix3(c, [0.25, 0.20, 0.09], pitCore * 0.55);

  // 微果点提亮
  c = mix3(c, [0.78, 0.22, 0.24], speckle * 0.14);
  return c;
}

// 樱桃薄皮蜡壳顶点色渐变（返回线性 RGB 以配合 shellColor: 0xffffff 精准呈现玛瑙深红）
export function cherryShellGrad(x, y, z) {
  const c = evalCherrySkinSRGB(x, y, z);
  return [
    Math.pow(Math.min(1, Math.max(0, c[0])), 2.2),
    Math.pow(Math.min(1, Math.max(0, c[1])), 2.2),
    Math.pow(Math.min(1, Math.max(0, c[2])), 2.2),
  ];
}

// 樱桃内部多汁果肉与薄皮透射贴图：玛瑙红宝石果肉 + 细密放射果肉丝络 + 挤压态深酒红爆汁浓郁感
export function makeCherryTex(THREE, alt = false) {
  return bakeFruitTex(THREE, 512, alt ? 823 : 821, (dx, dy, dz) => {
    const rHoriz = Math.hypot(dx, dz);
    const az = Math.atan2(dx, dz);
    const up = sm01((dy + 1) * 0.5);

    // 放射状晶莹樱桃果肉纤维脉络
    const vein1 = 0.5 + 0.5 * Math.sin(az * 18 + Math.sin(dy * 10) * 1.3);
    const vein2 = 0.5 + 0.5 * Math.cos(dy * 20 - az * 9);
    const core = sm01(1 - rHoriz * 0.82);

    const deepGarnet = alt ? [112, 4, 26] : [136, 8, 34];
    const rubyFlesh = alt ? [168, 12, 44] : [192, 22, 56];
    const brightPulp = alt ? [196, 28, 62] : [218, 46, 78];

    let c = mix3(deepGarnet, rubyFlesh, 0.30 + 0.55 * up + 0.15 * vein1);
    c = mix3(c, brightPulp, (0.22 * core + 0.18 * vein2) * (alt ? 0.72 : 1.0));

    // 缝线处深红血丝线
    const seam = Math.exp(-(az * az) / 0.065) * sm01((dy + 0.80) / 0.35);
    c = mix3(c, [92, 3, 22], seam * 0.45);

    // 顶部果蒂小褐绿点
    const stemPit = sm01((dy - 0.93) / 0.06) * Math.exp(-(rHoriz * rHoriz) / 0.04);
    c = mix3(c, [76, 68, 34], stemPit * 0.68);
    return c;
  });
}

// 右樱桃未爆态高光玛瑙外皮贴图（融合薄壳玛瑙深红与 25% 透射内果肉，使左右两颗樱桃静态外观完全一致）
function makeTwinSkinTex(THREE) {
  let minY = Infinity;
  for (let k = 0; k <= 32; k++) {
    const th = (k / 32) * Math.PI;
    const p = cherryShape(0, Math.cos(th), Math.sin(th));
    if (p[1] < minY) minY = p[1];
  }
  return bakeFruitTex(THREE, 512, 829, (dx, dy, dz) => {
    const p = cherryShape(dx, dy, dz);
    const skin = evalCherrySkinSRGB(p[0], p[1] - minY, p[2]);
    // 叠加轻微半透明果肉红润透光
    const sun = sm01((dz * 0.6 + dy * 0.5 + 0.5) / 1.3);
    const pulp = [0.68 + 0.12 * sun, 0.055, 0.18];
    const c = mix3(skin, pulp, 0.18);
    return [c[0] * 255, c[1] * 255, c[2] * 255];
  });
}

// 樱桃小叶贴图：鲜亮翠绿叶片 + 清晰主叶脉 + 7 对弧形羽状侧脉 + 细微网脉与叶缘深绿过渡
function makeCherryLeafTex(THREE) {
  return createCanvasOrDataTex(THREE, 256, 857, (D, S, rnd) => {
    for (let py = 0; py < S; py++) {
      const v = 1 - (py + 0.5) / S; // 0 叶基 → 1 叶尖
      for (let px = 0; px < S; px++) {
        const u = (px + 0.5) / S; // 0..1，0.5 为主叶脉
        const side = Math.abs(u - 0.5) * 2; // 0 在中脉，1 在叶缘

        const baseGreen = [46, 134, 42];
        const freshGreen = [74, 172, 54];
        const edgeGreen = [34, 106, 32];
        const veinLight = [152, 216, 92];

        let c = mix3(baseGreen, freshGreen, sm01(0.25 + 0.65 * (1 - side) + 0.25 * (1 - v)));
        c = mix3(c, edgeGreen, sm01((side - 0.62) / 0.36) * 0.65);

        // 中央主叶脉（随叶尖渐细）
        const midWidth = 0.042 * (1 - 0.62 * v);
        const midVein = 1 - sm01(side / Math.max(0.008, midWidth));

        // 7 对向前弯曲的羽状侧脉
        const lateralPhase = v * 7.4 - Math.pow(side, 1.25) * 1.45;
        const distLat = Math.abs(lateralPhase - Math.round(lateralPhase));
        const latMask = sm01((side - 0.02) / 0.08) * sm01((0.95 - side) / 0.16) * sm01((0.96 - v) / 0.08);
        const latVein = (1 - sm01(distLat / 0.085)) * latMask * 0.72;

        // 细微网状三级叶脉
        const net = 0.5 + 0.5 * Math.sin(u * 62 + Math.sin(v * 48) * 1.8) * Math.cos(v * 58 - u * 44);
        const veinAmt = Math.min(1, midVein + latVein + net * 0.08);
        c = mix3(c, veinLight, veinAmt * 0.82);

        const n = 0.97 + 0.06 * rnd();
        const o = (py * S + px) * 4;
        D[o] = Math.min(255, Math.max(0, c[0] * n));
        D[o + 1] = Math.min(255, Math.max(0, c[1] * n));
        D[o + 2] = Math.min(255, Math.max(0, c[2] * n));
        D[o + 3] = 255;
      }
    }
  });
}

// 轻量二十面球细分（用于构建右樱桃未爆/已爆高精度网格）
function buildIcosphere(level) {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [
    -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0,
    0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t,
    t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1,
  ];
  let f = [
    0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
    1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
    3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
    4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
  ];
  for (let l = 0; l < level; l++) {
    const cache = new Map();
    const nf = [];
    const mid = (a, b) => {
      const k = a < b ? a * 1e6 + b : b * 1e6 + a;
      let m = cache.get(k);
      if (m === undefined) {
        m = v.length / 3;
        v.push(
          (v[a * 3] + v[b * 3]) * 0.5,
          (v[a * 3 + 1] + v[b * 3 + 1]) * 0.5,
          (v[a * 3 + 2] + v[b * 3 + 2]) * 0.5
        );
        cache.set(k, m);
      }
      return m;
    };
    for (let i = 0; i < f.length; i += 3) {
      const a = f[i], b = f[i + 1], c = f[i + 2];
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      nf.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    f = nf;
  }
  for (let i = 0; i < v.length; i += 3) {
    const l = Math.hypot(v[i], v[i + 1], v[i + 2]) || 1;
    v[i] /= l; v[i + 1] /= l; v[i + 2] /= l;
  }
  return { dirs: new Float32Array(v), tris: new Uint32Array(f) };
}

// 计算单颗樱桃落座桌面（y=0）时的 minY、质心与果蒂窝局部坐标
function computeCherryRestMetrics() {
  const { dirs } = buildIcosphere(3);
  const n = dirs.length / 3;
  let minY = Infinity;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    const p = cherryShape(dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]);
    if (p[1] < minY) minY = p[1];
    cy += p[1];
  }
  cy = cy / n - minY;
  const top = cherryShape(0, 1, 0);
  return {
    minY,
    restCY: cy,
    crownLocal: [top[0], top[1] - minY, top[2]],
  };
}

// 构建右樱桃未爆态圆润高光网格（尺寸、高度、方位投影 UV 与左樱桃完全一致）
function buildTwinIntactGeometry(THREE, minY) {
  const { dirs, tris } = buildIcosphere(4);
  const n = dirs.length / 3;
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const invTwoPi = 1 / (Math.PI * 2);

  for (let i = 0; i < n; i++) {
    const dx = dirs[i * 3], dy = dirs[i * 3 + 1], dz = dirs[i * 3 + 2];
    const p = cherryShape(dx, dy, dz);
    // 加上薄果皮厚度偏移，与左樱桃外层蜡壳半径严丝合缝
    pos[i * 3] = p[0] + dx * (CHERRY_SHELL_T * 0.85);
    pos[i * 3 + 1] = Math.max(0, p[1] - minY + dy * (CHERRY_SHELL_T * 0.85));
    pos[i * 3 + 2] = p[2] + dz * (CHERRY_SHELL_T * 0.85);

    const th = Math.acos(Math.max(-1, Math.min(1, dz)));
    const rl = Math.hypot(dx, dy);
    uv[i * 2] = 0.5 + (rl > 1e-5 ? dx / rl : 0) * th * invTwoPi;
    uv[i * 2 + 1] = 0.5 + (rl > 1e-5 ? dy / rl : 0) * th * invTwoPi;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(tris, 1));
  geo.computeVertexNormals();
  return geo;
}

// 构建右樱桃已爆态裂皮压扁残骸网格（压扁爆浆果肉芯 + 外翻翘起的 7 片玛瑙深红碎果皮）
function buildTwinBurstGeometry(THREE, minY) {
  const { dirs, tris } = buildIcosphere(3);
  const nCore = dirs.length / 3;
  const positions = [];
  const colors = [];
  const indices = [];

  const toLin = v => Math.pow(Math.min(1, Math.max(0, v)), 2.2);
  // 爆裂破口朝前上方（68° 俯视镜头一眼可见鲜红果肉断口与四散翘皮）
  const craterDir = [0.22, 0.66, 0.72];
  const cl = Math.hypot(craterDir[0], craterDir[1], craterDir[2]);
  craterDir[0] /= cl; craterDir[1] /= cl; craterDir[2] /= cl;

  // 1) 压扁爆裂的多汁果肉内核
  for (let i = 0; i < nCore; i++) {
    const dx = dirs[i * 3], dy = dirs[i * 3 + 1], dz = dirs[i * 3 + 2];
    const p = cherryShape(dx, dy, dz);
    const az = Math.atan2(dx, dz);
    const dotC = dx * craterDir[0] + dy * craterDir[1] + dz * craterDir[2];

    // 不规则撕裂火山口凹陷 + 四周压扁外摊鼓包
    const jag = 0.08 * Math.sin(az * 5 + 0.6) + 0.05 * Math.cos(az * 8 - 1.1);
    const inCrater = sm01((dotC - (0.36 + jag)) / 0.34);
    const rimBump = Math.exp(-Math.pow(dotC - (0.32 + jag), 2) / 0.035);
    const lobe = 1 + 0.06 * Math.sin(az * 4 + dy * 3);

    const spread = (1.18 + 0.08 * rimBump - 0.24 * inCrater) * lobe;
    const x = p[0] * spread;
    const z = p[2] * spread;
    let y = (p[1] - minY) * (0.58 + 0.09 * rimBump - 0.26 * inCrater);
    y = Math.max(0.004, y);
    positions.push(x, y, z);

    // 破口内露出晶莹鲜亮暗红果肉，边缘染深紫红汁液，底部残存少许深红暗皮
    const skinCol = evalCherrySkinSRGB(p[0], p[1] - minY, p[2]);
    const wetPulp = [0.66, 0.025, 0.14];
    const deepJuice = [0.38, 0.008, 0.075];
    const expose = sm01((dotC + 0.05 + jag * 0.6) / 0.42);
    let c = mix3(skinCol, deepJuice, expose * 0.85);
    c = mix3(c, wetPulp, inCrater * 0.92 + rimBump * 0.35);
    colors.push(toLin(c[0]), toLin(c[1]), toLin(c[2]));
  }
  for (let i = 0; i < tris.length; i++) indices.push(tris[i]);

  // 2) 7 片炸裂外翻的玛瑙深红薄果皮残骸，环绕在压扁果肉四周与桌面上
  const shardCount = 7;
  for (let s = 0; s < shardCount; s++) {
    const a0 = (s / shardCount) * Math.PI * 2 + 0.28;
    const halfSpan = 0.26 + (s % 2) * 0.05;
    const liftTilt = 0.24 + (s % 3) * 0.11;
    const baseV = positions.length / 3;
    const rows = 4, cols = 4;

    for (let r = 0; r <= rows; r++) {
      const vr = r / rows; // 0 根部贴果肉 → 1 碎片外翻尖端
      const widthScale = 1 - 0.55 * vr * vr;
      for (let c = 0; c <= cols; c++) {
        const uc = (c / cols - 0.5) * 2;
        const ang = a0 + uc * halfSpan * widthScale;
        const rad = 0.38 + vr * 0.27;
        const curlY = 0.03 + 0.19 * (1 - vr) * (0.5 + 0.5 * Math.cos(uc * 1.2)) + Math.sin(vr * Math.PI) * liftTilt * 0.42;
        const px = Math.sin(ang) * rad;
        const pz = Math.cos(ang) * rad;
        const py = Math.max(0.008, curlY * (0.62 + 0.25 * Math.cos(s * 1.7)));
        positions.push(px, py, pz);

        const sc = evalCherrySkinSRGB(px * 0.8, 0.25 + 0.4 * (1 - vr), pz * 0.8);
        colors.push(toLin(sc[0]), toLin(sc[1]), toLin(sc[2]));
      }
    }

    const stride = cols + 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i0 = baseV + r * stride + c;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 构建预分配无 GC 的 3D 弯曲细果梗管状网格
function createDynamicStemTubeGeo(THREE, tubularSegs = 18, radialSegs = 10) {
  const ringStride = radialSegs + 1;
  const vertCount = (tubularSegs + 1) * ringStride + 2; // +2 两端封口中心
  const pos = new Float32Array(vertCount * 3);
  const nrm = new Float32Array(vertCount * 3);
  const col = new Float32Array(vertCount * 3);
  const idx = [];

  const toLin = v => Math.pow(Math.min(1, Math.max(0, v)), 2.2);
  // 果梗色彩渐变：靠近樱桃凹窝处偏嫩黄翠绿，往上方果梗结渐变为温润带微褐木质感的鲜绿
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const lowGreen = [0.36, 0.66, 0.16];
    const midGreen = [0.27, 0.58, 0.14];
    const topOlive = [0.34, 0.50, 0.15];
    let c = mix3(lowGreen, midGreen, sm01(t / 0.65));
    c = mix3(c, topOlive, sm01((t - 0.68) / 0.32));
    const lr = toLin(c[0]), lg = toLin(c[1]), lb = toLin(c[2]);
    for (let j = 0; j <= radialSegs; j++) {
      const o = (i * ringStride + j) * 3;
      col[o] = lr; col[o + 1] = lg; col[o + 2] = lb;
    }
  }
  const cap0 = (tubularSegs + 1) * ringStride;
  const cap1 = cap0 + 1;
  col[cap0 * 3] = toLin(0.34); col[cap0 * 3 + 1] = toLin(0.62); col[cap0 * 3 + 2] = toLin(0.16);
  col[cap1 * 3] = toLin(0.34); col[cap1 * 3 + 1] = toLin(0.48); col[cap1 * 3 + 2] = toLin(0.15);

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = a + ringStride;
      const c = b + 1;
      const d = a + 1;
      idx.push(a, b, d, b, c, d);
    }
  }
  // 两端小封口
  for (let j = 0; j < radialSegs; j++) {
    idx.push(cap0, j + 1, j);
    const topBase = tubularSegs * ringStride;
    idx.push(cap1, topBase + j, topBase + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.userData = { tubularSegs, radialSegs };
  return geo;
}

// 原地更新三次贝塞尔果梗管道顶点与法线（零内存分配）
function updateStemTubeGeo(geo, p0, p1, p2, p3, r0 = 0.026, rMid = 0.019, r1 = 0.023) {
  const { tubularSegs, radialSegs } = geo.userData;
  const ringStride = radialSegs + 1;
  const P = geo.attributes.position.array;
  const N = geo.attributes.normal.array;

  let prevNx = 0, prevNy = 0, prevNz = 1;

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const it = 1 - t;
    const b0 = it * it * it;
    const b1 = 3 * it * it * t;
    const b2 = 3 * it * t * t;
    const b3 = t * t * t;

    const cx = b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0];
    const cy = b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1];
    const cz = b0 * p0[2] + b1 * p1[2] + b2 * p2[2] + b3 * p3[2];

    const d0 = 3 * it * it;
    const d1 = 6 * it * t;
    const d2 = 3 * t * t;
    let tx = d0 * (p1[0] - p0[0]) + d1 * (p2[0] - p1[0]) + d2 * (p3[0] - p2[0]);
    let ty = d0 * (p1[1] - p0[1]) + d1 * (p2[1] - p1[1]) + d2 * (p3[1] - p2[1]);
    let tz = d0 * (p1[2] - p0[2]) + d1 * (p2[2] - p1[2]) + d2 * (p3[2] - p2[2]);
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;

    // 平行输运法架，避免弯曲果梗扭麻花
    let nx = prevNx - tx * (prevNx * tx + prevNy * ty + prevNz * tz);
    let ny = prevNy - ty * (prevNx * tx + prevNy * ty + prevNz * tz);
    let nz = prevNz - tz * (prevNx * tx + prevNy * ty + prevNz * tz);
    let nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-4) {
      const rx = Math.abs(ty) < 0.9 ? 0 : 1;
      const ry = Math.abs(ty) < 0.9 ? 1 : 0;
      nx = ty * 0 - tz * ry;
      ny = tz * rx - tx * 0;
      nz = tx * ry - ty * rx;
      nl = Math.hypot(nx, ny, nz) || 1;
    }
    nx /= nl; ny /= nl; nz /= nl;
    prevNx = nx; prevNy = ny; prevNz = nz;

    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;

    // 两端果蒂托与果梗结处微粗、中段纤细柔韧
    const flare0 = Math.exp(-t * 14);
    const flare1 = Math.exp(-(1 - t) * 11);
    const rad = rMid + (r0 - rMid) * flare0 + (r1 - rMid) * flare1;

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const rnx = nx * ca + bx * sa;
      const rny = ny * ca + by * sa;
      const rnz = nz * ca + bz * sa;
      const o = (i * ringStride + j) * 3;
      P[o] = cx + rnx * rad;
      P[o + 1] = cy + rny * rad;
      P[o + 2] = cz + rnz * rad;
      N[o] = rnx;
      N[o + 1] = rny;
      N[o + 2] = rnz;
    }

    if (i === 0) {
      const c0 = (tubularSegs + 1) * ringStride * 3;
      P[c0] = cx; P[c0 + 1] = cy; P[c0 + 2] = cz;
      N[c0] = -tx; N[c0 + 1] = -ty; N[c0 + 2] = -tz;
    } else if (i === tubularSegs) {
      const c1 = ((tubularSegs + 1) * ringStride + 1) * 3;
      P[c1] = cx; P[c1 + 1] = cy; P[c1 + 2] = cz;
      N[c1] = tx; N[c1 + 1] = ty; N[c1 + 2] = tz;
    }
  }

  geo.attributes.position.needsUpdate = true;
  geo.attributes.normal.needsUpdate = true;
}

// 构建带清晰锯齿边缘、中脉微折与自然弧垂感的 3D 翠绿樱桃小叶几何体（原点在叶柄基部，沿 +X 伸展）
function buildCherryLeafBladeGeo(THREE) {
  const segL = 28; // 沿叶长细分（足以刻画 10~11 个精细锯齿！）
  const segW = 8;  // 沿叶宽细分（刻画中脉 V 形折槽与叶面微拱）
  const length = 0.66;
  const maxHalfW = 0.175;

  const pos = [];
  const uv = [];
  const idx = [];

  for (let i = 0; i <= segL; i++) {
    const v = i / segL; // 0 叶基 → 1 叶尖
    // 卵状披针形樱桃叶轮廓：基部圆润，中下部最宽，先端渐尖成尾尖
    const baseEnv = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.76)), 0.88) * (1 - 0.18 * v * v);
    // 樱桃叶标志性重锯齿叶缘（11 齿，朝向叶尖微斜的锐锯齿）
    const toothPhase = v * 11.0;
    const toothFrac = toothPhase - Math.floor(toothPhase);
    const sawTooth = (toothFrac < 0.72 ? toothFrac / 0.72 : (1 - toothFrac) / 0.28);
    const toothMask = sm01((v - 0.07) / 0.10) * sm01((0.94 - v) / 0.10);
    const halfW = maxHalfW * baseEnv * (1 + 0.115 * (sawTooth - 0.4) * toothMask);

    // 叶片纵向自然拱起并在叶尖优雅微垂微侧弯
    const archY = 0.065 * Math.sin(v * Math.PI * 0.88) - 0.085 * v * v;
    const sweepZ = 0.045 * v * v;

    for (let j = 0; j <= segW; j++) {
      const u = j / segW; // 0..1
      const s = (u - 0.5) * 2; // -1..+1
      const absS = Math.abs(s);

      // 中脉微凹成浅 V 字叶槽，两侧叶肉微鼓
      const vFoldY = 0.022 * absS - 0.010 * absS * absS;
      const x = 0.07 + v * length + 0.012 * sawTooth * toothMask * absS; // 锯齿微朝叶尖倾斜
      const y = archY + vFoldY;
      const z = s * halfW + sweepZ;

      pos.push(x, y, z);
      uv.push(u, 1 - v);
    }
  }

  const stride = segW + 1;
  for (let i = 0; i < segL; i++) {
    for (let j = 0; j < segW; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      idx.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function readVec3(p, fallback) {
  if (!p) return [fallback[0], fallback[1], fallback[2]];
  if (Array.isArray(p)) {
    return [
      Number.isFinite(p[0]) ? p[0] : fallback[0],
      Number.isFinite(p[1]) ? p[1] : fallback[1],
      Number.isFinite(p[2]) ? p[2] : fallback[2],
    ];
  }
  return [
    Number.isFinite(p.x) ? p.x : fallback[0],
    Number.isFinite(p.y) ? p.y : fallback[1],
    Number.isFinite(p.z) ? p.z : fallback[2],
  ];
}

// 禁用隐藏子网格的射线命中（Three.js r170 默认 intersectObject 不自动跳过 visible=false 子节点）
function makeVisibilityAwareRaycast(THREE, mesh, allowRaycast = true) {
  if (!allowRaycast) {
    mesh.raycast = () => {};
    return;
  }
  mesh.raycast = function raycastVisibleOnly(raycaster, intersects) {
    if (!this.visible) return;
    let p = this.parent;
    while (p) {
      if (!p.visible) return;
      p = p.parent;
    }
    THREE.Mesh.prototype.raycast.call(this, raycaster, intersects);
  };
}

// 构建双颗连梗系统供 index.html 驱动：
// - twinMesh：右樱桃（含未爆态圆润玛瑙樱桃网格 twinIntactMesh 与已爆态裂皮压扁残骸网格 twinBurstMesh）
// - stemGroup：3D 翠绿弯曲 Y 形果梗 + 果蒂小托盘 + 顶部木质果梗结 + 带锯齿叶脉的翠绿樱桃小叶
// - updateStem(leftCrownPos, rightCrownPos, droppedState, dt)：实时连接双果顶部，或两颗都爆后受重力翻滚掉落桌面
export function createCherryPairAddon(THREE) {
  const metrics = computeCherryRestMetrics();
  const defaultLeftCrown = [-CHERRY_PAIR_OFFSET, metrics.crownLocal[1], metrics.crownLocal[2]];
  const defaultRightCrown = [CHERRY_PAIR_OFFSET, metrics.crownLocal[1], metrics.crownLocal[2]];

  const group = new THREE.Group();
  group.name = 'cherryPairAddon';

  // ── 1. 右樱桃 twinMesh（默认中心位于 x = +0.56, y = 0, z = 0） ──
  const twinMesh = new THREE.Group();
  twinMesh.name = 'cherryTwinMesh';
  twinMesh.position.set(CHERRY_PAIR_OFFSET, 0, 0);

  const intactMat = new THREE.MeshPhysicalMaterial({
    map: makeTwinSkinTex(THREE),
    color: 0xffffff,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    sheen: 0.30,
    sheenColor: new THREE.Color(0xff99ad),
    sheenRoughness: 0.36,
    ior: 1.46,
    envMapIntensity: 1.38,
  });
  const twinIntactMesh = new THREE.Mesh(buildTwinIntactGeometry(THREE, metrics.minY), intactMat);
  twinIntactMesh.name = 'twinIntactMesh';
  twinIntactMesh.castShadow = true;
  twinIntactMesh.receiveShadow = true;
  twinIntactMesh.frustumCulled = false;
  makeVisibilityAwareRaycast(THREE, twinIntactMesh, true);

  const burstMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xffffff,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    sheen: 0.22,
    sheenColor: new THREE.Color(0xff758f),
    ior: 1.44,
    side: THREE.DoubleSide,
    envMapIntensity: 1.30,
  });
  const twinBurstMesh = new THREE.Mesh(buildTwinBurstGeometry(THREE, metrics.minY), burstMat);
  twinBurstMesh.name = 'twinBurstMesh';
  twinBurstMesh.visible = false;
  twinBurstMesh.castShadow = true;
  twinBurstMesh.receiveShadow = true;
  twinBurstMesh.frustumCulled = false;
  makeVisibilityAwareRaycast(THREE, twinBurstMesh, true);

  twinMesh.add(twinIntactMesh, twinBurstMesh);
  twinMesh.twinIntactMesh = twinIntactMesh;
  twinMesh.twinBurstMesh = twinBurstMesh;
  twinMesh.userData.twinIntactMesh = twinIntactMesh;
  twinMesh.userData.twinBurstMesh = twinBurstMesh;
  twinMesh.userData.pairOffset = CHERRY_PAIR_OFFSET;
  twinMesh.userData.crownLocal = new THREE.Vector3(...metrics.crownLocal);

  // ── 2. 3D 翠绿弯曲 Y 形果梗 + 果蒂盘 + 顶部果梗结 + 锯齿叶脉樱桃小叶 stemGroup ──
  const stemGroup = new THREE.Group();
  stemGroup.name = 'cherryStemGroup';
  stemGroup.rotation.order = 'YXZ';

  const stemMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xffffff,
    roughness: 0.36,
    clearcoat: 0.42,
    clearcoatRoughness: 0.28,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xc5e898),
  });

  const leftBranchGeo = createDynamicStemTubeGeo(THREE, 18, 10);
  const rightBranchGeo = createDynamicStemTubeGeo(THREE, 18, 10);
  const leftBranchMesh = new THREE.Mesh(leftBranchGeo, stemMat);
  const rightBranchMesh = new THREE.Mesh(rightBranchGeo, stemMat);
  for (const bm of [leftBranchMesh, rightBranchMesh]) {
    bm.castShadow = true;
    bm.receiveShadow = true;
    bm.frustumCulled = false;
    makeVisibilityAwareRaycast(THREE, bm, false);
  }

  // 两颗樱桃果蒂窝处的小翠绿果蒂托盘（receptacle disc）
  const recepMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c9c28,
    roughness: 0.42,
    clearcoat: 0.32,
  });
  const recepGeo = new THREE.CylinderGeometry(0.024, 0.052, 0.032, 12);
  const leftReceptacle = new THREE.Mesh(recepGeo, recepMat);
  const rightReceptacle = new THREE.Mesh(recepGeo, recepMat);
  for (const rm of [leftReceptacle, rightReceptacle]) {
    rm.castShadow = true;
    makeVisibilityAwareRaycast(THREE, rm, false);
  }

  // 上方汇聚处的木质翠绿果梗结（peduncle knot + 短主柄残段 + 褐色离层环）
  const knotGroup = new THREE.Group();
  const knotMat = new THREE.MeshPhysicalMaterial({
    color: 0x5e7d24,
    roughness: 0.55,
    clearcoat: 0.18,
  });
  const woodyTipMat = new THREE.MeshPhysicalMaterial({
    color: 0x7d6234,
    roughness: 0.72,
  });
  const knotBulb = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), knotMat);
  knotBulb.scale.set(1.12, 0.95, 1.0);
  const upperSpur = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.033, 0.19, 10).translate(0, 0.095, 0),
    knotMat
  );
  upperSpur.rotation.set(-0.22, 0, -0.18);
  const spurScar = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.027, 0.022, 10), woodyTipMat);
  spurScar.position.set(0.034, 0.185, -0.040);
  spurScar.rotation.copy(upperSpur.rotation);
  knotGroup.add(knotBulb, upperSpur, spurScar);
  for (const km of [knotBulb, upperSpur, spurScar]) {
    km.castShadow = true;
    makeVisibilityAwareRaycast(THREE, km, false);
  }

  // 一片带叶脉与锯齿边的 3D 翠绿樱桃小叶（从果梗结优雅斜伸而出，俯视清晰可见且不遮挡双果捏取）
  const leafAnchor = new THREE.Group();
  const petioleMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.018, 0.095, 8).rotateZ(-Math.PI * 0.5).translate(0.042, 0, 0),
    recepMat
  );
  petioleMesh.castShadow = true;
  makeVisibilityAwareRaycast(THREE, petioleMesh, false);

  const leafMat = new THREE.MeshPhysicalMaterial({
    map: makeCherryLeafTex(THREE),
    color: 0xffffff,
    roughness: 0.32,
    clearcoat: 0.48,
    clearcoatRoughness: 0.24,
    sheen: 0.30,
    sheenColor: new THREE.Color(0xd8f7a8),
    side: THREE.DoubleSide,
  });
  const leafMesh = new THREE.Mesh(buildCherryLeafBladeGeo(THREE), leafMat);
  leafMesh.name = 'cherryLeafMesh';
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;
  leafMesh.frustumCulled = false;
  makeVisibilityAwareRaycast(THREE, leafMesh, false);

  leafAnchor.add(petioleMesh, leafMesh);
  // 叶片斜向右上后方展开并微微侧倾，在 68° 俯视镜头下完整展现锯齿轮廓与羽状叶脉
  leafAnchor.rotation.set(0.32, 0.36, 0.18);
  knotGroup.add(leafAnchor);

  stemGroup.add(leftBranchMesh, rightBranchMesh, leftReceptacle, rightReceptacle, knotGroup);
  group.add(twinMesh, stemGroup);

  // ── 3. 果梗实时联动与双爆重力翻滚掉落状态机 ──
  const drop = {
    active: false,
    settled: false,
    lastTimeMs: 0,
    elapsed: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    wx: 0,
    wy: 0,
    wz: 0,
    // 局部特征包围点（用于桌面精确防穿模碰撞）
    localPts: [
      [-0.56, -0.52, 0],
      [0.56, -0.52, 0],
      [0.04, 0.52, -0.14],
      [0.08, 0.71, -0.18],
      [0.64, 0.55, -0.34],
      [0.36, 0.58, -0.10],
    ],
  };

  const _upAxis = new THREE.Vector3(0, 1, 0);
  const _tmpTan = new THREE.Vector3();
  const _tmpPt = new THREE.Vector3();

  function buildConnectedStemLocal(L, R) {
    const mx = (L[0] + R[0]) * 0.5;
    const my = (L[1] + R[1]) * 0.5;
    const mz = (L[2] + R[2]) * 0.5;
    const span = Math.hypot(R[0] - L[0], R[1] - L[1], R[2] - L[2]);

    // 真实樱桃双梗不可无限拉长：两果被拉开时拱高自然降低，合拢时拱起优雅弧度
    const naturalLeg = 1.24;
    const archH = Math.max(0.42, Math.sqrt(Math.max(0.18, naturalLeg * naturalLeg - Math.pow(span * 0.52, 2))));
    const jx = mx + 0.035;
    const jy = Math.max(L[1], R[1]) + archH;
    const jz = mz - 0.14; // 微向 -Z 倾，让 68° 俯视镜头看清立体 Y 形双拱

    // stemGroup 原点放在整根 Y 梗的几何质心附近，便于掉落时围绕自身质心自然翻滚！
    const pivotX = (mx + jx) * 0.5;
    const pivotY = (my + jy) * 0.5;
    const pivotZ = (mz + jz) * 0.5;
    stemGroup.position.set(pivotX, pivotY, pivotZ);
    stemGroup.rotation.set(0, 0, 0);

    const l0 = [L[0] - pivotX, L[1] - pivotY, L[2] - pivotZ];
    const r0 = [R[0] - pivotX, R[1] - pivotY, R[2] - pivotZ];
    const jLocal = [jx - pivotX, jy - pivotY, jz - pivotZ];

    // 左支梗控制点：从果蒂窝微向外上方弯出，再柔顺汇入果梗结
    const lp1 = [
      l0[0] - 0.08,
      l0[1] + archH * 0.38,
      l0[2] + 0.04,
    ];
    const lp2 = [
      jLocal[0] + (l0[0] - jLocal[0]) * 0.34 - 0.03,
      jLocal[1] - archH * 0.20,
      jLocal[2] + 0.05,
    ];

    // 右支梗控制点：对称微带自然弯曲
    const rp1 = [
      r0[0] + 0.08,
      r0[1] + archH * 0.38,
      r0[2] + 0.04,
    ];
    const rp2 = [
      jLocal[0] + (r0[0] - jLocal[0]) * 0.34 + 0.03,
      jLocal[1] - archH * 0.20,
      jLocal[2] + 0.05,
    ];

    updateStemTubeGeo(leftBranchGeo, l0, lp1, lp2, jLocal, 0.027, 0.0185, 0.023);
    updateStemTubeGeo(rightBranchGeo, r0, rp1, rp2, jLocal, 0.027, 0.0185, 0.023);

    leftReceptacle.position.set(l0[0], l0[1] + 0.006, l0[2]);
    _tmpTan.set(lp1[0] - l0[0], lp1[1] - l0[1], lp1[2] - l0[2]).normalize();
    leftReceptacle.quaternion.setFromUnitVectors(_upAxis, _tmpTan);

    rightReceptacle.position.set(r0[0], r0[1] + 0.006, r0[2]);
    _tmpTan.set(rp1[0] - r0[0], rp1[1] - r0[1], rp1[2] - r0[2]).normalize();
    rightReceptacle.quaternion.setFromUnitVectors(_upAxis, _tmpTan);

    knotGroup.position.set(jLocal[0], jLocal[1], jLocal[2]);

    // 记录当前局部包络特征点供掉落碰撞桌面使用
    drop.localPts[0] = l0;
    drop.localPts[1] = r0;
    drop.localPts[2] = jLocal;
    drop.localPts[3] = [jLocal[0] + 0.04, jLocal[1] + 0.19, jLocal[2] - 0.04];
    drop.localPts[4] = [jLocal[0] + 0.62, jLocal[1] + 0.02, jLocal[2] - 0.22];
    drop.localPts[5] = [jLocal[0] + 0.34, jLocal[1] + 0.08, jLocal[2] + 0.14];
  }

  function stepDroppedStem(dt) {
    if (drop.settled) return;
    drop.elapsed += dt;
    drop.vy -= 11.8 * dt;
    stemGroup.position.x += drop.vx * dt;
    stemGroup.position.y += drop.vy * dt;
    stemGroup.position.z += drop.vz * dt;

    // 翻滚并逐步趋向平躺在托盘桌面上的姿态（rotation.x -> ~1.46 rad 侧卧平铺）
    stemGroup.rotation.x += drop.wx * dt;
    stemGroup.rotation.y += drop.wy * dt;
    stemGroup.rotation.z += drop.wz * dt;

    // 让梗在落地过程中顺势倒平在桌面上（YXZ 顺序下：x=pitch 平铺桌面，z=roll 双支梗齐平，y=yaw 桌面水平朝向）
    const targetPitch = 1.48;
    if (stemGroup.position.y < 0.85 || drop.elapsed > 0.30) {
      const flattenK = 1 - Math.exp(-9.5 * dt);
      stemGroup.rotation.x += (targetPitch - stemGroup.rotation.x) * flattenK;
      stemGroup.rotation.z *= Math.exp(-8.5 * dt);
    }

    // 计算旋转后所有特征端点的最低世界高度，确保绿梗和小叶稳稳躺在托盘表面（y >= 0.018）绝不穿模
    stemGroup.updateMatrix();
    const e = stemGroup.matrix.elements;
    let minWorldY = Infinity;
    for (let i = 0; i < drop.localPts.length; i++) {
      const p = drop.localPts[i];
      _tmpPt.set(p[0], p[1], p[2]);
      const wy = e[1] * _tmpPt.x + e[5] * _tmpPt.y + e[9] * _tmpPt.z + stemGroup.position.y;
      if (wy < minWorldY) minWorldY = wy;
    }

    const floorY = 0.018;
    if (minWorldY < floorY) {
      stemGroup.position.y += (floorY - minWorldY);
      if (drop.vy < 0) {
        drop.vy = -drop.vy * 0.18;
      }
      drop.vx *= 0.62;
      drop.vz *= 0.62;
      drop.wx *= 0.40;
      drop.wy *= 0.60;
      drop.wz *= 0.35;

      // 触桌后桌面法向力矩加速把翘起的一端压平到桌面
      const settleK = 1 - Math.exp(-14 * dt);
      stemGroup.rotation.x += (targetPitch - stemGroup.rotation.x) * settleK;
      stemGroup.rotation.z *= Math.exp(-14 * dt);

      // 托盘边界约束，防止滚出托盘外
      const rTray = Math.hypot(stemGroup.position.x, stemGroup.position.z);
      if (rTray > 1.75) {
        const k = 1.75 / rTray;
        stemGroup.position.x *= k;
        stemGroup.position.z *= k;
      }

      const flatEnough = Math.abs(stemGroup.rotation.x - targetPitch) < 0.05 && Math.abs(stemGroup.rotation.z) < 0.05;
      if (flatEnough && Math.abs(drop.vy) < 0.06 && Math.hypot(drop.vx, drop.vz) < 0.04 && drop.elapsed > 0.45) {
        drop.vy = 0;
        drop.vx = 0;
        drop.vz = 0;
        drop.wx = drop.wy = drop.wz = 0;
        drop.settled = true;
      }
    }
  }

  function updateStem(leftCrownPos, rightCrownPos, droppedState = false, dtArg) {
    const isObj = droppedState !== null && typeof droppedState === 'object';
    const isDropped = isObj
      ? !!(droppedState.dropped ?? droppedState.stemDropped ?? droppedState.active)
      : !!droppedState;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let dt = isObj && Number.isFinite(droppedState.dt) ? droppedState.dt : dtArg;
    if (!Number.isFinite(dt) || dt < 0) {
      dt = drop.lastTimeMs > 0 ? Math.min(0.05, Math.max(1 / 120, (nowMs - drop.lastTimeMs) / 1000)) : 1 / 60;
    } else {
      dt = Math.min(0.08, dt);
    }
    drop.lastTimeMs = nowMs;

    const L = readVec3(leftCrownPos, defaultLeftCrown);
    const R = readVec3(rightCrownPos, defaultRightCrown);

    if (!isDropped) {
      drop.active = false;
      drop.settled = false;
      drop.elapsed = 0;
      buildConnectedStemLocal(L, R);
      return {
        dropped: false,
        settled: false,
        position: { x: stemGroup.position.x, y: stemGroup.position.y, z: stemGroup.position.z },
      };
    }

    if (!drop.active) {
      // 刚触发双爆掉梗瞬间：先以最后一次双果位置定格梗形（两支梗微回弹放松），赋予脱离弹跳与翻滚初速度
      const midX = (L[0] + R[0]) * 0.5;
      const relaxL = [midX + (L[0] - midX) * 0.92, L[1], L[2]];
      const relaxR = [midX + (R[0] - midX) * 0.92, R[1], R[2]];
      buildConnectedStemLocal(relaxL, relaxR);

      drop.active = true;
      drop.settled = false;
      drop.elapsed = 0;
      drop.vx = 0.24;
      drop.vy = 0.32;
      drop.vz = 0.36;
      drop.wx = 2.95;
      drop.wy = -1.35;
      drop.wz = 1.15;
    }

    if (dt > 0) stepDroppedStem(dt);
    return {
      dropped: true,
      settled: drop.settled,
      position: { x: stemGroup.position.x, y: stemGroup.position.y, z: stemGroup.position.z },
    };
  }

  function setTwinBurst(isBurst, dir) {
    const b = !!isBurst;
    twinIntactMesh.visible = !b;
    twinBurstMesh.visible = b;
    if (b && dir && Number.isFinite(dir.x) && Number.isFinite(dir.z)) {
      const ang = Math.atan2(dir.x, dir.z);
      twinBurstMesh.rotation.y = ang;
    } else if (!b) {
      twinBurstMesh.rotation.set(0, 0, 0);
      twinMesh.scale.set(1, 1, 1);
    }
  }

  function reset() {
    twinMesh.visible = true;
    twinMesh.position.set(CHERRY_PAIR_OFFSET, 0, 0);
    twinMesh.rotation.set(0, 0, 0);
    twinMesh.scale.set(1, 1, 1);
    setTwinBurst(false);
    stemGroup.visible = true;
    drop.active = false;
    drop.settled = false;
    drop.lastTimeMs = 0;
    updateStem(defaultLeftCrown, defaultRightCrown, false, 0);
  }

  function dispose() {
    const geos = new Set();
    const mats = new Set();
    const texs = new Set();
    for (const root of [twinMesh, stemGroup, group]) {
      root.traverse(obj => {
        if (obj.geometry) geos.add(obj.geometry);
        const matList = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
        for (const m of matList) {
          mats.add(m);
          if (m.map) texs.add(m.map);
        }
      });
    }
    for (const g of geos) g.dispose?.();
    for (const t of texs) t.dispose?.();
    for (const m of mats) m.dispose?.();
  }

  // 初始化默认连接姿态
  updateStem(defaultLeftCrown, defaultRightCrown, false, 0);

  stemGroup.updateStem = updateStem;
  stemGroup.userData.updateStem = updateStem;

  return {
    group,
    twinMesh,
    twinIntactMesh,
    twinBurstMesh,
    stemGroup,
    leafMesh,
    pairOffset: CHERRY_PAIR_OFFSET,
    restCY: metrics.restCY,
    crownLocal: new THREE.Vector3(...metrics.crownLocal),
    updateStem,
    setTwinBurst,
    reset,
    dispose,
  };
}

export function createCherryToy(THREE) {
  return {
    isFruit: true,
    label: '樱桃',
    shape: cherryShape,
    face: alt => makeCherryTex(THREE, alt),
    size: CHERRY_SIZE,
    defaultSoftness: 74,
    cherryPair: true,
    pairOffset: CHERRY_PAIR_OFFSET,
    cherryAddon: (T = THREE) => createCherryPairAddon(T),
    // 玛瑙深红薄脆果皮：一捏即爆裂成几片深红亮皮并喷出暗红樱桃汁
    wax: true,
    waxSeeds: cherrySeeds,
    shellT: CHERRY_SHELL_T,
    shellColor: 0xffffff,
    shellGrad: cherryShellGrad,
    clear: 0.25,
    crackAt: 0.10,
    shatterAt: 0.24,
    radial: true,
    glass: 0.90,
    shine: 1.55,
    sound: 'gel',
    tint: [0.68, 0.04, 0.18],
    look: {
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      sheen: 0.28,
      sheenColor: new THREE.Color(0xff99ad),
      sheenRoughness: 0.35,
      transmission: 0.22,
      thickness: 0.45,
      ior: 1.45,
    },
    burstMode: 'always',
    burstGrabThreshold: 0.52,
    burstMinForce: 0.52,
    burstHoldMs: 200,
    burstAllowPinch: true,
    burstPinchMinForce: 0.52,
    burstPinchHoldMs: 180,
    juice: {
      fluid: 'water',
      color: 0x9e0028,
      atten: 0x590014,
      stain: [0.62, 0.02, 0.16],
    },
  };
}
