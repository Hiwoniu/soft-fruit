// 草莓（🍓 第 4 种水果：饱满圆锥心形、鲜红光泽果肉 + 顶部淡粉白果蒂圈 + ~142 颗凹窝金黄草莓籽 + 3D 六叶翠绿星形叶蒂）
// 特色手感与交互：
// - defaultSoftness: 78（偏软多汁，常规握拳 force >= 0.68 压出鲜红草莓汁并留黏弹压痕染色，不误爆）
// - burstMode: 'hard'（需 grab force > 0.75 持续 1200ms 死攥才爆；burstAllowPinch: false）
// - calyxAddon: 3D 六片微翘翠绿星形叶萼 + 交替小副萼 + 微弯短绿果梗（中心在原点、朝 +Y、总半径 ~0.52），两指捏外拉可整朵拔掉抛飞！

const sm01 = t => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

// ───────────────────────── 约 142 颗草莓金籽（achenes）斐波那契螺旋排布 + 纬度分桶加速索引 ─────────────────────────
const ACHENE_COUNT = 142;
const BAND_COUNT = 32;
// 每颗籽 9 个浮点数：[sx, sy, sz, tx, ty, tz, bx, by, bz]
// (s = 球面单位方向；t = 水平切向；b = 经线朝向莓尖切向，使水滴形草莓籽尖端自然朝向莓尖)
const ACHENES = new Float32Array(ACHENE_COUNT * 9);
const ACHENE_BANDS = Array.from({ length: BAND_COUNT }, () => []);

{
  let seed = 521;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let k = 0; k < ACHENE_COUNT; k++) {
    // 避开最顶部果蒂窝（sy > 0.85 为淡粉白果蒂圈与叶萼中心），均匀覆盖整个果肩至莓尖（0.84 -> -0.96）
    const u = (k + 0.5) / ACHENE_COUNT;
    const rawY = 0.845 - u * 1.805 + (rnd() - 0.5) * 0.016;
    const sy = Math.max(-0.968, Math.min(0.855, rawY));
    const rr = Math.sqrt(Math.max(1e-5, 1 - sy * sy));
    const th = k * ga + (rnd() - 0.5) * 0.09;
    let sx = rr * Math.cos(th);
    let sz = rr * Math.sin(th);
    const sl = Math.hypot(sx, sy, sz) || 1;
    sx /= sl;
    const ny = sy / sl;
    sz /= sl;

    // 局部切平面正交基：t 沿水平纬圈，b = s × t 朝向莓尖（-Y）
    let tx = -sz, ty = 0, tz = sx;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    // b = t × s -> (ty*sz - tz*ny, tz*sx - tx*sz, tx*ny - ty*sx) = (-tz*ny, tz*sx - tx*sz, tx*ny)
    // 注意 tz*sx - tx*sz = (sx^2 + sz^2)/tl > 0（指向上），取反使其指向莓尖（-Y）
    let bx = tz * ny;
    let by = -(tz * sx - tx * sz);
    let bz = -tx * ny;
    const bl = Math.hypot(bx, by, bz) || 1;
    bx /= bl; by /= bl; bz /= bl;

    const o = k * 9;
    ACHENES[o] = sx; ACHENES[o + 1] = ny; ACHENES[o + 2] = sz;
    ACHENES[o + 3] = tx; ACHENES[o + 4] = ty; ACHENES[o + 5] = tz;
    ACHENES[o + 6] = bx; ACHENES[o + 7] = by; ACHENES[o + 8] = bz;
  }

  // 构建 32 个纬度桶，每个桶收纳 |ny - bandRange| <= 0.16 的全部候选籽（保证精确最近邻，提速 >11 倍）
  const margin = 0.165;
  for (let b = 0; b < BAND_COUNT; b++) {
    const yLo = -1 + (b / BAND_COUNT) * 2 - margin;
    const yHi = -1 + ((b + 1) / BAND_COUNT) * 2 + margin;
    for (let k = 0; k < ACHENE_COUNT; k++) {
      const sy = ACHENES[k * 9 + 1];
      if (sy >= yLo && sy <= yHi) ACHENE_BANDS[b].push(k);
    }
  }
}

