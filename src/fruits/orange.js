// 橘子（主打：剥皮）—— 10 大片厚果皮 + 内层清晰 10 瓣纵沟与白色橘络纹理的果肉
// wax: true, peelPlates: 10, shellT: 0.075, shellColor: 0xff7a14 + 油胞颗粒 shellGrad
// defaultSoftness: 45, burstMode: 'afterPeel'

const sm01 = t => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

const SEGMENTS = 10; // 10 瓣橘肉 & 10 大片果皮

function bakeOrangeTex(THREE, S, seed, colorAt) {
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

// 橘子内层果肉外形：扁圆柑橘（宽鼓、上下微扁，顶部/底部中心有橘脐凹窝），
// 周向有清晰的 10 瓣圆鼓果瓣与瓣间纵沟！剥开果皮后立体分瓣清晰可见。
export function orangeShape(x, y, z) {
  const az = Math.atan2(z, x); // -PI..PI
  const rHoriz = Math.hypot(x, z);

  // 10 瓣果肉：cos(10 * az) 在每瓣中心 = +1，在两瓣交界沟 = -1
  // 用锐化谷值让瓣背圆润饱满、瓣间纵沟清晰内凹
  const c10 = Math.cos(SEGMENTS * az);
  const groove = Math.pow(Math.max(0, (1 - c10) * 0.5), 1.8); // 沟处=1，瓣中心=0
  const latMask = Math.pow(rHoriz, 0.85); // 越靠近极点心柱，瓣沟自然收拢汇入果心
  const segScale = 1.0 + 0.032 * latMask - 0.085 * groove * latMask;

  // 顶部与底部中央微凹（砂糖橘/蜜橘剥开后顶部的果心脐眼窝）
  const topNavel = 0.13 * sm01((y - 0.68) / 0.32) * Math.exp(-(rHoriz * rHoriz) / 0.14);
  const botNavel = 0.08 * sm01((-y - 0.68) / 0.32) * Math.exp(-(rHoriz * rHoriz) / 0.16);

  // 扁圆柑橘比例：横向宽饱满（~1.04），纵向微扁（~0.80）
  let X = x * 1.04 * segScale;
  let Z = z * 1.04 * segScale;
  let Y = y * 0.80 - topNavel + botNavel;

  // 底部轻微压平稳坐桌面
  const t = Y + 0.62;
  Y = -0.62 + 0.68 * t + 0.32 * Math.sqrt(t * t + 0.014);
  return [X, Y, Z];
}

// 10 大片果皮种子生成（peelPlates = 10，每片 18 个小碎片，共 180 片 <= WAX.max(236)）
// 排布设计：俯视镜头（仰角 68°）下，所有 10 片果皮呈花瓣/月牙状环绕分布且在俯视面全部有充足可捏面积，
// 让来自屏幕四周任意方向的 10~12 次两指捏外拉都能轻松命中各自独立的大片并整片剥完！
export function orangeSeeds() {
  const S = [];
  const P = [];
  let seed = 109;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // 10 大片按方位角分为 10 个橘皮瓣（0..9），像真实剥橘子一样沿经线瓣状撕开！
  // 每瓣包含 18 个小碎片：从顶部果蒂附近（y≈0.86）一路延伸到底部（y≈-0.84），
  // 极点附近点数少（1+2），赤道腰部宽处点数多（3+4+3+3+2），使球面上任意两个小碎片夹角均 >= 6.5°，
  // 既有充足的 ~180 片小碎片，又保证每个 Voronoi 壳单元都有足够多黏土顶点支撑；
  // 同时 10 片在 360° 方位角上均匀覆盖整个俯视圆盘（每片占 36° 扇区）！
  const rows = [
    // [y 高度, 该层每片点数] -> 1 + 2 + 3 + 4 + 3 + 3 + 2 = 18 个小碎片 / 片，10 片共 180 片
    [0.86, 1],
    [0.64, 2],
    [0.38, 3],
    [0.08, 4],
    [-0.22, 3],
    [-0.52, 3],
    [-0.80, 2],
  ];

  const sectorW = (Math.PI * 2) / SEGMENTS;
  for (let pl = 0; pl < SEGMENTS; pl++) {
    const az0 = (pl + 0.5) * sectorW - Math.PI;
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const [yBase, cols] = rows[rIdx];
      for (let c = 0; c < cols; c++) {
        const u = cols === 1 ? 0 : (c + 0.5) / cols - 0.5;
        const jitterAz = (rnd() - 0.5) * 0.10 * sectorW;
        const jitterY = (rnd() - 0.5) * 0.05;
        const yy = Math.max(-0.92, Math.min(0.93, yBase + jitterY));
        const h = Math.sqrt(Math.max(1e-4, 1 - yy * yy));
        const az = az0 + u * sectorW * 0.88 + jitterAz;
        S.push([h * Math.cos(az), yy, h * Math.sin(az)]);
        P.push(pl);
      }
    }
  }
  return { S, P };
}

