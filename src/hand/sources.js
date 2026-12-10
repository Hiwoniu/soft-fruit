// 输入源：摄像头 / 视频文件 / 关键点回放。
// 统一接口：
//   source.kind        'camera' | 'video' | 'landmarks'
//   source.mirrored    boolean：原始画面需要水平翻转才符合“用户视角”（见 tracker.js）
//   source.element     可画到 canvas 的 <video>（landmarks 源为 null）
//   await source.start()
//   source.run(onFrame)   实时循环；camera/video: onFrame({image, t})；landmarks: onFrame(frame)
//   source.stop()
// video 源另有 seekFrame(i)（逐帧确定性取帧，提取关键点用）。

export class SourceError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

function makeVideoEl() {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.crossOrigin = 'anonymous';
  return v;
}

export const CAMERA_FACING_STORAGE_KEY = 'soft_fruit_camera_facing';

export function resolveCameraFacing(params = new URLSearchParams(location.search)) {
  if (params.has('facing')) {
    return params.get('facing') === 'environment' ? 'environment' : 'user';
  }
  try {
    const saved = localStorage.getItem(CAMERA_FACING_STORAGE_KEY);
    if (saved === 'environment' || saved === 'user') return saved;
  } catch {}
  return 'user';
}

export function saveCameraFacing(facing) {
  try {
    localStorage.setItem(CAMERA_FACING_STORAGE_KEY, facing === 'environment' ? 'environment' : 'user');
  } catch {}
}

export async function countVideoInputs() {
  try {
    const list = await navigator.mediaDevices?.enumerateDevices?.();
    return Array.isArray(list) ? list.filter((d) => d.kind === 'videoinput').length : 0;
  } catch {
    return 0;
  }
}

export class CameraSource {
  // facing: 'user'（前置，默认）| 'environment'；exactFacing: 切换摄像头时设为 true 以严格请求目标镜头
  constructor({ facing = 'user', mirrored, exactFacing = false } = {}) {
    this.kind = 'camera'; this.facing = facing === 'environment' ? 'environment' : 'user';
    this.exactFacing = !!exactFacing;
    // 前置、手机平放朝上俯视：画面相对用户左右反，需要翻转；后置不翻转
    this.mirrored = mirrored ?? (this.facing === 'user');
    this.element = makeVideoEl(); this._stop = false;
  }
  async start() {
    if (!window.isSecureContext && !['localhost', '127.0.0.1'].includes(location.hostname))
      throw new SourceError('insecure', '摄像头需要 https（或 localhost）访问');
    if (!navigator.mediaDevices?.getUserMedia) throw new SourceError('unsupported', '此浏览器不支持摄像头 API');
    const facingMode = this.exactFacing ? { exact: this.facing } : this.facing;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch (e) {
      if (e.name === 'NotAllowedError' || e.name === 'SecurityError') throw new SourceError('denied', '没有摄像头权限，请在浏览器设置里允许');
      if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') throw new SourceError('nodevice', '没有找到可用的摄像头');
      throw new SourceError('error', '摄像头打开失败：' + e.message);
    }
    this.element.srcObject = this.stream;
    await this.element.play();
    this.width = this.element.videoWidth || 640;
    this.height = this.element.videoHeight || 480;
    return this;
  }
  run(onFrame) {
    const v = this.element; this._stop = false;
    const tick = () => {
      if (this._stop) return;
      onFrame({ image: v, t: performance.now() });
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); else requestAnimationFrame(tick);
    };
    tick();
  }
  stop() {
    this._stop = true;
    this.stream?.getTracks().forEach(t => t.stop());
    if (this.element) {
      try { this.element.pause(); this.element.srcObject = null; } catch {}
    }
  }
}