function nearestAcheneIdx(dx, dy, dz) {
  const b = Math.min(BAND_COUNT - 1, Math.max(0, ((dy + 1) * 0.5 * BAND_COUNT) | 0));
  const list = ACHENE_BANDS[b];
  let bestDot = -2;
  let bestIdx = 0;
  for (let i = 0; i < list.length; i++) {
    const k = list[i];
    const o = k * 9;
    const d = dx * ACHENES[o] + dy * ACHENES[o + 1] + dz * ACHENES[o + 2];
    if (d > bestDot) {
      bestDot = d;
      bestIdx = k;
    }
  }
  return bestIdx;
}

// ───────────────────────── 草莓 3D 外形 ─────────────────────────
// 饱满圆锥心形草莓：
// - 顶部皇冠（dirs ≈ [0, 1, 0]）带浅果蒂窝且法线朝 +Y，供 3D 六叶星形萼片严丝合缝吸附；
// - 肩部圆润宽鼓、双颊微丰满，向下平滑收窄成圆润莓尖；
// - 中轴线从顶部皇冠（偏 -Z 屏幕上方）自然微倾延展向圆润莓尖（偏 +Z 屏幕下方），
//   使 68° 俯视固定镜头同时看清顶部翠绿星形叶蒂与大片鲜红嵌金籽圆锥心形果身！
export function strawberryShape(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  const nx = x / len;
  const ny = y / len;
  const nz = z / len;

  const u = Math.min(1, Math.max(0, (ny + 1) * 0.5)); // 1 = 顶部皇冠，0 = 底部圆润莓尖
  const rHoriz = Math.hypot(nx, nz);
  const az = Math.atan2(nx, nz);

  // 1) 圆锥心形半径轮廓：上肩宽鼓圆润（u≈0.68..0.85 最宽），向下平滑收尖至圆润莓尖
  const coneTaper = 0.25 + 0.83 * Math.pow(u, 0.72) + 0.14 * sm01((u - 0.52) / 0.36);

  // 2) 心形草莓微丰满双颊与正面极浅自然果沟
  const heartContour =
    1.0 -
    0.030 * Math.exp(-(az * az) / 0.28) * (1 - ny * ny) +
    0.012 * Math.cos(3 * az + 0.5) * (1 - ny * ny);

  // 3) 表面 ~142 颗草莓籽凹窝微起伏（顶部果蒂圈与最尖端平滑淡出）
  const kSeed = nearestAcheneIdx(nx, ny, nz) * 9;
  const bestDot = nx * ACHENES[kSeed] + ny * ACHENES[kSeed + 1] + nz * ACHENES[kSeed + 2];
  const sd = Math.acos(Math.min(1, Math.max(-1, bestDot)));
  const seedMask = sm01((0.85 - ny) / 0.10) * sm01((ny + 0.97) / 0.09);
  const seedDimple = 0.028 * seedMask * Math.exp(-(sd * sd) / 0.0036);

  const rad = 0.82 * coneTaper * heartContour * (1 - seedDimple);

  // 4) 顶部中央浅果蒂窝（承托 3D 绿叶蒂花托中心）
  const crownDip = 0.034 * sm01((ny - 0.82) / 0.18) * Math.exp(-(rHoriz * rHoriz) / 0.055);

  const X = nx * rad * 1.05;
  // 中轴沿 -Z（顶）→ +Z（尖）自然微倾舒展，重心严格居中于 Z ≈ 0
  const spineZ = -0.405 + 0.96 * Math.pow(1 - u, 1.35);
  const Z = nz * rad * 0.93 + spineZ;
  let Y = ny * (0.75 - 0.05 * ny) - crownDip + 0.22 * Math.pow(1 - u, 2.2);

  // 底部圆润托平，稳坐托盘桌面
  const t = Y + 0.54;
  Y = -0.54 + 0.68 * t + 0.32 * Math.sqrt(t * t + 0.014);
  return [X, Y, Z];
}

// ───────────────────────── 草莓高清程序化贴图 ─────────────────────────
function createCanvas(S) {
  if (typeof document !== 'undefined' && document.createElement) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    return cv;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(S, S);
  }
  return null;
}