// 橘子外层厚果皮顶点色（配合 shellColor: 0xff7a14，由于 three.js 顶点色与 material.color 相乘，
// 这里以 [1,1,1] 为基准做蜜橘色泽冷暖过渡 + 高频凹凸油胞颗粒明暗 + 顶部微青果蒂晕染！）
export function orangeShellGrad(x, y, z) {
  // 注意 shellMat.color 为 0xff7a14（浓郁鲜橘色），顶点色与之相乘：
  // 基准保持高亮度 [0.92~1.12]，局部调制油胞颗粒与果蒂微黄绿
  const rHoriz = Math.hypot(x, z);
  const up = sm01((y + 0.2) / 1.1);

  // 高频油胞颗粒纹理（橘皮表面的密布小油腺窝点）
  const p1 = Math.sin(x * 26.3 + z * 19.7) * Math.cos(y * 24.1 - x * 17.3) * Math.sin(z * 28.9 + y * 15.2);
  const p2 = Math.sin(x * 43.1 - y * 39.7 + z * 41.3);
  const pore = 0.5 + 0.35 * p1 + 0.15 * p2; // ~0..1
  const dimple = 0.86 + 0.22 * pore; // 油胞明暗起伏

  // 顶部果蒂中央一小圈微带青黄的果蒂环
  const calyx = sm01((y - 0.62) / 0.22) * Math.exp(-(rHoriz * rHoriz) / 0.035);

  // 腰部向阳暖红橙，底部略深，顶部果蒂微泛青黄
  const r = Math.min(1, dimple * (1.02 - 0.18 * calyx));
  const g = Math.min(1, dimple * (0.94 + 0.10 * up + 0.22 * calyx));
  const b = Math.min(1, dimple * (0.85 + 0.15 * pore + 0.12 * calyx));
  return [r, g, b];
}

