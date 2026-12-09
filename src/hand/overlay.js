// 调试叠加：在 canvas 上画画面 + 两只手的骨架 + 置信度 + 帧率 + 耗时。
export const CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4], [0,5],[5,6],[6,7],[7,8], [5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16], [13,17],[17,18],[18,19],[19,20], [0,17],
];
const COLORS = { Left: '#4fc3f7', Right: '#ffb74d' };

// image 可为 null（关键点回放无画面）。frame 为统一帧格式。mirrored 时画面水平翻转，与已修正的关键点对齐。
export function drawOverlay(canvas, { image = null, frame = null, mirrored = false, fps = 0, debug = false, extra = {} } = {}) {
  const ctx = canvas.getContext('2d'); const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H);
  if (image) {
    ctx.save(); if (mirrored) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    ctx.drawImage(image, 0, 0, W, H); ctx.restore();
  }
  const lw = Math.max(2, W / 240);
  (frame?.hands || []).forEach((h, idx) => {
    const col = COLORS[h.handedness] || '#fff';
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [a, b] of CONNECTIONS) {
      ctx.moveTo(h.landmarks[a].x * W, h.landmarks[a].y * H); ctx.lineTo(h.landmarks[b].x * W, h.landmarks[b].y * H);
    }
    ctx.stroke();
    ctx.fillStyle = '#fff';
    h.landmarks.forEach((p, i) => {
      ctx.beginPath(); ctx.arc(p.x * W, p.y * H, lw * (i === 4 || i === 8 ? 2.2 : 1.4), 0, 6.283); ctx.fill();
    });
    const w = h.landmarks[0];
    ctx.font = `${Math.round(W / 32)}px sans-serif`; ctx.fillStyle = col;
    ctx.fillText(`${h.handedness} ${(h.score * 100).toFixed(0)}%`, Math.min(w.x * W, W - W * 0.25), Math.min(H - 8, w.y * H + W / 18));
  });
  ctx.font = `${Math.round(W / 30)}px monospace`; ctx.fillStyle = '#0f0';
  const lines = [`fps ${fps.toFixed(1)}  hands ${(frame?.hands || []).length}`];
  if (debug) {
    if (frame?.trackMs != null) lines.push(`track ${frame.trackMs.toFixed(1)} ms`);
    if (frame) lines.push(`t ${(frame.t / 1000).toFixed(2)}s`);
    for (const [k, v] of Object.entries(extra)) lines.push(`${k} ${v}`);
  }
  lines.forEach((s, i) => ctx.fillText(s, 8, W / 26 + i * W / 26));
}

export class FpsMeter {
  constructor(n = 30) { this.ts = []; this.n = n; }
  tick() { const now = performance.now(); this.ts.push(now); if (this.ts.length > this.n) this.ts.shift(); }
  get fps() { const a = this.ts; return a.length < 2 ? 0 : (a.length - 1) * 1000 / (a[a.length - 1] - a[0]); }
}
