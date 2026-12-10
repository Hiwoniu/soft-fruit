// 西瓜（一块立体三角瓣切块）—— 主打：皮硬瓤软、攥瓤挤出大量鲜红西瓜汁、双手掰成左右两半露出乌黑 3D 黑瓜子
// 外形：68° 俯视镜头下清晰的三角形扇瓣切块（+Z 下方外弧为宽约 1.9 的深浅绿虎纹瓜皮+浅白青瓜衣，向 -Z/+Y 收窄为鲜红沙瓤尖顶，厚度约 0.66，稳坐托盘）
// defaultSoftness: 64, vertexStiffness: 皮 3.2 / 瓤 0.55, tearThreshold: 1.45, splitHalves: true

const sm01 = t => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

// 三角西瓜瓣几何参数（XZ 平面呈扇形三角切块，Y 轴为切块厚度，底面平贴 y ≈ 0 托盘）
const WM = {
  a: 1.00,       // 瓜心圆弧中心位于 (0, -a)，尖顶指向 -Z
  R: 1.73,       // 西瓜外皮圆弧半径（+Z 外弧底端约在 Z = +0.76）
  phi: 0.612,    // 扇瓣半张角（全张角 ~70°，+Z 外弧横向宽约 1.90）
  halfH: 0.320,  // 基础半厚度（叠加顶面微鼓后总厚度 ≈ 0.666）
  bevel: 0.068,  // 切块四周圆润边缘半径
  skinT: 0.095,  // 最外层墨绿/翠绿虎纹瓜皮厚度
  rindT: 0.120,  // 浅白青瓜衣（rind）厚度
};

// 切面内若隐若现的浅籽印排布（两道同心弧，水滴尖朝向瓜心 (0, -WM.a)）
const SEED_PRINTS = (() => {
  const out = [];
  const rows = [
    [0.68, [-0.28, -0.08, 0.11, 0.29]],
    [1.02, [-0.40, -0.21, -0.03, 0.16, 0.38]],
    [1.30, [-0.46, -0.26, -0.07, 0.12, 0.31, 0.47]],
  ];
  for (const [d, angles] of rows) {
    for (const th of angles) {
      const sx = Math.sin(th);
      const sz = Math.cos(th);
      out.push([d * sx, -WM.a + d * sz, sx, sz]);
    }
  }
  return out;
})();

// 16 颗 3D 乌黑水滴西瓜籽坐标（静止世界/托盘坐标系 home：X 对称，Y ∈ [0, ~0.666]，Z ∈ [-0.89, +0.76]）
// 其中 12 颗 inner:true 分布于 x ∈ [-0.16, +0.16] 中央断裂面两侧红瓤内部，掰成两半（split=true）时裸露在 V 形断口两侧；
// 另有 4 颗 inner:false 半埋在顶面两侧鲜红切面上，露出油亮黑籽背。
const SEED_SPECS = [
  // 12 颗中央断裂面两侧红瓤内黑籽（inner: true, x ∈ [-0.16, +0.16]）
  { pos: [-0.055, 0.38, -0.52], inner: true, tilt: -0.32 },
  { pos: [ 0.062, 0.44, -0.47], inner: true, tilt:  0.30 },
  { pos: [-0.115, 0.49, -0.35], inner: true, tilt: -0.26 },
  { pos: [ 0.105, 0.33, -0.32], inner: true, tilt:  0.28 },
  { pos: [-0.068, 0.29, -0.19], inner: true, tilt: -0.35 },
  { pos: [ 0.142, 0.52, -0.16], inner: true, tilt:  0.24 },
  { pos: [-0.152, 0.42, -0.03], inner: true, tilt: -0.25 },
  { pos: [ 0.075, 0.39,  0.01], inner: true, tilt:  0.34 },
  { pos: [-0.088, 0.51,  0.14], inner: true, tilt: -0.28 },
  { pos: [ 0.156, 0.35,  0.17], inner: true, tilt:  0.26 },
  { pos: [-0.135, 0.31,  0.29], inner: true, tilt: -0.30 },
  { pos: [ 0.092, 0.47,  0.31], inner: true, tilt:  0.29 },
  // 4 颗顶面红瓤切面半埋黑籽（inner: false）
  { pos: [-0.270, 0.646, -0.10], inner: false, tilt: -0.08 },
  { pos: [ 0.280, 0.646, -0.07], inner: false, tilt:  0.08 },
  { pos: [-0.430, 0.642,  0.20], inner: false, tilt: -0.10 },
  { pos: [ 0.420, 0.642,  0.22], inner: false, tilt:  0.10 },
];

