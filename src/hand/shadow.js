// 虚拟手影：每只手一个柔和影子 + 指尖小点；手近（掌大）影子更深更小；
// 抓住时变光圈，force 越大光圈越小越亮。纯 DOM，pointer-events:none。
// update(hands, {minDim})：hands = [{ key, x, y, pw, state:'idle'|'pinching'|'grabbing', force, tips:[{x,y}] }]（屏幕 px；pw=掌宽，视频宽度单位）

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function createShadow(parent = document.body) {
  const layer = document.createElement('div');
  layer.id = 'hand-shadow-layer';
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:50;overflow:hidden';
  parent.appendChild(layer);
  const pool = new Map(); // key -> { el, body, dots:[a,b] }

  function make() {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;will-change:transform';
    const body = document.createElement('div');
    body.style.cssText = 'position:absolute;border-radius:50%;transform:translate(-50%,-50%)';
    el.appendChild(body);
    const dots = [0, 1].map(() => {
      const d = document.createElement('div');
      d.style.cssText = 'position:absolute;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:rgba(255,255,255,.9);box-shadow:0 0 4px rgba(0,0,0,.5)';
      el.appendChild(d); return d;
    });
    layer.appendChild(el);
    return { el, body, dots };
  }

  function update(hands, { minDim = Math.min(innerWidth, innerHeight) } = {}) {
    const seen = new Set();
    for (const h of hands) {
      seen.add(h.key);
      let p = pool.get(h.key);
      if (!p) { p = make(); pool.set(h.key, p); }
      p.el.style.display = '';
      p.el.style.transform = `translate(${h.x}px,${h.y}px)`;
      const close = clamp01(((h.pw ?? 0.15) - 0.08) / 0.25);
      let R = minDim * lerp(0.17, 0.07, close);
      const b = p.body.style;
      if (h.state === 'idle' || !h.state) {
        const a = lerp(0.22, 0.5, close);
        b.width = b.height = R * 2 + 'px';
        b.background = `radial-gradient(circle, rgba(0,0,0,${a}) 0%, rgba(0,0,0,${a * 0.5}) 45%, rgba(0,0,0,0) 72%)`;
        b.border = 'none'; b.boxShadow = 'none';
      } else {
        const f = clamp01(h.force ?? 0);
        R *= lerp(0.8, 0.38, f);
        const w = Math.max(2, R * 0.12);
        b.width = b.height = R * 2 + 'px';
        b.background = `radial-gradient(circle, rgba(255,255,255,${lerp(0.05, 0.3, f)}) 0%, rgba(255,255,255,0) 70%)`;
        b.border = `${w}px solid rgba(255,255,255,${lerp(0.45, 1, f)})`;
        b.boxShadow = `0 0 ${lerp(6, 22, f)}px rgba(255,255,255,${lerp(0.3, 0.9, f)}), 0 0 8px rgba(0,0,0,.35)`;
      }
      p.dots.forEach((d, i) => {
        const t = h.tips?.[i];
        if (t && (h.state === 'idle' || !h.state)) { d.style.display = ''; d.style.left = t.x - h.x + 'px'; d.style.top = t.y - h.y + 'px'; }
        else d.style.display = 'none';
      });
    }
    for (const [k, p] of pool) if (!seen.has(k)) p.el.style.display = 'none';
  }

  return { update, layer, destroy() { layer.remove(); pool.clear(); } };
}
