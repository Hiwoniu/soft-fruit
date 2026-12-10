// 手势层所有阈值/权重。数值用 test-videos 真实数据 + 合成数据调过，见 reports/phase-2/。
export const DEFAULT_CONFIG = {
  width: 1, // 视频宽高（像素，仅用于宽高比）
  height: 1,
  mirrored: false, // 输入坐标已是用户视角时保持 false；true 时 x → 1-x
  tScale: 1, // frame.t * tScale = 毫秒（fixtures 的 t 若为秒则设 1000）
  lostMs: 150, // 丢手超过该时长视为离开
  dupFactor: 1.0, // 两只手掌心距离 < dupFactor×掌宽 视为同一只手的重复检测
  matchDist: 0.3, // 相邻帧掌心匹配的最大距离（视频宽度单位）
  filter: { minCutoff: 1.0, beta: 3, dCutoff: 1.0 }, // One Euro
  curl: { rOpen: 0.95, rFist: 0.25 }, // 指尖-掌心距 / 手指伸直长度：张开 → rOpen（curl=0），握拳 → rFist（curl=1）
  grab: { enter: 0.65, exit: 0.45 },
  pinch: { enter: 0.65, exit: 0.85, enterCurlMax: 0.25, othersCurlMax: 0.6, confirmFrames: 2, maxCurlRise: 0.06, cooldownMs: 250 },
  force: {
    pinchRatioHi: 0.65, // 真实两指捏 2D ratio 多在 0.15~0.55，原计划 0.25~0.05 会让 force 恒≈0
    pinchRatioLo: 0.35,
    pinchRatioWeight: 0.85,
    pinchCurlWeight: 0.15,
    pinchCurlLo: 0,
    pinchCurlHi: 0.3,
    // 真机握拳标定：参考 V05 九次握拳峰值(curl 中位数 ~0.99，平台期自然握紧 curl ~0.80~0.98)及真机前置俯视透视，
    // 设 grabLo=0.55、grabHi=0.82，使刚进入 grab(0.65)即有 ~0.37 力度，正常握紧拳头(curl≥0.79)即 ≥0.90，curl≥0.82 满 1.0
    grabLo: 0.55,
    grabHi: 0.82,
    smooth: 0.6, // 指数平滑系数（每帧）
  },
  grabOffset: 0.3, // 握拳抓住点沿「手腕→中指根」方向偏移（手掌宽度倍数）
  velocityWindowMs: 100,
};

export function mergeConfig(base, over) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(over || {})) {
    const v = over[k];
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' ? mergeConfig(base[k], v) : v;
  }
  return out;
}
