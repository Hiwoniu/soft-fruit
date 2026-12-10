// 桃子（主打：软、能拉扯果肉、留指印）
// 大而饱满、带纵向桃缝线与微尖桃尖、粉白渐变+细绒毛质感（高 roughness + sheen + 细微绒点贴图，无需真毛发）、黄粉桃汁。
// defaultSoftness: 92, burstMode: 'never', tearThreshold: 1.8

const sm01 = t => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

function bakePeachTex(THREE, S, seed, colorAt) {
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
      // 细绒毛微粒散斑（高频柔雾质感）
      const fuzz = 0.94 + 0.11 * rnd();
      const o = (py * S + px) * 4;
      D[o] = Math.min(255, Math.max(0, c[0] * fuzz));
      D[o + 1] = Math.min(255, Math.max(0, c[1] * fuzz));
      D[o + 2] = Math.min(255, Math.max(0, c[2] * fuzz));
      D[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // 再叠加一层极细腻的粉白绒毛微尘点，强化水蜜桃表面绒感
  for (let k = 0; k < 5500; k++) {
    g.fillStyle = rnd() < 0.65 ? 'rgba(255,248,244,0.085)' : 'rgba(235,140,150,0.045)';
    g.beginPath();
    g.arc(rnd() * S, rnd() * S, 0.7 + rnd() * 1.6, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 桃子外形：大而饱满（size≈1.14），俯视/侧视均可见圆润双瓣、清晰纵向桃缝线（朝 +z 偏侧上）与微翘桃尖
export function peachShape(x, y, z) {
  const az = Math.atan2(x, z); // az = 0 在 +z 侧（桃缝线所在子午线）
  const rHoriz = Math.hypot(x, z);

  // 1) 纵向桃缝线凹槽：从果蒂窝沿 +z 一侧延伸至桃尖下方
  const cleftAng = Math.exp(-(az * az) / 0.16);
  const cleftProfile = sm01((y + 0.85) / 0.35) * sm01((0.98 - y) / 0.18);
  const cleft = 0.145 * cleftAng * cleftProfile;

  // 2) 缝线两侧微微隆起的桃腮（饱满双瓣心形截面）
  const cheek = 0.045 * Math.sin(Math.min(Math.PI, Math.abs(az) * 1.35)) * (1 - y * y * 0.5);

  // 3) 顶部微尖的桃嘴（略偏向桃缝线一侧，俯视也很灵动）与底部果蒂深窝
  const tipMask = sm01((y - 0.52) / 0.48);
  const tipLift = 0.15 * Math.pow(tipMask, 1.7) * Math.exp(-(rHoriz * rHoriz) / 0.24);
  const tipTiltZ = 0.055 * Math.pow(tipMask, 1.5); // 桃尖微翘

  const baseDip = 0.11 * sm01((-y - 0.62) / 0.38) * Math.exp(-(rHoriz * rHoriz) / 0.22);

  // 4) 整体饱满宽肩收尖轮廓
  const shoulder = 1.0 + 0.07 * (1 - (y + 0.15) * (y + 0.15)) - 0.12 * sm01((y - 0.35) / 0.65);
  const radScale = (1.14 * shoulder - cleft + cheek);

  let X = x * radScale * 1.03;
  let Z = z * radScale + tipTiltZ;
  let Y = y * 1.05 + tipLift + baseDip;

  // 底部圆润托平，稳稳坐在桌面上
  const t = Y + 0.82;
  Y = -0.82 + 0.66 * t + 0.34 * Math.sqrt(t * t + 0.018);
  return [X, Y, Z];
}

// 水蜜桃粉白渐变贴图：底部奶白浅绿 → 腰身奶油粉白 → 顶部与向阳面绯红桃红晕染 + 缝线深粉红线 + 斑驳果点
export function makePeachTex(THREE, alt = false) {
  return bakePeachTex(THREE, 640, alt ? 317 : 313, (dx, dy, dz) => {
    const mix = (a, b, t) => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
    const az = Math.atan2(dx, dz);
    const up = sm01((dy + 0.85) / 1.75); // 0 底部 → 1 桃尖
    const tip = sm01((dy - 0.42) / 0.58);

    // 色彩层次：果蒂淡奶绿 → 水蜜桃乳白 → 柔粉 → 桃尖胭脂红
    const creamGreen = [244, 241, 206];
    const milkWhite = [255, 242, 224];
    const softPink = [255, 172, 178];
    const blushRed = [238, 86, 112];

    let c = mix(creamGreen, milkWhite, sm01(up / 0.28));
    // 自然不对称红晕（向阳面 + 桃尖浓聚）
    const sunSide = 0.55 + 0.45 * sm01((dz * 0.7 + dx * 0.5 + 0.6) / 1.3);
    const mottled = 0.08 * Math.sin(dx * 11 + dz * 9) * Math.cos(dy * 13 - dx * 7);
    const pinkAmt = sm01((up - 0.18) / 0.62 * sunSide + mottled);
    c = mix(c, softPink, pinkAmt * 0.88);
    c = mix(c, blushRed, sm01(tip * 0.92 + pinkAmt * 0.28 + (alt ? 0.12 : 0)) * 0.78);

    // 桃缝线处的自然绯红加深细线
    const seam = Math.exp(-(az * az) / 0.045) * sm01((dy + 0.75) / 0.35);
    c = mix(c, [224, 78, 104], seam * 0.42);

    // 细微水蜜桃放射丝纹（从桃尖散开）
    const streak = 0.5 + 0.5 * Math.sin(az * 26 + Math.sin(dy * 8) * 1.2);
    const streakK = 0.045 * streak * sm01((up - 0.3) / 0.5);
    c = mix(c, blushRed, streakK);

    // 底部果蒂深褐小窝（背朝桌面，偶尔翻动可见）
    const stemPit = sm01((-dy - 0.90) / 0.09);
    c = mix(c, [148, 126, 88], stemPit * 0.55);

    return c;
  });
}

export function createPeachToy(THREE) {
  return {
    isFruit: true,
    label: '桃子',
    shape: peachShape,
    face: alt => makePeachTex(THREE, alt),
    size: 1.12,
    sound: 'gel',
    // 按压凹陷处透出熟透水蜜桃的暖蜜粉橘色，指印更明显柔和
    tint: [0.96, 0.56, 0.52],
    // 细绒毛表面着色器质感：高粗糙哑光 + 强烈天鹅绒边缘反光（sheen）+ 极低清漆
    look: {
      roughness: 0.82,
      clearcoat: 0.02,
      clearcoatRoughness: 0.85,
      sheen: 1.0,
      sheenColor: new THREE.Color(0xfff0ec),
      sheenRoughness: 0.32,
    },
    defaultSoftness: 92,
    burstMode: 'hard',
    burstMinForce: 0.75,
    burstHoldMs: 1200,
    burstAllowPinch: false,
    tearThreshold: 1.8,
    juice: {
      fluid: 'cream',
      color: 0xffb38a,
      atten: 0xf4796b,
      stain: [0.98, 0.48, 0.42],
    },
  };
}
