// 柠檬（主打：极硬表皮 forceGate: 0.86、用力挤朝手移动方向喷亮黄水珠、多次变瘪、绝不爆开）
// 经典尤力克纺锤椭圆柠檬造型：左右两端（±X）圆锥乳突尖嘴（umbo），左端微带果蒂小环窝，
// 鲜亮明黄（#ffe135）油胞毛孔凹凸质感贴图，两端微泛淡青鹅黄光泽。
// defaultSoftness: 16, forceGate: 0.86, burstMode: 'never'

const sm01 = t => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

// 预生成球面均匀抖动的柠檬油胞（oil glands）三维空间晶格并做球面分桶加速，
// 保证 3D 球面任意角度（含 -Z 极点）零 UV 接缝，且单张 640×640 贴图烘焙极快。
const PORE_COUNT = 1120;
const X_BINS = 24;
const PHI_BINS = 36;
let _poreGrid = null;

function getPoreGrid() {
  if (_poreGrid) return _poreGrid;
  let seed = 733;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ga = Math.PI * (3 - Math.sqrt(5));
  const pores = new Float32Array(PORE_COUNT * 5); // px, py, pz, radius, depthWeight
  const buckets = Array.from({ length: X_BINS * PHI_BINS }, () => []);

  for (let k = 0; k < PORE_COUNT; k++) {
    const x0 = 1 - ((k + 0.5) / PORE_COUNT) * 2;
    const r0 = Math.sqrt(Math.max(0, 1 - x0 * x0));
    const phi0 = k * ga + (rnd() - 0.5) * 0.16;
    const jx = x0 + (rnd() - 0.5) * 0.022;
    const jy = Math.cos(phi0) * r0 + (rnd() - 0.5) * 0.022;
    const jz = Math.sin(phi0) * r0 + (rnd() - 0.5) * 0.022;
    const l = Math.hypot(jx, jy, jz) || 1;
    const px = jx / l;
    const py = jy / l;
    const pz = jz / l;

    // 腰部油胞略饱满圆润，两端乳突尖嘴处油胞更细密紧致
    const tipTight = 1 - 0.30 * Math.pow(Math.abs(px), 2.4);
    const rad = (0.028 + 0.013 * rnd()) * tipTight;
    const w = 0.72 + 0.52 * rnd();

    const o = k * 5;
    pores[o] = px;
    pores[o + 1] = py;
    pores[o + 2] = pz;
    pores[o + 3] = rad;
    pores[o + 4] = w;

    // 将每个油胞注册到覆盖其角半径的相邻球面分桶，查询时只需访问单桶 O(1)
    const xMin = Math.max(0, Math.floor(((px - rad * 1.4 + 1) * 0.5) * X_BINS));
    const xMax = Math.min(X_BINS - 1, Math.floor(((px + rad * 1.4 + 1) * 0.5) * X_BINS));
    const rYZ = Math.hypot(py, pz);
    if (rYZ < rad * 1.8) {
      for (let xb = xMin; xb <= xMax; xb++) {
        for (let pb = 0; pb < PHI_BINS; pb++) buckets[xb * PHI_BINS + pb].push(o);
      }
    } else {
      const phi = Math.atan2(pz, py); // -PI..PI
      const dPhi = Math.min(Math.PI, (rad * 1.45) / rYZ);
      const p0 = Math.floor(((phi - dPhi + Math.PI) / (2 * Math.PI)) * PHI_BINS);
      const p1 = Math.floor(((phi + dPhi + Math.PI) / (2 * Math.PI)) * PHI_BINS);
      for (let xb = xMin; xb <= xMax; xb++) {
        for (let pbRaw = p0; pbRaw <= p1; pbRaw++) {
          const pb = ((pbRaw % PHI_BINS) + PHI_BINS) % PHI_BINS;
          buckets[xb * PHI_BINS + pb].push(o);
        }
      }
    }
  }
  _poreGrid = { pores, buckets };
  return _poreGrid;
}

