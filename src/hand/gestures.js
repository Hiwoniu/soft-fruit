// 手势事件层：纯计算，无 DOM、无 three.js。
// createGestureEngine(config).feed(frame) → events[]
// frame: { t, hands:[{ landmarks:[{x,y,z}*21] , ...}] }，t 默认毫秒（config.tScale 可换算）。
// 坐标：事件里 x,y 为 0~1 归一化坐标。输入坐标应已是用户视角（tracker/fixtures 已按 mirrored 修正），引擎默认不翻转；
// 仅当直接喂未修正的原始视频坐标时才设 config.mirrored=true。
// 速度 vx,vy 单位：视频宽度/秒（y 按宽高比换算成宽度单位）；twohand.distance 同为宽度单位。
import { OneEuro2D } from './one-euro.js';
import { DEFAULT_CONFIG, mergeConfig } from './gesture-config.js';

export { DEFAULT_CONFIG };

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const FINGERS = [
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
];

// 取一个关键点，返回宽度单位下的 [x, y]（config.mirrored 时翻转 x）
function pt(lm, i, cfg) {
  const p = lm[i];
  const x = p.x ?? p[0];
  const y = p.y ?? p[1];
  return [cfg.mirrored ? 1 - x : x, (y * cfg.height) / cfg.width];
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// 计算 ratio / curl（与手离镜头远近无关）。rawTips 可传入平滑后的拇指/食指尖。
export function computeMetrics(lm, cfg = DEFAULT_CONFIG, tips = null) {
  const c = mergeConfig(DEFAULT_CONFIG, cfg);
  const P = (i) => pt(lm, i, c);
  const palmWidth = dist(P(5), P(17)) || 1e-6;
  const thumb = tips ? tips.thumb : P(4);
  const index = tips ? tips.index : P(8);
  const ratio = dist(thumb, index) / palmWidth;
  const center = avg([P(0), P(5), P(9), P(17)]);
  const fingerCurls = FINGERS.map(([m, a, b, t]) => {
    const L = dist(P(m), center) + dist(P(m), P(a)) + dist(P(a), P(b)) + dist(P(b), P(t));
    const r = dist(P(t), center) / L;
    return clamp01((c.curl.rOpen - r) / (c.curl.rOpen - c.curl.rFist));
  });
  let curl = fingerCurls.reduce((s, v) => s + v, 0) / 4;
  // 真机俯视「五指合拢抓捏」（五个指尖向掌心上方聚拢成一团，透视下指尖未完全贴到掌根但五指已紧合）：
  // 当其余三指均已明显弯曲(othersMin > 0.34，排除两指捏时中/无名/小指伸直)且五指尖聚拢半径 < 0.56×掌宽时，补偿聚拢弯曲度
  const othersMin = Math.min(fingerCurls[1], fingerCurls[2], fingerCurls[3]);
  if (othersMin > 0.34) {
    const tips5 = [thumb, index, P(12), P(16), P(20)];
    const tc = avg(tips5);
    const spread5 = Math.max(...tips5.map((t) => dist(t, tc))) / palmWidth;
    if (spread5 < 0.56) {
      const bunch = clamp01((0.56 - spread5) / 0.24);
      curl = Math.max(curl, 0.66 + 0.34 * bunch);
    }
  }
  return { ratio, curl, fingerCurls, palmWidth };
}

function avg(ps) {
  let x = 0,
    y = 0;
  for (const p of ps) {
    x += p[0];
    y += p[1];
  }
  return [x / ps.length, y / ps.length];
}

const map01 = (v, lo, hi) => clamp01((v - lo) / (hi - lo));

export function createGestureEngine(userConfig = {}) {
  const cfg = mergeConfig(DEFAULT_CONFIG, userConfig);
  const aspect = cfg.height / cfg.width;
  let nextId = 1;
  let tracks = [];
  let lastMs = 0;

  const toOut = (p) => ({ x: p[0], y: p[1] / aspect });

  function velocity(tr) {
    const h = tr.hist;
    if (h.length < 2) return { vx: 0, vy: 0 };
    const a = h[0],
      b = h[h.length - 1];
    const dt = (b.t - a.t) / 1000;
    if (!(dt > 0)) return { vx: 0, vy: 0 };
    return { vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt };
  }

  function endEvent(tr, type, ms, reason) {
    const v = velocity(tr);
    const o = toOut(tr.point);
    return { type, handId: tr.id, x: o.x, y: o.y, vx: v.vx, vy: v.vy, t: ms, reason };
  }

  function expire(ms, events) {
    tracks = tracks.filter((tr) => {
      if (ms - tr.lastSeen <= cfg.lostMs) return true;
      if (tr.state === 'pinching') events.push(endEvent(tr, 'pinchend', ms, 'lost'));
      else if (tr.state === 'grabbing') events.push(endEvent(tr, 'grabend', ms, 'lost'));
      return false;
    });
  }

  function newTrack(ms) {
    return {
      id: nextId++,
      lastSeen: ms,
      state: 'idle',
      fThumb: new OneEuro2D(cfg.filter),
      fIndex: new OneEuro2D(cfg.filter),
      fPalm: new OneEuro2D(cfg.filter),
      force: 0,
      hist: [],
      point: [0, 0],
      palm: [0, 0],
      metrics: { ratio: 1, curl: 0 },
      fresh: true,
      pinchRun: 0,
      prevCurl: 0,
      lastGrabEnd: -1e9,
      armed: false, // 见过「张开」(ratio>pinch.exit) 之后才允许进入两指捏，避免手刚出现/松拳时的残余低 ratio 误触发
    };
  }

  // MediaPipe 偶尔在真手上「幻觉」出第二只重叠的手：掌心距离 < dupFactor×掌宽 的两只手只留一只
  function dedupe(hands) {
    if (hands.length < 2) return hands;
    const info = hands.map((h) => {
      const lm = h.landmarks;
      const c = avg([0, 5, 17].map((i) => pt(lm, i, cfg)));
      const pw = dist(pt(lm, 5, cfg), pt(lm, 17, cfg));
      const near = tracks.reduce((m, tr) => Math.min(m, dist(c, tr.palm)), Infinity);
      return { h, c, pw, near: near < cfg.matchDist ? near : Infinity, score: h.score ?? 0 };
    });
    const drop = new Set();
    for (let i = 0; i < info.length; i++)
      for (let j = i + 1; j < info.length; j++) {
        if (drop.has(i) || drop.has(j)) continue;
        if (dist(info[i].c, info[j].c) >= cfg.dupFactor * Math.max(info[i].pw, info[j].pw)) continue;
        const a = info[i], b = info[j];
        let loser;
        if (isFinite(a.near) !== isFinite(b.near)) loser = isFinite(a.near) ? j : i;
        else loser = a.score >= b.score ? j : i;
        drop.add(loser);
      }
    return info.filter((_, i) => !drop.has(i)).map((o) => o.h);
  }

  function match(hands, ms) {
    // 贪心最近邻：掌心（0,5,17）原始位置
    const cands = [];
    hands.forEach((h, hi) => {
      const c = avg([0, 5, 17].map((i) => pt(h.landmarks, i, cfg)));
      h._c = c;
      tracks.forEach((tr, ti) => {
        const d = dist(c, tr.palm);
        if (d < cfg.matchDist) cands.push([d, hi, ti]);
      });
    });
    cands.sort((a, b) => a[0] - b[0]);
    const usedH = new Set(),
      usedT = new Set(),
      pairs = [];
    for (const [, hi, ti] of cands) {
      if (usedH.has(hi) || usedT.has(ti)) continue;
      usedH.add(hi);
      usedT.add(ti);
      pairs.push([hands[hi], tracks[ti]]);
    }
    hands.forEach((h, hi) => {
      if (usedH.has(hi)) return;
      const tr = newTrack(ms);
      tracks.push(tr);
      pairs.push([h, tr]);
    });
    return pairs;
  }

  function forceOf(tr, m, state) {
    const f = cfg.force;
    const grabF = map01(m.curl, f.grabLo, f.grabHi);
    const pinchF =
      f.pinchRatioWeight * map01(f.pinchRatioHi - m.ratio, 0, f.pinchRatioHi - f.pinchRatioLo) +
      f.pinchCurlWeight * map01(m.curl, f.pinchCurlLo, f.pinchCurlHi);
    if (state === 'grabbing') return grabF;
    if (state === 'pinching') return pinchF;
    return grabF; // 空闲时只显示握力（张开=0），避免 ratio 偶然低造成假力度
  }

  function pushHist(tr, ms, p) {
    tr.hist.push({ t: ms, x: p[0], y: p[1] });
    while (tr.hist.length > 1 && ms - tr.hist[0].t > cfg.velocityWindowMs) tr.hist.shift();
  }

  function step(tr, h, ms, events) {
    const lm = h.landmarks;
    const ts = ms / 1000;
    const thumb = tr.fThumb.filter(...pt(lm, 4, cfg), ts);
    const index = tr.fIndex.filter(...pt(lm, 8, cfg), ts);
    const palmRaw = avg([0, 5, 17].map((i) => pt(lm, i, cfg)));
    const palm = tr.fPalm.filter(...palmRaw, ts);
    tr.palm = palmRaw;
    tr.lastSeen = ms;
    const m = computeMetrics(lm, cfg, { thumb: [thumb[0], thumb[1]], index: [index[0], index[1]] });
    tr.metrics = m;
    const [, , , pinkyC] = m.fingerCurls;
    const othersMin = Math.min(m.fingerCurls[1], m.fingerCurls[2], pinkyC);

    // 抓住点
    const pinchPt = [(thumb[0] + index[0]) / 2, (thumb[1] + index[1]) / 2];
    const w0 = pt(lm, 0, cfg),
      m9 = pt(lm, 9, cfg);
    const dx = m9[0] - w0[0],
      dy = m9[1] - w0[1];
    const dl = Math.hypot(dx, dy) || 1;
    const k = cfg.grabOffset * m.palmWidth;
    const grabPt = [palm[0] + (dx / dl) * k, palm[1] + (dy / dl) * k];

    let next = tr.state;
    let from = null;
    if (tr.state === 'idle' && m.ratio > cfg.pinch.exit) tr.armed = true;
    if (tr.state === 'idle') {
      if (m.curl > cfg.grab.enter) next = 'grabbing';
      else if (tr.armed && ms - tr.lastGrabEnd >= cfg.pinch.cooldownMs && m.curl - tr.prevCurl < cfg.pinch.maxCurlRise && m.ratio < cfg.pinch.enter && m.curl < cfg.pinch.enterCurlMax && othersMin < cfg.pinch.othersCurlMax) {
        // 连续 confirmFrames 帧满足才进入（滤掉握拳途中拇指食指一闪而过的接触）
        if (++tr.pinchRun >= cfg.pinch.confirmFrames) next = 'pinching';
      } else tr.pinchRun = 0;
    } else if (tr.state === 'pinching') {
      if (m.curl > cfg.grab.enter) {
        next = 'grabbing';
        from = 'pinch';
      } else if (m.ratio > cfg.pinch.exit) next = 'idle';
    } else if (tr.state === 'grabbing') {
      if (m.curl < cfg.grab.exit) next = 'idle';
    }

    tr.prevCurl = m.curl;
    const rawForce = forceOf(tr, m, next === 'idle' ? 'idle' : next);
    tr.force = tr.fresh || next !== tr.state ? rawForce : tr.force + cfg.force.smooth * (rawForce - tr.force);
    tr.fresh = false;
    const force = tr.force;
    const cur = next === 'pinching' ? pinchPt : next === 'grabbing' ? grabPt : tr.state === 'pinching' ? pinchPt : grabPt;

    if (next !== tr.state) {
      if (tr.state === 'pinching') {
        pushHist(tr, ms, pinchPt);
        tr.point = pinchPt;
        events.push(endEvent(tr, 'pinchend', ms, from ? 'tograb' : 'release'));
      } else if (tr.state === 'grabbing') {
        pushHist(tr, ms, grabPt);
        tr.point = grabPt;
        events.push(endEvent(tr, 'grabend', ms, 'release'));
        tr.lastGrabEnd = ms;
      }
      tr.state = next;
      tr.armed = false;
      tr.pinchRun = 0;
      if (next === 'idle') {
        tr.hist = [];
      } else {
        tr.hist = [];
        pushHist(tr, ms, cur);
        tr.point = cur;
        const o = toOut(cur);
        events.push(
          next === 'pinching'
            ? { type: 'pinchstart', handId: tr.id, x: o.x, y: o.y, force, t: ms }
            : { type: 'grabstart', handId: tr.id, x: o.x, y: o.y, force, t: ms, ...(from ? { from } : {}) },
        );
      }
    } else if (tr.state !== 'idle') {
      pushHist(tr, ms, cur);
      tr.point = cur;
      const v = velocity(tr);
      const o = toOut(cur);
      events.push({
        type: tr.state === 'pinching' ? 'pinchmove' : 'grabmove',
        handId: tr.id,
        x: o.x,
        y: o.y,
        force,
        vx: v.vx,
        vy: v.vy,
        t: ms,
      });
    } else {
      tr.point = cur;
    }
  }

  function feed(frame) {
    const ms = frame.t * cfg.tScale;
    lastMs = ms;
    const events = [];
    expire(ms, events);
    const hands = (frame.hands || []).filter((h) => h && h.landmarks && h.landmarks.length >= 21);
    const pairs = match(dedupe(hands), ms);
    pairs.sort((a, b) => a[1].id - b[1].id);
    for (const [h, tr] of pairs) step(tr, h, ms, events);
    // twohand
    const active = tracks.filter((tr) => tr.state !== 'idle' && tr.lastSeen === ms).sort((a, b) => a.id - b.id);
    if (active.length >= 2) {
      const [a, b] = active;
      const dx = b.point[0] - a.point[0],
        dy = b.point[1] - a.point[1];
      events.push({
        type: 'twohand',
        a: a.id,
        b: b.id,
        kinds: [a.state === 'pinching' ? 'pinch' : 'grab', b.state === 'pinching' ? 'pinch' : 'grab'],
        distance: Math.hypot(dx, dy),
        angle: Math.atan2(dy, dx),
        t: ms,
      });
    }
    return events;
  }

  // 结束时调用：让所有进行中的抓取以 reason:'lost' 结束
  function flush(ms = lastMs + cfg.lostMs + 1) {
    return feed({ t: ms / cfg.tScale, hands: [] });
  }

  // 调试用：每只手当前状态
  function snapshot() {
    return tracks.map((tr) => {
      const v = velocity(tr);
      return {
        handId: tr.id,
        state: tr.state,
        ratio: tr.metrics.ratio,
        curl: tr.metrics.curl,
        force: tr.force,
        x: tr.point[0],
        y: tr.point[1] / aspect,
        vx: v.vx,
        vy: v.vy,
      };
    });
  }

  return { feed, flush, snapshot, config: cfg };
}

// 回放一个 fixtures JSON（{width,height,frames}；坐标已是用户视角，不读 fx.mirrored），返回全部事件（含结尾 flush）
export function replayFixture(fx, over = {}) {
  // fixtures/tracker 输出的坐标已是用户视角（已按 mirrored 修正），引擎不再翻转
  const eng = createGestureEngine({ width: fx.width, height: fx.height, ...over });
  const events = [];
  const perFrame = [];
  for (const f of fx.frames) {
    const ev = eng.feed(f);
    events.push(...ev);
    perFrame.push({ t: f.t * eng.config.tScale, events: ev, hands: eng.snapshot() });
  }
  events.push(...eng.flush());
  return { events, perFrame, engine: eng };
}