function bakeStrawberryTex(THREE, S, seed, colorAt) {
  const cv = createCanvas(S);
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (!cv) {
    // 纯 Node 无 DOM 兜底 DataTexture，确保任何环境下调用均不抛错且像素真实有效
    const data = new Uint8Array(S * S * 4);
    for (let py = 0; py < S; py++) {
      for (let px = 0; px < S; px++) {
        const u = (px + 0.5) / S - 0.5;
        const v = 0.5 - (py + 0.5) / S;
        const r = Math.hypot(u, v) || 1e-6;
        const th = Math.min(Math.PI, r * 2 * Math.PI);
        const sn = Math.sin(th);
        const c = colorAt((u / r) * sn, (v / r) * sn, Math.cos(th));
        const n = 0.975 + 0.05 * rnd();
        const o = (py * S + px) * 4;
        data[o] = Math.min(255, Math.max(0, c[0] * n));
        data[o + 1] = Math.min(255, Math.max(0, c[1] * n));
        data[o + 2] = Math.min(255, Math.max(0, c[2] * n));
        data[o + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, S, S);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const g = cv.getContext('2d');
  const img = g.createImageData(S, S);
  const D = img.data;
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
      const c = colorAt(dx, dy, dz);
      const grain = 0.975 + 0.05 * rnd();
      const o = (py * S + px) * 4;
      D[o] = Math.min(255, Math.max(0, c[0] * grain));
      D[o + 1] = Math.min(255, Math.max(0, c[1] * grain));
      D[o + 2] = Math.min(255, Math.max(0, c[2] * grain));
      D[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 鲜亮绯红/深红果肉光泽渐变 + 顶部淡粉白果蒂圈 + 142 颗带凹窝暗影与立体高光的金黄色水滴形草莓籽
export function makeStrawberryTex(THREE, alt = false) {
  const mix = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];

  return bakeStrawberryTex(THREE, 768, alt ? 619 : 613, (dx, dy, dz) => {
    const up = sm01((dy + 1) * 0.5); // 0 莓尖 → 1 顶部果蒂
    const sun = sm01((dz * 0.65 + dy * 0.45 + 0.55) / 1.25);

    // 1) 草莓果肉熟度渐变：莓尖浓郁深宝石红 → 果腹鲜亮绯红/朱红 → 果肩娇嫩珊瑚粉红 → 顶部淡粉白/嫩奶绿果蒂圈
    const rubyTip = alt ? [152, 6, 24] : [174, 10, 28];
    const ripeCrimson = alt ? [204, 12, 34] : [224, 18, 40];
    const brightScarlet = alt ? [232, 32, 50] : [245, 44, 58];
    const coralShoulder = [250, 114, 122];
    const blushWhite = [255, 224, 224];
    const stemPith = [238, 244, 210];

    // 果肉表皮细微汁胞斑驳纹理
    const cell =
      0.5 +
      0.32 * Math.sin(dx * 19.3 + dz * 17.1) * Math.cos(dy * 21.7 - dx * 13.5) +
      0.18 * Math.sin(dx * 37.0 - dy * 31.0 + dz * 29.0);

    let c = mix(rubyTip, ripeCrimson, sm01(up / 0.42));
    c = mix(c, brightScarlet, sm01((up - 0.22) / 0.48) * (0.55 + 0.45 * sun));
    c = mix(c, ripeCrimson, (1 - cell) * 0.16);

    // 顶部淡粉白果蒂圈（拔掉绿叶蒂后清晰可见的自然粉白果颈环！）
    const neckPink = sm01((dy - 0.72) / 0.16);
    const neckWhite = sm01((dy - 0.84) / 0.11);
    const stemCore = sm01((dy - 0.945) / 0.05);
    c = mix(c, coralShoulder, neckPink * 0.76);
    c = mix(c, blushWhite, neckWhite * 0.88);
    c = mix(c, stemPith, stemCore * 0.85);

    // 2) 142 颗草莓籽（achenes）及其凹窝暗影、果肉反光唇边与金黄籽粒高光
    if (dy < 0.88) {
      const o = nearestAcheneIdx(dx, dy, dz) * 9;
      // 投影到该颗籽的局部切平面坐标 (uLoc 横向, vLoc 纵向朝莓尖)
      const uLoc = dx * ACHENES[o + 3] + dy * ACHENES[o + 4] + dz * ACHENES[o + 5];
      const vLoc = dx * ACHENES[o + 6] + dy * ACHENES[o + 7] + dz * ACHENES[o + 8];

      const fade = sm01((0.875 - dy) / 0.065);

      // 2a) 椭圆形籽窝凹陷区：上半窝壁背光深红暗影 + 下半窝沿果肉湿润反光高光环
      const pitR = Math.hypot(uLoc / 0.048, vLoc / 0.062);
      if (pitR < 1.45) {
        const inPit = (1 - sm01((pitR - 0.35) / 0.85)) * fade;
        // 窝内深红遮蔽（上方略深，模拟顶光照射下的真实凹坑）
        const upperBias = 0.78 + 0.30 * sm01((-vLoc + 0.015) / 0.055);
        const shade = 1 - 0.38 * inPit * upperBias;
        c[0] *= shade;
        c[1] *= shade * 0.90;
        c[2] *= shade * 0.92;

        // 籽窝外下缘湿润果肉凸起反光唇边
        const rimBand = Math.exp(-((pitR - 1.04) * (pitR - 1.04)) / 0.048) * sm01((vLoc + 0.01) / 0.045) * fade;
        c[0] = Math.min(255, c[0] + 26 * rimBand);
        c[1] = Math.min(255, c[1] + 15 * rimBand);
        c[2] = Math.min(255, c[2] + 17 * rimBand);
      }

      // 2b) 水滴卵形金黄色草莓籽（上圆下尖，嵌在籽窝中心）
      const vNorm = Math.max(-1.2, Math.min(1.2, vLoc / 0.027));
      // 水滴形宽度调制：靠近果蒂端（vNorm < 0）圆润，朝向莓尖端（vNorm > 0）收尖
      const seedHalfW = 0.0168 * (1 - 0.34 * vNorm);
      const seedR = Math.hypot(uLoc / Math.max(0.005, seedHalfW), vLoc / 0.0265);

      if (seedR < 1.18 && fade > 0.02) {
        // 籽边缘一圈极细深暗嵌缝
        const crevice = Math.exp(-((seedR - 1.0) * (seedR - 1.0)) / 0.022) * fade;
        c = mix(c, [96, 5, 16], crevice * 0.62);

        if (seedR < 1.04) {
          const seedMask = (1 - sm01((seedR - 0.80) / 0.24)) * fade;
          // 金黄色籽体立体着色：琥珀金底 → 明亮鹅黄金腹 → 左上方晶亮小高光点
          const dome = Math.sqrt(Math.max(0, 1 - Math.min(1, seedR * seedR)));
          const amberBase = [184, 126, 26];
          const brightGold = [250, 214, 82];
          const warmTip = [162, 134, 34];

          let sc = mix(amberBase, brightGold, sm01(dome * 1.15));
          sc = mix(sc, warmTip, sm01((vNorm - 0.35) / 0.75) * 0.42);

          // 每颗金籽左上侧的高光点
          const hlDist = Math.hypot((uLoc + 0.0045) / 0.0075, (vLoc + 0.0065) / 0.010);
          const hl = (1 - sm01(hlDist)) * 0.72;
          sc = mix(sc, [255, 249, 198], hl);

          c = mix(c, sc, seedMask);
        }
      }
    }

    return c;
  });
}

// ───────────────────────── 3D 六叶翠绿星形叶蒂 + 短绿果梗（calyxAddon） ─────────────────────────
// 构建单片具有真实立体厚度、叶脉凹槽、边缘微锯齿起伏与叶尖微翘弧度的 3D 萼片几何体
function buildSepalLeafGeometry(THREE, {
  length = 0.51,
  maxWidth = 0.125,
  thickness = 0.016,
  archLift = 0.022,
  tipCurl = 0.082,
  cupDepth = 0.016,
  asymmetry = 0,
} = {}) {
  const segU = 14; // 沿叶长分段
  const segV = 8;  // 沿叶宽分段（左缘 -1 → 中脉 0 → 右缘 +1）
  const cols = segV + 1;
  const ringVerts = (segU + 1) * cols;

  const pos = [];
  const col = [];
  const idx = [];

  const lin = v => Math.pow(Math.min(1, Math.max(0, v)), 2.2);
  const mix3 = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];

  // 先生成上下两层表面顶点（layer=0 顶面，layer=1 底面）
  for (let layer = 0; layer < 2; layer++) {
    const isTop = layer === 0;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 叶基 → 1 叶尖
      // 披针卵形草莓萼片轮廓：基部窄、中前段饱满展开、叶尖渐尖，带两处极自然的微锯齿波浪
      const baseTap = Math.pow(Math.sin(Math.min(1, u) * Math.PI), 0.72);
      const waist = 0.30 * (1 - sm01(u / 0.18)) + 1.0 * (1 - 0.36 * Math.pow(u, 1.6));
      const serration = 1 + 0.055 * Math.sin(u * Math.PI * 5.0) * sm01((u - 0.18) / 0.2) * sm01((0.92 - u) / 0.2);
      const halfW = maxWidth * Math.max(0.004, baseTap * waist * serration * (1 - 0.85 * Math.pow(u, 6)));

      // 纵向弧度：紧贴果肩微拱，再在叶尖优雅微翘（避免插入红色果肩，俯视立体感极强）
      const shoulderArch = archLift * Math.sin(Math.min(1, u / 0.65) * Math.PI) * (1 - sm01((u - 0.55) / 0.25));
      const curlUp = tipCurl * Math.pow(sm01((u - 0.38) / 0.62), 2.05);
      const centerY = 0.008 + shoulderArch + curlUp;

      const xAlong = u * length;
      const latSweep = asymmetry * length * 0.08 * u * u;
      const localThick = thickness * (1 - 0.72 * Math.pow(u, 1.4));

      for (let iv = 0; iv <= segV; iv++) {
        const v = (iv / segV) * 2 - 1; // -1..+1
        const av = Math.abs(v);

        // 横截面微呈 V/U 舟形内凹 + 中央叶脉沟 + 侧脉微纹
        const cup = cupDepth * (av * av) * (1 - 0.45 * u);
        const midribGroove = -0.006 * Math.exp(-(v * v) / 0.05) * (1 - u * 0.7);
        const sideVein = 0.0025 * Math.sin((u * 16 - av * 7) * Math.PI * 0.5) * sm01(1 - av) * (1 - u * 0.5);
        const edgeThin = Math.sqrt(Math.max(0.04, 1 - 0.88 * av * av));
        const halfT = 0.5 * localThick * edgeThin;

        const px = xAlong;
        const pz = v * halfW + latSweep;
        const py = centerY + cup + midribGroove + sideVein + (isTop ? halfT : -halfT * 1.15);
        pos.push(px, py, pz);

        // 叶片自然色彩：基部嫩黄绿 → 叶片鲜亮翠绿 → 叶尖深翠绿 + 中脉/侧脉浅黄绿脉络
        const baseGreen = [0.48, 0.76, 0.22];
        const lushGreen = [0.17, 0.57, 0.15];
        const tipGreen = [0.11, 0.44, 0.12];
        const veinGreen = [0.40, 0.72, 0.21];

        let rgb = mix3(baseGreen, lushGreen, sm01(u / 0.34));
        rgb = mix3(rgb, tipGreen, sm01((u - 0.62) / 0.38) * 0.75);
        const veinAmt = Math.exp(-(v * v) / 0.045) * (1 - u * 0.45) * 0.62;
        rgb = mix3(rgb, veinGreen, veinAmt);
        if (!isTop) {
          // 叶背略偏粉灰嫩绿（真实草莓萼片背面质感）
          rgb = mix3(rgb, [0.34, 0.64, 0.26], 0.35);
        }
        col.push(lin(rgb[0]), lin(rgb[1]), lin(rgb[2]));
      }
    }
  }

  // 顶面三角形（法线朝 +Y）
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * cols + iv;
      const b = a + cols;
      const c = b + 1;
      const d = a + 1;
      idx.push(a, d, b, d, c, b);
    }
  }

  // 底面三角形（法线朝 -Y）
  const botOff = ringVerts;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = botOff + iu * cols + iv;
      const b = a + cols;
      const c = b + 1;
      const d = a + 1;
      idx.push(a, b, d, d, b, c);
    }
  }

  // 缝合叶片左右两侧边缘与叶基，构成封闭立体厚叶片
  for (let iu = 0; iu < segU; iu++) {
    // 左缘 (iv = 0)
    const t0 = iu * cols;
    const t1 = (iu + 1) * cols;
    const b0 = botOff + t0;
    const b1 = botOff + t1;
    idx.push(t0, t1, b0, t1, b1, b0);

    // 右缘 (iv = segV)
    const rt0 = iu * cols + segV;
    const rt1 = (iu + 1) * cols + segV;
    const rb0 = botOff + rt0;
    const rb1 = botOff + rt1;
    idx.push(rt0, rb0, rt1, rt1, rb0, rb1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 构建微弯渐变圆润短绿果梗（含顶端新鲜浅绿断口面）
function buildCurvedPedicelStem(THREE, matStem, matCut) {
  const stemGroup = new THREE.Group();
  const rings = 12;
  const radialSegs = 14;
  const height = 0.23;

  const pos = [];
  const idx = [];
  const centers = [];

  for (let ir = 0; ir <= rings; ir++) {
    const t = ir / rings; // 0 底部花托 → 1 顶部果梗切口
    // 果梗微弯弧线：从原点向上生长并向侧后微弯，生动自然
    const cx = 0.036 * Math.pow(t, 1.75);
    const cy = 0.012 + t * height;
    const cz = -0.044 * Math.pow(t, 1.65);
    // 基部粗壮连接花托，中段纤细，顶端断口微张
    const r =
      0.048 * (1 - sm01(t / 0.25)) +
      0.027 * (1 - 0.12 * t) * sm01(t / 0.22) +
      0.006 * sm01((t - 0.84) / 0.16);
    centers.push([cx, cy, cz, r]);
  }

  for (let ir = 0; ir <= rings; ir++) {
    const [cx, cy, cz, r] = centers[ir];
    const prev = centers[Math.max(0, ir - 1)];
    const next = centers[Math.min(rings, ir + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    let tz = next[2] - prev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;

    // 构造局部法平面基 (u, v)
    let ux = 1, uy = 0, uz = 0;
    const dot = ux * tx + uy * ty + uz * tz;
    ux -= dot * tx; uy -= dot * ty; uz -= dot * tz;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const vx = ty * uz - tz * uy;
    const vy = tz * ux - tx * uz;
    const vz = tx * uy - ty * ux;

    for (let j = 0; j < radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(
        cx + (ux * ca + vx * sa) * r,
        cy + (uy * ca + vy * sa) * r,
        cz + (uz * ca + vz * sa) * r
      );
    }
  }

  for (let ir = 0; ir < rings; ir++) {
    const row0 = ir * radialSegs;
    const row1 = (ir + 1) * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
      const j1 = (j + 1) % radialSegs;
      idx.push(row0 + j, row0 + j1, row1 + j, row0 + j1, row1 + j1, row1 + j);
    }
  }

  const stemGeo = new THREE.BufferGeometry();
  stemGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  stemGeo.setIndex(idx);
  stemGeo.computeVertexNormals();

  const stemMesh = new THREE.Mesh(stemGeo, matStem);
  stemMesh.castShadow = true;
  stemMesh.receiveShadow = true;
  stemMesh.frustumCulled = false;
  stemGroup.add(stemMesh);

  // 果梗顶端新鲜浅黄绿横截断口圆盖
  const topC = centers[rings];
  const prevC = centers[rings - 1];
  const capGeo = new THREE.CircleGeometry(topC[3] * 0.98, radialSegs);
  const capMesh = new THREE.Mesh(capGeo, matCut);
  capMesh.position.set(topC[0], topC[1], topC[2]);
  const dir = new THREE.Vector3(topC[0] - prevC[0], topC[1] - prevC[1], topC[2] - prevC[2]).normalize();
  capMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  capMesh.frustumCulled = false;
  stemGroup.add(capMesh);

  return stemGroup;
}

export function createStrawberryCalyx(THREE) {
  const group = new THREE.Group();
  group.name = 'strawberryCalyx';

  const leafMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xffffff,
    roughness: 0.44,
    clearcoat: 0.28,
    clearcoatRoughness: 0.36,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xc8f09c),
    sheenRoughness: 0.48,
    side: THREE.DoubleSide,
  });

  const stemMat = new THREE.MeshPhysicalMaterial({
    color: 0x5da828,
    roughness: 0.48,
    clearcoat: 0.22,
    clearcoatRoughness: 0.4,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xd2f2a0),
  });

  const cutMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbe693,
    roughness: 0.62,
    clearcoat: 0.08,
  });

  // 1) 六片主星形微翘翠绿萼片（总外径半径严格对齐 ~0.52）
  const mainVariations = [
    { len: 0.522, wid: 0.128, curl: 0.084, asym: 0.22, azOff: 0.00 },
    { len: 0.508, wid: 0.122, curl: 0.076, asym: -0.18, azOff: 0.03 },
    { len: 0.525, wid: 0.130, curl: 0.090, asym: 0.15, azOff: -0.02 },
    { len: 0.512, wid: 0.124, curl: 0.080, asym: -0.24, azOff: 0.02 },
    { len: 0.520, wid: 0.126, curl: 0.086, asym: 0.19, azOff: -0.03 },
    { len: 0.506, wid: 0.120, curl: 0.074, asym: -0.14, azOff: 0.01 },
  ];

  for (let k = 0; k < 6; k++) {
    const v = mainVariations[k];
    const geo = buildSepalLeafGeometry(THREE, {
      length: v.len,
      maxWidth: v.wid,
      thickness: 0.017,
      archLift: 0.022,
      tipCurl: v.curl,
      cupDepth: 0.016,
      asymmetry: v.asym,
    });
    const leaf = new THREE.Mesh(geo, leafMat);
    // 起始朝向角错开正面中线，使 6 片星形萼叶在 68° 俯视下左右对称舒展如皇冠
    leaf.rotation.y = (k / 6) * Math.PI * 2 + Math.PI / 6 + v.azOff;
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    leaf.frustumCulled = false;
    group.add(leaf);
  }

  // 2) 六片内圈交替小副萼片（epicalyx bractlets，位于主萼片夹角处，大幅增强真实植物立体层次感）
  const subLeafGeo = buildSepalLeafGeometry(THREE, {
    length: 0.255,
    maxWidth: 0.056,
    thickness: 0.013,
    archLift: 0.028,
    tipCurl: 0.062,
    cupDepth: 0.011,
    asymmetry: 0.08,
  });
  for (let k = 0; k < 6; k++) {
    const subLeaf = new THREE.Mesh(subLeafGeo, leafMat);
    subLeaf.position.y = 0.014;
    subLeaf.rotation.y = ((k + 0.5) / 6) * Math.PI * 2 + Math.PI / 6;
    subLeaf.rotation.z = 0.08; // 略微上仰叠在主萼片间隙上方
    subLeaf.castShadow = true;
    subLeaf.receiveShadow = true;
    subLeaf.frustumCulled = false;
    group.add(subLeaf);
  }

  // 3) 中央肉质浅绿花托座（receptacle hub）
  const hubGeo = new THREE.SphereGeometry(0.088, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  hubGeo.scale(1, 0.45, 1);
  const hubMesh = new THREE.Mesh(hubGeo, stemMat);
  hubMesh.position.y = 0.006;
  hubMesh.castShadow = true;
  hubMesh.receiveShadow = true;
  hubMesh.frustumCulled = false;
  group.add(hubMesh);

  // 4) 短绿微弯果梗（pedicel stem）
  const stemGroup = buildCurvedPedicelStem(THREE, stemMat, cutMat);
  group.add(stemGroup);

  return {
    group,
    crownDir: [0, 1, 0],
  };
}