// 内部几何采样：返回三维位置 [X, Y, Z] 及用于贴图/刚度分区的精确径向距离 dCircle 与切面权重 onCutFace
function watermelonSample(x, y, z) {
  const dl = Math.hypot(x, y, z) || 1;
  const ux = x / dl;
  const uy = y / dl;
  const uz = z / dl;

  const hl = Math.hypot(ux, uz);
  const cx = hl > 1e-6 ? ux / hl : 0;
  const cz = hl > 1e-6 ? uz / hl : 1;

  // 1) XZ 平面圆角扇形轮廓：+Z 侧为圆心在 (0, -a)、半径 R 的宽圆弧底边；向 -Z 两侧直边收窄至瓜心尖角
  const da = -cz * WM.a;
  const arc = da + Math.sqrt(da * da + WM.R * WM.R - WM.a * WM.a);
  const invArc = 1 / arc;
  const nd = Math.abs(cx) * Math.cos(WM.phi) - cz * Math.sin(WM.phi);
  const invSide = nd > 0 ? nd / (WM.a * Math.sin(WM.phi)) : 0;
  const rho = 1 / Math.pow(Math.pow(invArc, 14) + Math.pow(invSide, 14), 1 / 14);

  // 2) Y 轴方向立体切块厚度与圆润倒角（顶面平整微鼓，底面平整稳坐托盘 y ≈ 0）
  const w = 1 - Math.abs(uy);
  const e = Math.min(WM.bevel, rho * 0.34);
  let r, h, onCutFace;
  if (w < 0.46) {
    const q = Math.sqrt(w / 0.46);
    r = (rho - e) * q;
    const dome = (uy >= 0 ? 0.026 : 0.003) * (1 - q * q);
    h = WM.halfH + dome;
    onCutFace = 1;
  } else if (w < 0.58) {
    const th = ((w - 0.46) / 0.12) * (Math.PI * 0.5);
    r = rho - e + e * Math.sin(th);
    h = WM.halfH - e + e * Math.cos(th);
    onCutFace = 0.5 * (1 + Math.cos(th * 2));
  } else {
    r = rho;
    h = (WM.halfH - e) * ((1 - w) / 0.42);
    onCutFace = 0;
  }

  const px = cx * r;
  const pz = cz * r;
  const dCircle = Math.hypot(px, pz + WM.a);

  // 外弧瓜皮侧壁在厚度方向带自然球面微鼓腰线，立体感更真实
  const hNorm = Math.min(1, h / (WM.halfH + 0.03));
  const rindBelly = 0.032 * sm01((dCircle - (WM.R - 0.24)) / 0.24) * (1 - hNorm * hNorm);
  const dirArcX = dCircle > 1e-5 ? px / dCircle : 0;
  const dirArcZ = dCircle > 1e-5 ? (pz + WM.a) / dCircle : 1;

  const X = px + dirArcX * rindBelly;
  const Z = pz + dirArcZ * rindBelly;
  const Y = (uy >= 0 ? h : -h) + WM.halfH + 0.003;

  return { X, Y, Z, px, pz, dCircle, onCutFace };
}

// 立体三角西瓜瓣外形：+Z 外弧宽约 1.90，向 -Z/+Y 收窄汇聚为瓜瓤尖顶，切面平整微鼓（厚度约 0.66），稳坐托盘
export function watermelonShape(x, y, z) {
  const s = watermelonSample(x, y, z);
  return [s.X, s.Y, s.Z];
}

