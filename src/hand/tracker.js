// Hand Landmarker 包装。输出统一帧格式：
//   { t, hands: [{ landmarks:[{x,y,z}×21], world:[{x,y,z}×21], handedness:'Left'|'Right', score }] }
//
// mirrored 约定：mirrored=true 表示原始画面相对用户视角左右反了（前置摄像头俯视），
// 需要水平翻转才对：输出 x' = 1 - x（landmarks 与 world 的 x 都翻）。
// handedness：MediaPipe 假定输入是“自拍镜像画面”，标签对镜像画面是准的；
// 所以 mirrored=true（原图是镜像）时标签直接可用，mirrored=false（原图非镜像）时左右对调。
// 输出坐标与 handedness 均为“用户视角”。

const MP_DIR = new URL('../../vendor/mediapipe/', import.meta.url).href;
const INPUT_WIDTH = 640;

export function fixHand(hand, mirrored) {
  const flip = p => ({ x: 1 - p.x, y: p.y, z: p.z });
  const keep = p => ({ x: p.x, y: p.y, z: p.z });
  const f = mirrored ? flip : keep;
  const raw = hand.handedness;
  return {
    landmarks: hand.landmarks.map(f),
    world: hand.world.map(p => ({ x: mirrored ? -p.x : p.x, y: p.y, z: p.z })),
    handedness: mirrored ? raw : (raw === 'Left' ? 'Right' : 'Left'),
    score: hand.score,
  };
}

export async function createTracker({ mirrored = false, delegate = 'auto', numHands = 2, wasmDir = MP_DIR, modelUrl = MP_DIR + 'hand_landmarker.task' } = {}) {
  const { HandLandmarker, FilesetResolver } = await import(MP_DIR + 'vision_bundle.mjs');
  const fileset = await FilesetResolver.forVisionTasks(wasmDir.replace(/\/$/, ''));
  const filterTfliteInfo = (args, origErr) => {
    if (typeof args[0] === 'string' && /^INFO:\s*Created TensorFlow Lite/i.test(args[0])) {
      console.info(...args);
      return true;
    }
    return false;
  };
  const make = async (d) => {
    const origErr = console.error;
    console.error = (...args) => { if (!filterTfliteInfo(args, origErr)) origErr.apply(console, args); };
    try {
      return await HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: modelUrl, delegate: d },
        runningMode: 'VIDEO', numHands,
        minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
    } finally {
      console.error = origErr;
    }
  };
  let lm, used;
  if (delegate === 'cpu') { lm = await make('CPU'); used = 'CPU'; }
  else {
    try { lm = await make('GPU'); used = 'GPU'; }
    catch (e) { console.warn('GPU delegate 不可用，退回 CPU：', e.message); lm = await make('CPU'); used = 'CPU'; }
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  let lastTs = -1;
  const tracker = {
    delegate: used, mirrored,
    setMirrored(m) { tracker.mirrored = m; },
    // image: <video>/<canvas>；t: 毫秒时间戳（VIDEO 模式要求严格递增）
    detect(image, t) {
      const w = image.videoWidth || image.width, h = image.videoHeight || image.height;
      // 统一将送入 MediaPipe 的画面降采样到宽度 ≤ 640（且长边 ≤ 640*max(h/w,1)）：
      // 横屏(1280×720) → 640×360，竖屏(720×1280) → 640×1138（宽度 ≤ 640，与阶段 1 提取一致且兼顾精度与速度）
      const cw = Math.min(INPUT_WIDTH, w), ch = Math.round(h * cw / w);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      ctx.drawImage(image, 0, 0, cw, ch);
      let ts = Math.round(t); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
      const t0 = performance.now();
      const origErr = console.error;
      console.error = (...args) => { if (!filterTfliteInfo(args, origErr)) origErr.apply(console, args); };
      let res;
      try {
        res = lm.detectForVideo(canvas, ts);
      } finally {
        console.error = origErr;
      }
      const trackMs = performance.now() - t0;
      const hands = res.landmarks.map((l, i) => fixHand({
        landmarks: l, world: res.worldLandmarks[i],
        handedness: res.handedness[i][0].categoryName, score: res.handedness[i][0].score,
      }, tracker.mirrored));
      return { t, hands, trackMs };
    },
    // 重置时间戳单调性（换视频时）
    reset() { lastTs = -1; },
    close() { lm.close(); },
  };
  return tracker;
}