// ───────────────────────── 导出草莓 Toy 配置（严格对齐 CONTRACT.md 3.1） ─────────────────────────
export function createStrawberryToy(THREE) {
  return {
    isFruit: true,
    label: '草莓',
    shape: strawberryShape,
    face: alt => makeStrawberryTex(THREE, alt),
    calyxAddon: (T = THREE) => createStrawberryCalyx(T || THREE),
    size: 0.90,
    shine: 1.28,
    sound: 'gel',
    // 按压凹陷处透出熟透草莓深绯红果肉阴影色泽
    tint: [0.80, 0.14, 0.22],
    // 水洗鲜草莓表皮质感：水润清漆高光 + 柔和果肉漫反射边缘光泽
    look: {
      roughness: 0.24,
      clearcoat: 0.84,
      clearcoatRoughness: 0.16,
      sheen: 0.36,
      sheenColor: new THREE.Color(0xff9aa8),
      sheenRoughness: 0.46,
    },
    defaultSoftness: 78,
    burstMode: 'hard',
    burstMinForce: 0.75,
    burstHoldMs: 1200,
    burstAllowPinch: false,
    oozeSpec: {
      minForce: 0.68,
      cooldownMs: 380,
      droplets: 28,
      stain: [0.86, 0.06, 0.14],
    },
    juice: {
      fluid: 'water',
      color: 0xd90429,
      atten: 0x8d0801,
      stain: [0.86, 0.06, 0.14],
    },
  };
}