// 「皮硬瓤软」空间非均匀顶点刚度：外弧绿白瓜皮区域返回 3.2（硬挺按不动），内侧红瓤区域平滑过渡到 0.55（软糯多汁）
// 优先接收 icosphere 单位方向 (dx, dy, dz)（即 dirs），同时也兼容直接传入 3D 静止坐标 (q0 / home)
export function watermelonVertexStiffness(x, y, z) {
  const len = Math.hypot(x, y, z);
  const dCircle = Math.abs(len - 1) < 1e-3
    ? watermelonSample(x, y, z).dCircle
    : Math.hypot(x, z + WM.a);
  const rindInner = WM.R - WM.skinT - WM.rindT; // 1.515：绿白瓜皮与红瓤分界
  const transWidth = 0.175;                     // 瓤→皮平滑过渡带宽度
  if (dCircle >= rindInner) return 3.2;
  if (dCircle <= rindInner - transWidth) return 0.55;
  const t = sm01((dCircle - (rindInner - transWidth)) / transWidth);
  return 0.55 + (3.2 - 0.55) * t;
}

function bakeWatermelonTex(THREE, S, seed, colorAt) {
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
      const o = (py * S + px) * 4;
      D[o] = Math.min(255, Math.max(0, c[0]));
      D[o + 1] = Math.min(255, Math.max(0, c[1]));
      D[o + 2] = Math.min(255, Math.max(0, c[2]));
      D[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 西瓜分区贴图：外弧墨绿+翠绿相间虎纹瓜皮 → 窄层浅白青瓜衣（rind）→ 沙瓤颗粒感十足的鲜红瓜瓤 + 若隐若现浅籽印
export function makeWatermelonTex(THREE, alt = false) {
  return bakeWatermelonTex(THREE, 768, alt ? 619 : 613, (dx, dy, dz, rnd) => {
    const mix = (a, b, t) => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
    const s = watermelonSample(dx, dy, dz);
    const { X, Y, Z, px, pz, dCircle, onCutFace } = s;
    const skinEdge = WM.R - WM.skinT;             // 1.635
    const rindInner = skinEdge - WM.rindT;        // 1.515
    const theta = Math.atan2(px, pz + WM.a);

    // 1) 外弧最外层：深墨绿与鲜亮翠绿相间的锯齿波浪西瓜皮虎纹
    if (dCircle > skinEdge - 0.012) {
      const wave =
        Math.sin(theta * 24 + 1.55 * Math.sin(Y * 13.5 + theta * 7.0) + 0.65 * Math.cos(Y * 26.0 - theta * 11.0)) +
        0.32 * Math.sin(theta * 48 - Y * 19.0);
      const stripe = sm01((wave + 0.18) / 0.52); // 1 = 深墨绿虎纹，0 = 翠绿瓜皮底色
      const mottle = 0.5 + 0.5 * Math.sin(X * 34 + Y * 29) * Math.cos(Z * 31 - Y * 23);
      const emerald = mix([72, 166, 62], [106, 194, 84], mottle);
      const darkInk = mix([16, 64, 30], [30, 88, 42], mottle * 0.7);
      let peelCol = mix(emerald, darkInk, stripe * 0.92);
      // 紧邻瓜衣内侧的极窄青绿过渡线
      const innerRim = 1 - sm01((dCircle - (skinEdge - 0.012)) / 0.024);
      peelCol = mix(peelCol, [146, 206, 120], innerRim * 0.65);
      const grain = 0.96 + 0.07 * rnd();
      return [peelCol[0] * grain, peelCol[1] * grain, peelCol[2] * grain];
    }

    // 2) 往里一层窄窄的浅白青瓜衣（rind）：外侧脆青白 → 中间清透乳白绿 → 内侧水润淡粉白渐入红瓤
    if (dCircle > rindInner - 0.035) {
      const uRind = sm01((dCircle - rindInner) / WM.rindT); // 0 靠近红瓤 → 1 靠近绿皮
      const paleJade = [174, 224, 148];
      const crispWhite = [238, 248, 222];
      const wateryBlush = [248, 176, 176];
      let rindCol = uRind > 0.55
        ? mix(crispWhite, paleJade, sm01((uRind - 0.55) / 0.45))
        : mix(wateryBlush, crispWhite, sm01(uRind / 0.55));

      // 与内侧鲜红瓜瓤边缘的自然水润渗色过渡
      const intoFlesh = 1 - sm01((dCircle - (rindInner - 0.035)) / 0.055);
      const edgeFlesh = alt ? [226, 48, 62] : [238, 62, 74];
      rindCol = mix(rindCol, edgeFlesh, intoFlesh);
      const texN = 0.97 + 0.05 * rnd();
      return [rindCol[0] * texN, rindCol[1] * texN, rindCol[2] * texN];
    }

    // 3) 整个内侧三角切面与侧切面：沙瓤颗粒感十足的鲜红瓜瓤
    // 越靠近瓜心尖顶（dCircle 越小）糖分越高、红得越浓郁；靠近白瓜衣处略偏清亮珊瑚红
    const heartT = 1 - sm01((dCircle - 0.22) / (rindInner - 0.25)); // 1 瓜心尖顶 → 0 靠近瓜衣
    const outerRed = alt ? [228, 42, 58] : [242, 60, 74];
    const midRed = alt ? [210, 20, 38] : [230, 28, 45];
    const heartRed = alt ? [188, 12, 28] : [212, 18, 35];
    let c = heartT < 0.5
      ? mix(outerRed, midRed, sm01(heartT * 2))
      : mix(midRed, heartRed, sm01((heartT - 0.5) * 2));

    // 沙瓤晶莹细胞颗粒感（多层高频细胞簇 + 糖霜晶亮微粒 + 细微瓜瓤放射丝脉）
    const cell1 = Math.sin(X * 37.0 + Z * 31.0 + 0.9 * Math.sin(Y * 27.0)) * Math.cos(Z * 39.0 - X * 29.0 + Y * 23.0);
    const cell2 = Math.sin(X * 79.0 - Y * 73.0 + Z * 83.0) * Math.cos(X * 67.0 + Z * 71.0);
    const fiber = Math.sin(theta * 34.0 + Math.sin(dCircle * 14.0) * 1.4);
    const frost = sm01(0.45 + 0.36 * cell1 + 0.24 * cell2);

    // 沙瓤浅粉白糖晶高光颗粒（挤压态汁水浸润更浓艳，常态沙瓤霜感更明显）
    const sugarSpark = Math.pow(frost, 2.4) * (alt ? 0.16 : 0.26) + (rnd() > 0.78 ? (alt ? 0.05 : 0.09) * rnd() : 0);
    c = mix(c, [255, 138, 146], sugarSpark);
    // 细胞间隙深红多汁微暗纹与细微丝络
    const juicePocket = Math.pow(1 - frost, 2.0) * (alt ? 0.24 : 0.16) + 0.035 * Math.max(0, -fiber);
    c = mix(c, [156, 10, 24], juicePocket);

    // 4) 点缀若隐若现的浅籽印（半埋于半透明红瓤表层下的水滴形暗红褐籽影）
    if (onCutFace > 0.25) {
      let printAmt = 0;
      let socketRim = 0;
      for (let i = 0; i < SEED_PRINTS.length; i++) {
        const sp = SEED_PRINTS[i];
        const ex = px - sp[0];
        const ez = pz - sp[1];
        const along = ex * sp[2] + ez * sp[3]; // 沿径向（负向朝瓜心尖端）
        const across = ex * sp[3] - ez * sp[2];
        // 水滴形籽印：朝瓜心一端微尖收窄
        const taper = 1 - 0.32 * Math.max(-1, Math.min(1, -along / 0.058));
        const q2 = (along * along) / (0.056 * 0.056) + (across * across) / (0.031 * 0.031 * taper * taper);
        if (q2 < 1.55) {
          const core = 1 - sm01((q2 - 0.25) / 0.85);
          const rim = sm01((q2 - 0.72) / 0.35) * (1 - sm01((q2 - 1.08) / 0.45));
          if (core > printAmt) printAmt = core;
          if (rim > socketRim) socketRim = rim;
        }
      }
      if (socketRim > 0) c = mix(c, [246, 98, 108], socketRim * 0.16 * onCutFace);
      if (printAmt > 0) c = mix(c, [96, 16, 24], printAmt * 0.36 * onCutFace);
    }

    const micro = 0.965 + 0.07 * rnd();
    return [c[0] * micro, c[1] * micro, c[2] * micro];
  });
}

// 构建单颗立体水滴扁平黑西瓜籽网格几何体（圆肚收尖头 + 扁平微鼓籽腹 + 籽缘微棱）
function buildWatermelonSeedGeo(THREE) {
  const geo = new THREE.SphereGeometry(1, 18, 12);
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i); // vz = +1 为水滴圆润底端，vz = -1 为朝向瓜心的尖嘴端
    const u = (1 - vz) * 0.5;   // u = 0 圆底 → u = 1 尖嘴
    // 水滴扁平轮廓：底端圆润饱满，顶端平滑收尖成瓜子嘴
    const widthScale = 1.15 * (1 - 0.66 * Math.pow(u, 1.48));
    const thickScale = 1.0 - 0.42 * Math.pow(u, 1.65);
    // 瓜子边缘一圈细微扁唇感
    const rim = Math.hypot(vx, vz);
    const rimPinch = 1 - 0.14 * sm01((rim - 0.78) / 0.22);

    const sx = vx * 0.036 * widthScale;
    const sy = vy * 0.0155 * thickScale * rimPinch;
    const sz = vz * 0.060;
    posAttr.setXYZ(i, sx, sy, sz);
  }
  geo.computeVertexNormals();
  return geo;
}

