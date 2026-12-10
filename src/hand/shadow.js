// 虚拟手影 + 爆开进度环：
// - 空闲：柔和手影 + 指尖小点；手影基础半径至少覆盖 1.5 倍水果半径，提示可抓取范围；
// - 捏住/握住：变为明亮光圈（随 force 收紧增亮），外圈叠加 SVG 环形进度条（随 burstProgress 0→1 填满，填满即爆）。
// update(hands, { minDim, fruitRadiusPx })：
// hands = [{ key, x, y, pw, state:'idle'|'pinching'|'grabbing', force, burstProgress, hit, tips:[{x,y}] }]

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const SVG_NS = 'http://www.w3.org/2000/svg';
const CIRC = 2 * Math.PI * 44; // r = 44 in 100x100 viewBox

export function createShadow(parent = document.body) {
  const layer = document.createElement('div');
  layer.id = 'hand-shadow-layer';
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:50;overflow:hidden';
  parent.appendChild(layer);
  const pool = new Map(); // key -> { el, body, svg, ringBg, ringArc, dots:[a,b] }

  function make() {
    const el = document.createElement('div');
    el.className = 'hand-halo-item';
    el.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;will-change:transform';
    const body = document.createElement('div');
    body.className = 'hand-halo-body';
    body.style.cssText = 'position:absolute;border-radius:50%;transform:translate(-50%,-50%)';
    el.appendChild(body);

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('class', 'hand-burst-ring');
    svg.style.cssText = 'position:absolute;transform:translate(-50%,-50%) rotate(-90deg);overflow:visible;display:none';

    const ringBg = document.createElementNS(SVG_NS, 'circle');
    ringBg.setAttribute('cx', '50');
    ringBg.setAttribute('cy', '50');
    ringBg.setAttribute('r', '44');
    ringBg.setAttribute('fill', 'none');
    ringBg.setAttribute('stroke', 'rgba(255,255,255,0.28)');
    ringBg.setAttribute('stroke-width', '7');

    const ringArc = document.createElementNS(SVG_NS, 'circle');
    ringArc.setAttribute('class', 'hand-burst-arc');
    ringArc.setAttribute('cx', '50');
    ringArc.setAttribute('cy', '50');
    ringArc.setAttribute('r', '44');
    ringArc.setAttribute('fill', 'none');
    ringArc.setAttribute('stroke', '#ffb703');
    ringArc.setAttribute('stroke-width', '8');
    ringArc.setAttribute('stroke-linecap', 'round');
    ringArc.setAttribute('stroke-dasharray', CIRC.toFixed(2));
    ringArc.setAttribute('stroke-dashoffset', CIRC.toFixed(2));

    svg.append(ringBg, ringArc);
    el.appendChild(svg);

    const dots = [0, 1].map(() => {
      const d = document.createElement('div');
      d.style.cssText = 'position:absolute;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:rgba(255,255,255,.9);box-shadow:0 0 4px rgba(0,0,0,.5)';
      el.appendChild(d);
      return d;
    });
    layer.appendChild(el);
    return { el, body, svg, ringBg, ringArc, dots };
  }

  function update(hands, { minDim = Math.min(innerWidth, innerHeight), fruitRadiusPx = 0 } = {}) {
    const seen = new Set();
    const catchR = fruitRadiusPx > 0 ? fruitRadiusPx * 1.5 : 0;
    for (const h of hands) {
      seen.add(h.key);
      let p = pool.get(h.key);
      if (!p) { p = make(); pool.set(h.key, p); }
      p.el.style.display = '';
      p.el.style.transform = `translate(${h.x}px,${h.y}px)`;
      const close = clamp01(((h.pw ?? 0.15) - 0.08) / 0.25);
      // 光圈半径扩大到至少水果半径的 1.5 倍，让用户直观看到有效抓取范围
      let R = Math.max(minDim * lerp(0.17, 0.08, close), catchR);
      const b = p.body.style;
      const prog = clamp01(h.burstProgress ?? 0);
      p.el.dataset.progress = prog.toFixed(3);
      p.el.dataset.state = h.state || 'idle';

      if (h.state === 'idle' || !h.state) {
        const a = lerp(0.22, 0.48, close);
        b.width = b.height = R * 2 + 'px';
        b.background = `radial-gradient(circle, rgba(0,0,0,${a}) 0%, rgba(0,0,0,${a * 0.5}) 48%, rgba(0,0,0,0) 74%)`;
        b.border = '1.5px dashed rgba(255,255,255,0.22)';
        b.boxShadow = 'none';
        p.svg.style.display = 'none';
      } else {
        const f = clamp01(h.force ?? 0);
        const haloR = R * lerp(0.95, 0.56, f);
        const w = Math.max(2.5, haloR * 0.10);
        b.width = b.height = haloR * 2 + 'px';
        b.background = `radial-gradient(circle, rgba(255,255,255,${lerp(0.08, 0.34, f)}) 0%, rgba(255,255,255,0) 72%)`;
        b.border = `${w}px solid rgba(255,255,255,${lerp(0.5, 1, f)})`;
        b.boxShadow = `0 0 ${lerp(8, 24, f)}px rgba(255,255,255,${lerp(0.35, 0.92, f)}), 0 0 8px rgba(0,0,0,.35)`;

        if (h.hit && prog > 0.01) {
          const ringD = (haloR + 10) * 2;
          p.svg.style.display = 'block';
          p.svg.style.width = ringD + 'px';
          p.svg.style.height = ringD + 'px';
          const off = CIRC * (1 - prog);
          p.ringArc.setAttribute('stroke-dashoffset', off.toFixed(2));
          // 随进度由暖金渐变到炽烈橙红，填满即爆
          const hue = Math.round(lerp(44, 8, prog));
          p.ringArc.setAttribute('stroke', `hsl(${hue}, 100%, 56%)`);
          p.svg.style.filter = `drop-shadow(0 0 ${Math.round(4 + prog * 10)}px hsla(${hue},100%,55%,0.85))`;
        } else {
          p.svg.style.display = 'none';
          p.ringArc.setAttribute('stroke-dashoffset', CIRC.toFixed(2));
        }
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