function bakeLemonTex(THREE, S, seed, colorAt) {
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
      const c = colorAt(dx, dy, dz);
      // 细微果蜡微晶颗粒质感
      const grain = 0.985 + 0.03 * rnd();
      const o = (py * S + px) * 4;
      D[o] = Math.min(255, Math.max(0, c[0] * grain));
      D[o + 1] = Math.min(255, Math.max(0, c[1] * grain));
      D[o + 2] = Math.min(255, Math.max(0, c[2] * grain));
      D[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 经典纺锤椭圆柠檬造型（横向半轴长约 1.32，纵向半轴宽约 0.86）：
// - 中段腰身圆润鼓胀，带极轻微的 9 棱柑橘果囊自然起伏；
// - 左右两端（±X）先轻微收出乳突颈（neck collar），再向前突出标志性圆锥乳突尖嘴（umbo）；
// - +X 端为饱满花柱乳突尖嘴，-X 端为略短的果蒂端乳突并带微凹果蒂小环窝；
// - 底部柔和托平，稳坐桌面且俯视轮廓极具柠檬辨识度。
export function lemonShape(x, y, z) {
  const rCross = Math.hypot(y, z);
  const alpha = Math.atan2(rCross, Math.abs(x)); // 0 在 ±X 尖嘴极点，PI/2 在腰部赤道
  const phi = Math.atan2(z, y);

  // 1) 乳突颈部微收腰 + 乳突圆锥鼓包截面，营造经典「椭圆肚 → 微收颈 → 圆润乳突尖嘴」轮廓
  const neckPinch = Math.exp(-Math.pow((alpha - 0.44) / 0.175, 2));
  const umboCone = Math.exp(-Math.pow(alpha / 0.24, 2));

  // 2) 腰身极自然的 9 瓣微棱与表皮细微起伏（幅度克制，低阶细分网格亦平滑自然）
  const bellyMask = Math.sin(alpha);
  const subtleRib = 0.009 * Math.cos(9 * phi + 0.4) * Math.pow(bellyMask, 1.5);
  const peelWave = 0.0045 * Math.sin(x * 13.5 + z * 11.2) * Math.cos(y * 12.4 - x * 9.1);

  const crossScale = 0.86 * (1 - 0.155 * neckPinch + 0.105 * umboCone) + subtleRib + peelWave;

  // 3) 左右两端（±X）圆锥乳突尖嘴（umbo）外伸：
  //    +X 花柱端尖嘴略修长（~ +1.34），-X 果蒂端尖嘴（~ -1.30）带果蒂小环唇与中央浅窝
  const umboProfile = Math.pow(sm01((0.50 - alpha) / 0.46), 1.24);
  let X;
  if (x >= 0) {
    X = 1.14 * x + 0.20 * umboProfile;
  } else {
    const calyxRim = 0.015 * Math.exp(-Math.pow((alpha - 0.13) / 0.046, 2));
    const stemPit = 0.030 * sm01((0.105 - alpha) / 0.105);
    X = 1.14 * x - 0.168 * umboProfile - calyxRim + stemPit;
  }

  // 两端尖嘴极其轻微地朝上方微翘一点点，侧面与俯视更有鲜果生命力
  const tipLift = 0.022 * umboProfile;
  let Y = y * crossScale * 0.97 + tipLift;
  const Z = z * crossScale;

  // 底部圆润托平，稳稳停驻托盘不乱滚
  const t = Y + 0.68;
  Y = -0.68 + 0.68 * t + 0.32 * Math.sqrt(t * t + 0.014);

  return [X, Y, Z];
}

// 柠檬油胞毛孔质感贴图：
// - 主色鲜亮明黄（#ffe135），向阳背脊金亮、底部暖黄微深；
// - 两端乳突尖嘴（±X）微泛淡青鹅黄光泽，-X 端嵌有精致橄榄青果蒂小环窝；
// - 1120 颗 3D 球面油胞毛孔凹窝 + 受光凸缘高光，营造真实柑橘表皮油腺凹凸感；
// - 按压态（alt=true）表皮绷紧泛出柠檬白皮（albedo）微白感，且油胞边缘高光更强。
export function makeLemonTex(THREE, alt = false) {
  const { pores, buckets } = getPoreGrid();
  // 主光源方向（与场景左前上方主光一致，令每颗油胞凹窝呈现立体上暗下亮凸缘高光）
  const lx = -0.44, ly = 0.76, lz = 0.48;

  return bakeLemonTex(THREE, 640, alt ? 719 : 709, (dx, dy, dz) => {
    const mix = (a, b, t) => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];

    const rCross = Math.hypot(dy, dz);
    const alpha = Math.atan2(rCross, Math.abs(dx)); // 0 在 ±X 尖嘴，PI/2 在腰身
    const up = sm01((dy + 0.85) / 1.75);

    // 1) 基底柠檬黄层次：鲜亮明黄 #ffe135 (255, 225, 53) 为核心主色
    const lemonBright = [255, 225, 53];   // #ffe135 经典明黄
    const lemonSunny = [255, 236, 82];    // 向阳面清亮鹅黄
    const lemonGolden = [246, 202, 28];   // 底部与背阴暖金黄
    const tipPrimrose = [226, 239, 112];  // 两端尖嘴淡青鹅黄光泽
    const tipLimeTint = [198, 224, 96];   // 果蒂周缘微青新绿感

    let c = mix(lemonGolden, lemonBright, sm01(up / 0.52));
    const sunAmt = sm01((dy * 0.65 + dz * 0.45 + 0.35) / 1.15);
    c = mix(c, lemonSunny, sunAmt * 0.42);

    // 自然斑驳果色微变（避免塑料纯色感）
    const mottle = 0.5 + 0.5 * Math.sin(dx * 7.5 + dz * 6.2) * Math.cos(dy * 8.4 - dx * 5.3);
    c = mix(c, [255, 218, 42], mottle * 0.14);

    // 2) 两端乳突尖嘴（±X）微泛淡青鹅黄光泽
    const tipZone = sm01((0.46 - alpha) / 0.38);
    c = mix(c, tipPrimrose, tipZone * 0.62);
    const extremeTip = sm01((0.22 - alpha) / 0.18);
    c = mix(c, tipLimeTint, extremeTip * (dx < 0 ? 0.46 : 0.28));

    // 3) 3D 油胞毛孔（oil glands）凹凸阴影与边缘油光高光
    const xb = Math.min(X_BINS - 1, Math.max(0, Math.floor(((dx + 1) * 0.5) * X_BINS)));
    const phi = Math.atan2(dz, dy);
    const pb = ((Math.floor(((phi + Math.PI) / (2 * Math.PI)) * PHI_BINS) % PHI_BINS) + PHI_BINS) % PHI_BINS;
    const cell = buckets[xb * PHI_BINS + pb];

    let pitDepth = 0;
    let rimSpec = 0;
    let rimShade = 0;
    for (let i = 0; i < cell.length; i++) {
      const o = cell[i];
      const ex = dx - pores[o];
      const ey = dy - pores[o + 1];
      const ez = dz - pores[o + 2];
      const rad = pores[o + 3];
      const d2 = ex * ex + ey * ey + ez * ez;
      if (d2 >= rad * rad) continue;
      const d = Math.sqrt(d2);
      const u = d / rad; // 0 油胞中心 → 1 油胞外缘
      const w = pores[o + 4];

      // 油胞中心微凹蓄油呈半透明琥珀深黄，边缘隆起一圈果蜡亮环
      const pit = (1 - u * u) * (1 - u) * w;
      if (pit > pitDepth) pitDepth = pit;

      // 凹凸法线受光：凹坑内壁朝向光源侧亮、背光侧暗，外圈唇缘形成高光圈
      const ring = Math.sin(u * Math.PI) * u * w;
      const dirDot = d > 1e-5 ? (ex * lx + ey * ly + ez * lz) / d : 0;
      // 凹坑中 ex 与光源同向的一侧是背光内坡（微暗），反向一侧是受光内坡与亮唇（高光）
      rimSpec += Math.max(0, -dirDot * 0.65 + 0.45) * ring;
      rimShade += Math.max(0, dirDot) * (1 - u) * 0.55 * w;
    }

    // 叠加高频连续柑橘皮微肌理（油胞之间的细微表皮橘皮纹）
    const micro1 = Math.sin(dx * 52.3 + dz * 44.7) * Math.cos(dy * 49.1 - dx * 38.6);
    const micro2 = Math.sin(dz * 78.5 - dy * 71.2 + dx * 64.9);
    const microTex = 0.5 + 0.34 * micro1 + 0.16 * micro2;
    c = mix(c, [242, 196, 22], (1 - microTex) * 0.10);

    // 油胞凹窝琥珀色加深
    const glandAmber = [222, 174, 12];
    c = mix(c, glandAmber, Math.min(1, pitDepth * 0.68 + rimShade * 0.38));

    // 按压态（alt=true）：果皮紧绷透出内层柠檬白皮（微白感）且精油挤出高光显著增强
    if (alt) {
      const pithBleach = [255, 250, 202];
      const stretchZone = 0.30 + 0.16 * Math.sin(alpha);
      c = mix(c, pithBleach, stretchZone);
    }

    const oilHighlight = alt ? [255, 255, 238] : [255, 249, 176];
    const specStrength = alt ? 0.64 : 0.34;
    c = mix(c, oilHighlight, Math.min(1, rimSpec * specStrength + (alt ? microTex * 0.12 : 0)));

    // 4) 两端极点细节：-X 果蒂小环窝（青褐果蒂环 + 浅木质蒂心），+X 花柱端微小干花痕点
    if (dx < 0) {
      const calyxRing = Math.exp(-Math.pow((alpha - 0.115) / 0.032, 2));
      const pedicelCore = sm01((0.075 - alpha) / 0.055);
      c = mix(c, [134, 162, 62], calyxRing * 0.58);
      c = mix(c, [152, 136, 82], pedicelCore * 0.72);
    } else {
      const stylarDot = sm01((0.042 - alpha) / 0.032);
      c = mix(c, [196, 176, 88], stylarDot * 0.55);
    }

    return c;
  });
}

export function createLemonToy(THREE) {
  return {
    isFruit: true,
    label: '柠檬',
    shape: lemonShape,
    face: alt => makeLemonTex(THREE, alt),
    size: 0.92,
    sound: 'gel',
    shine: 1.15,
    // 用力深压凹陷处泛出柠檬白皮与暖亮鹅黄折痕色
    tint: [0.98, 0.92, 0.44],
    // 鲜柠檬果蜡油胞质感：紧致富光泽的天然果蜡清漆 + 柔和边缘反光
    look: {
      roughness: 0.34,
      clearcoat: 0.58,
      clearcoatRoughness: 0.24,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xfffbe0),
      sheenRoughness: 0.42,
    },
    // 极硬、需很用力（force 接近 1）才挤得动
    defaultSoftness: 16,
    forceGate: 0.86,
    // 柠檬专属特色：只喷汁绝不爆开
    burstMode: 'never',
    // 每次用力挤满 85ms 朝手移动方向高速喷出 30 颗明亮黄水珠，多次挤压累积变瘪
    squirtSpec: {
      minForce: 0.86,
      holdMs: 85,
      resetForce: 0.58,
      droplets: 30,
      deflateStep: 0.10,
      maxDeflate: 0.48,
    },
    juice: {
      fluid: 'water',
      color: 0xffe629,
      atten: 0xd4a800,
      stain: [0.98, 0.88, 0.18],
    },
  };
}
