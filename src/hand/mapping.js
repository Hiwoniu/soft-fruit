/**
 * 坐标映射：视频归一化坐标(0..1) → 屏幕像素坐标。纯函数，无 DOM 依赖。
 *
 * 约定（见 DECISIONS.md）：
 *  - gestures 输出的坐标 = 视频原始归一化坐标，已按 sources 的 mirrored 修正（handedness 同理）。
 *  - mapping 的翻转由参数 flipX 控制：
 *      两种模式默认都 flipX=false：输入已是「用户视角」（tracker/fixtures 已按 mirrored 修正），
 *      「手往用户右边移，屏幕点也往右移」。仅当喂入未修正的原始镜头坐标时才需 flipX=true。
 *      'ar'（后置 AR）按 object-fit: cover 处理裁切/偏移。
 *    mirrored 修正只在 sources/gestures 做一次，mapping 不读 mirrored，避免重复翻转。
 *  - front 模式带工作区 workArea={x,y,w,h}（归一化），默认画面中间 80%，映射到整个屏幕。
 */

export const DEFAULT_WORK_AREA = Object.freeze({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * @param {{x:number,y:number}} p 视频归一化坐标
 * @param {object} o
 * @param {'front'|'ar'} [o.mode='front']
 * @param {number} o.screenW
 * @param {number} o.screenH
 * @param {number} [o.videoW]  ar 模式必需
 * @param {number} [o.videoH]  ar 模式必需
 * @param {boolean} [o.flipX]  默认 false（输入已是用户视角）
 * @param {{x,y,w,h}} [o.workArea] front 模式工作区
 * @param {boolean} [o.clamp=false] front 模式是否夹到屏幕内
 * @returns {{x:number,y:number}} 屏幕像素
 */
export function videoToScreen(p, o) {
  const mode = o.mode ?? 'front';
  const flipX = o.flipX ?? false;
  const { screenW, screenH } = o;
  let u = p.x, v = p.y;
  if (mode === 'front') {
    const wa = o.workArea ?? DEFAULT_WORK_AREA;
    u = (u - wa.x) / wa.w;
    v = (v - wa.y) / wa.h;
    if (o.clamp) { u = clamp01(u); v = clamp01(v); }
    if (flipX) u = 1 - u;
    return { x: u * screenW, y: v * screenH };
  }
  // ar: object-fit: cover
  const { videoW, videoH } = o;
  const s = Math.max(screenW / videoW, screenH / videoH);
  const offX = (screenW - videoW * s) / 2;
  const offY = (screenH - videoH * s) / 2;
  if (flipX) u = 1 - u;
  return { x: offX + u * videoW * s, y: offY + v * videoH * s };
}

/** 反向：屏幕像素 → 视频归一化坐标（未 clamp）。 */
export function screenToVideo(q, o) {
  const mode = o.mode ?? 'front';
  const flipX = o.flipX ?? false;
  const { screenW, screenH } = o;
  if (mode === 'front') {
    const wa = o.workArea ?? DEFAULT_WORK_AREA;
    let u = q.x / screenW;
    const v = q.y / screenH;
    if (flipX) u = 1 - u;
    return { x: wa.x + u * wa.w, y: wa.y + v * wa.h };
  }
  const { videoW, videoH } = o;
  const s = Math.max(screenW / videoW, screenH / videoH);
  const offX = (screenW - videoW * s) / 2;
  const offY = (screenH - videoH * s) / 2;
  let u = (q.x - offX) / (videoW * s);
  if (flipX) u = 1 - u;
  return { x: u, y: (q.y - offY) / (videoH * s) };
}

/**
 * 手掌宽度(归一化，相对视频宽) → 手影尺寸(屏幕像素，宽度)。
 * front 模式：掌宽经工作区缩放后占屏幕宽的比例；ar 模式：按 cover 缩放。
 * 无 o 时返回相对尺寸比例因子 palmWidthNorm/ref（ref 默认 0.2，即 1.0 = 标准手大小）。
 */
export function palmScale(palmWidthNorm, o) {
  if (!o) return palmWidthNorm / 0.2;
  const mode = o.mode ?? 'front';
  if (mode === 'front') {
    const wa = o.workArea ?? DEFAULT_WORK_AREA;
    return (palmWidthNorm / wa.w) * o.screenW;
  }
  const s = Math.max(o.screenW / o.videoW, o.screenH / o.videoH);
  return palmWidthNorm * o.videoW * s;
}