// 橘子内层果肉贴图：清晰的 10 瓣鲜橙果肉 + 纵横交织的奶白色橘络（白筋 albedo）+ 中央白色果心柱 + 饱满汁胞纹理
export function makeOrangeTex(THREE, alt = false) {
  return bakeOrangeTex(THREE, 768, alt ? 409 : 401, (dx, dy, dz) => {
    const mix = (a, b, t) => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
    const az = Math.atan2(dz, dx);
    const rHoriz = Math.hypot(dx, dz);

    // 1) 汁胞（果肉砂瓤颗粒条纹）：沿经线方向的细密纺锤形果粒质感
    const vesicle1 = Math.sin(az * 68 + Math.sin(dy * 22) * 1.5) * Math.sin(dy * 46 + Math.cos(az * 20));
    const vesicle2 = Math.sin(az * 115 - dy * 72);
    const pulpVar = 0.5 + 0.35 * vesicle1 + 0.15 * vesicle2;

    const deepOrange = alt ? [246, 108, 14] : [252, 126, 20];
    const brightOrange = [255, 168, 46];
    let c = mix(deepOrange, brightOrange, sm01(pulpVar));

    // 2) 10 瓣分界沟处的白色半透明瓣膜与主橘络（纵沟最明显！）
    const c10 = Math.cos(SEGMENTS * az);
    const seamDist = Math.sqrt(Math.max(0, (1 - c10) * 0.5)); // 0 在沟底，1 在瓣背中心
    const seamLine = 1 - sm01(seamDist / 0.19); // 瓣缝白筋主干
    const pithWhite = [255, 246, 226];
    const pithCream = [252, 224, 178];

    // 3) 瓣背表面蜿蜒分叉的网状白色橘络细丝（剥开橘皮后贴在果瓣上的白丝）
    const w1 = Math.abs(Math.sin(az * 15 + 1.3 * Math.sin(dy * 11 + az * 4)));
    const w2 = Math.abs(Math.sin(dy * 14 + 1.4 * Math.cos(az * 13 - dy * 5)));
    const netFiber = (1 - sm01(w1 / 0.075)) * 0.55 + (1 - sm01(w2 / 0.065)) * 0.45;
    // 瓣背中心另有一条浅浅的中脉橘络丝
    const midVein = (1 - sm01(Math.abs(1 - seamDist) / 0.08)) * (0.4 + 0.6 * sm01(Math.sin(dy * 19 + 1) * 0.5 + 0.5));

    const fiberAmt = Math.min(1, seamLine * 0.92 + netFiber * 0.48 + midVein * 0.32);
    c = mix(c, pithCream, sm01(fiberAmt * 1.1) * 0.55);
    c = mix(c, pithWhite, sm01((fiberAmt - 0.25) / 0.65) * 0.85);

    // 4) 顶部与底部中央的奶白海绵状橘心柱（剥开顶皮看到的十瓣汇聚白心）
    const poleCore = sm01((0.28 - rHoriz) / 0.16);
    c = mix(c, pithWhite, poleCore * 0.94);

    // 沟底略带立体微阴影让 10 瓣更显鼓胀分明
    const grooveShade = 1 - 0.12 * (1 - sm01(seamDist / 0.28)) * (1 - poleCore);
    return [c[0] * grooveShade, c[1] * grooveShade, c[2] * grooveShade];
  });
}

export function createOrangeToy(THREE) {
  return {
    isFruit: true,
    label: '橘子',
    shape: orangeShape,
    face: alt => makeOrangeTex(THREE, alt),
    size: 0.98,
    // 外层厚实鲜橙果皮：10 大片，每片 18 小碎片（共 180 片），捏住外拉整片掀起剥落
    wax: true,
    peelPlates: SEGMENTS,
    waxSeeds: orangeSeeds,
    shellT: 0.075,
    shellColor: 0xff7a14,
    shellGrad: orangeShellGrad,
    clear: 0, // 不透明厚橘皮，剥掉后与内部分瓣橘肉形成鲜明对比
    crackAt: 0.11,
    shatterAt: 0.30,
    sound: 'crisp',
    tint: [1.0, 0.54, 0.12],
    // 内层果肉薄膜质感：温润微亮，表面覆有哑光白橘络
    look: {
      roughness: 0.36,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
      sheen: 0.55,
      sheenColor: new THREE.Color(0xffe9cc),
      sheenRoughness: 0.48,
    },
    defaultSoftness: 45,
    burstMode: 'always',
    burstMinForce: 0.60,
    burstHoldMs: 1000,          // 未剥完皮：握拳用力攥满 1 秒也会整颗捏爆
    burstHoldMsAfterPeel: 350,  // 全部剥完皮后更容易捏爆
    burstAllowPinch: false,     // 未剥完时两指捏用于剥皮，不触发爆开
    juice: {
      fluid: 'water',
      color: 0xff8c12,
      atten: 0xe65c00,
      stain: [1.0, 0.46, 0.04],
    },
  };
}