export class VideoFileSource {
  constructor({ src, mirrored = false, fps = 30, loop = false, speed = 1 } = {}) {
    this.kind = 'video'; this.src = src; this.mirrored = mirrored; this.fps = fps; this.loop = loop; this.speed = speed;
    this.element = makeVideoEl(); this._stop = false;
  }
  async start() {
    const v = this.element; v.src = this.src; v.loop = this.loop; v.playbackRate = this.speed;
    await new Promise((res, rej) => {
      v.onloadeddata = res;
      v.onerror = () => rej(new SourceError('error', '视频加载失败：' + this.src));
    });
    this.width = v.videoWidth; this.height = v.videoHeight; this.duration = v.duration;
    return this;
  }
  get frameCount() { return Math.round(this.duration * this.fps); }
  // 逐帧确定性取帧：seek 到第 i 帧中点，等 seeked
  async seekFrame(i) {
    const v = this.element; const target = (i + 0.5) / this.fps;
    await new Promise(res => {
      const done = () => { v.removeEventListener('seeked', done); res(); };
      v.addEventListener('seeked', done); v.currentTime = target;
    });
    // 确保该帧已可绘制
    if (v.requestVideoFrameCallback) await new Promise(res => { v.requestVideoFrameCallback(() => res()); setTimeout(res, 200); });
    return { image: v, t: Math.round(i * 1000 / this.fps * 1000) / 1000 };
  }
  async run(onFrame) {
    const v = this.element; this._stop = false;
    await v.play();
    const tick = (now, meta) => {
      if (this._stop) return;
      onFrame({ image: v, t: (meta?.mediaTime ?? v.currentTime) * 1000 });
      if (v.ended) { this.onended?.(); return; }
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick);
      else requestAnimationFrame((ts) => tick(ts, null));
    };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick);
    else requestAnimationFrame((ts) => tick(ts, null));
  }
  stop() { this._stop = true; this.element.pause(); }
}

// 关键点回放：不加载 MediaPipe，按 JSON 里的时间戳输出帧。
export class LandmarksSource {
  constructor({ src, speed = 1, loop = false } = {}) {
    this.kind = 'landmarks'; this.src = src; this.speed = speed; this.loop = loop;
    this.element = null; this.mirrored = false; this._stop = false;
  }
  async start() {
    const r = await fetch(this.src);
    if (!r.ok) throw new SourceError('error', '关键点文件加载失败：' + this.src);
    this.data = await r.json();
    this.mirrored = !!this.data.mirrored; // 数据里的坐标已按 mirrored 修正过，这里仅记录
    this.width = this.data.width; this.height = this.data.height; this.fps = this.data.fps;
    this.frames = this.data.frames;
    return this;
  }
  get frameCount() { return this.frames.length; }
  // 回放：按真实时钟 * speed 推进；回调逐帧不丢帧（落后时连续补发）
  run(onFrame) {
    this._stop = false; let i = 0; const t0 = performance.now(); const base = this.frames[0]?.t ?? 0;
    const tick = () => {
      if (this._stop) return;
      const now = base + (performance.now() - t0) * this.speed;
      while (i < this.frames.length && this.frames[i].t <= now) onFrame(this.frames[i++]);
      if (i >= this.frames.length) { if (this.loop) { return this.run(onFrame); } this.onended?.(); return; }
      requestAnimationFrame(tick);
    };
    tick();
  }
  // 同步一次性遍历（测试用，完全确定）
  *iterate() { for (const f of this.frames) yield f; }
  stop() { this._stop = true; }
}

// 按 URL 参数创建输入源
export function createSourceFromParams(params = new URLSearchParams(location.search)) {
  const input = params.get('input') || 'camera';
  const speed = Number(params.get('speed') || 1);
  if (input === 'video') {
    const mirrored = params.has('mirrored') ? params.get('mirrored') === '1' : undefined;
    return new VideoFileSource({ src: params.get('src'), mirrored: mirrored ?? VIDEO_MIRRORED_DEFAULT, speed, loop: params.get('loop') === '1' });
  }
  if (input === 'landmarks') return new LandmarksSource({ src: params.get('src'), speed, loop: params.get('loop') === '1' });
  return new CameraSource({ facing: resolveCameraFacing(params) });
}

// 测试视频的 mirrored 缺省值（由 A1.4 校准得出：见 DECISIONS.md）
export const VIDEO_MIRRORED_DEFAULT = true;