// 构建 16 颗乌黑油亮的水滴扁平 3D 黑西瓜籽（其中 12 颗 inner:true 位于中央断裂面 x ∈ [-0.16, +0.16] 两侧红瓤内）
export function createWatermelonSeeds(THREE) {
  const group = new THREE.Group();
  group.name = 'watermelonSeeds';
  const seedGeo = buildWatermelonSeedGeo(THREE);
  const seedMat = new THREE.MeshPhysicalMaterial({
    color: 0x150c0b,
    roughness: 0.15,
    metalness: 0.04,
    clearcoat: 0.96,
    clearcoatRoughness: 0.08,
    sheen: 0.22,
    sheenColor: new THREE.Color(0x523127),
  });

  const seeds = SEED_SPECS.map((spec, idx) => {
    const [x, y, z] = spec.pos;
    const mesh = new THREE.Mesh(seedGeo, seedMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(x, y, z);

    // 瓜子尖嘴（局部 -Z）朝向瓜心圆弧中心 (0, y, -WM.a)，扁平籽腹朝上并随左右半瓣微倾以迎合断口高光
    const yaw = Math.atan2(x, z + WM.a);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw;
    mesh.rotation.z = spec.tilt || 0;
    mesh.rotation.x = spec.inner ? (idx % 2 === 0 ? 0.10 : -0.08) : 0.03;

    group.add(mesh);
    return {
      pos: [x, y, z],
      inner: !!spec.inner,
      mesh,
    };
  });

  return { group, seeds };
}

export function createWatermelonToy(THREE) {
  return {
    isFruit: true,
    label: '西瓜',
    shape: watermelonShape,
    face: alt => makeWatermelonTex(THREE, alt),
    vertexStiffness: watermelonVertexStiffness,
    seedsAddon: (T = THREE) => createWatermelonSeeds(T || THREE),
    size: 1.08,
    defaultSoftness: 64,
    tearThreshold: 1.45,
    splitHalves: true,
    burstMode: 'hard',
    burstMinForce: 0.75,
    burstHoldMs: 1200,
    burstAllowPinch: false,
    oozeSpec: {
      minForce: 0.65,
      cooldownMs: 340,
      droplets: 62,
      drain: 0.03,
      stain: [0.92, 0.08, 0.14],
    },
    sound: 'gel',
    shine: 1.18,
    tint: [0.88, 0.18, 0.24],
    look: {
      roughness: 0.34,
      clearcoat: 0.58,
      clearcoatRoughness: 0.22,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xffb3ba),
      sheenRoughness: 0.42,
    },
    juice: {
      fluid: 'water',
      color: 0xe6192e,
      atten: 0x9e0b1c,
      stain: [0.92, 0.08, 0.14],
    },
  };
}
