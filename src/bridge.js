// bridge：手势事件 → window.squishy 调用。
// 约定：事件坐标=用户视角归一化(0..1)；toScreen(x,y) 给出 {x,y} 屏幕 client 像素（mapping.js 默认不翻转）。
// 触点 id = 'hand:<handId>'。pinchend reason:'tograb' 不 up，等同帧 grabstart(from:'pinch') → switchTool。
// 记录每次抓取是否命中（squishy.down 返回值）：bridge.grabs。

export function createBridge({ squishy, toScreen, onGrab = null }) {
  const active = new Map(); // id -> { tool, hit }
  const grabs = [];         // { handId, tool, hit, t, x, y, from? }
  const pendingToGrab = new Set();
  const idOf = (h) => 'hand:' + h;

  function start(ev, tool) {
    const id = idOf(ev.handId);
    const s = toScreen(ev.x, ev.y);
    const cur = active.get(id);
    if (ev.from === 'pinch' && cur) {
      pendingToGrab.delete(id);
      if (cur.hit) {
        squishy.switchTool(id, 'grab');
        cur.tool = 'grab';
        squishy.setForce(id, ev.force ?? 0);
        grabs.push({ handId: ev.handId, tool, hit: true, t: ev.t, x: s.x, y: s.y, from: 'pinch' });
        return;
      }
      // 之前没抓到：用握重新试一次
    }
    if (cur?.hit) squishy.up(id);
    const hit = !!squishy.down(id, s.x, s.y, tool);
    active.set(id, { tool, hit });
    pendingToGrab.delete(id);
    if (hit) squishy.setForce(id, ev.force ?? 0);
    const rec = { handId: ev.handId, tool, hit, t: ev.t, x: s.x, y: s.y };
    grabs.push(rec);
    onGrab?.(rec);
  }

  function move(ev) {
    const id = idOf(ev.handId);
    const cur = active.get(id);
    if (!cur?.hit) return;
    const s = toScreen(ev.x, ev.y);
    squishy.move(id, s.x, s.y);
    squishy.setForce(id, ev.force ?? 0);
  }

  function end(ev) {
    const id = idOf(ev.handId);
    const cur = active.get(id);
    if (!cur) return;
    if (ev.type === 'pinchend' && ev.reason === 'tograb') { pendingToGrab.add(id); return; }
    if (cur.hit) squishy.up(id);
    active.delete(id);
    pendingToGrab.delete(id);
  }

  function handle(ev) {
    switch (ev.type) {
      case 'pinchstart': return start(ev, 'pinch');
      case 'grabstart': return start(ev, 'grab');
      case 'pinchmove': case 'grabmove': return move(ev);
      case 'pinchend': case 'grabend': return end(ev);
      default: return; // twohand 等：阶段4 起处理
    }
  }

  // 强制释放所有触点（页面切换玩具/结束时）
  function releaseAll() {
    for (const [id, cur] of active) if (cur.hit) squishy.up(id);
    active.clear(); pendingToGrab.clear();
  }

  return { handle, releaseAll, grabs, active, pendingToGrab };
}
