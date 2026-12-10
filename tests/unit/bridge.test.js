import { test, expect } from 'vitest';
import { createBridge } from '../../src/bridge.js';

function mock({ hit = true, toy = 'crisp', canBurst = false } = {}) {
  const calls = [];
  let burstActive = false;
  return {
    calls,
    get burstActive() { return burstActive; },
    squishy: {
      down: (...a) => { calls.push(['down', ...a]); return hit; },
      move: (...a) => calls.push(['move', ...a]),
      up: (...a) => calls.push(['up', ...a]),
      setForce: (...a) => calls.push(['force', ...a]),
      switchTool: (...a) => calls.push(['switch', ...a]),
      state: () => ({ toy, name: toy, burst: burstActive }),
      canBurst: () => canBurst && !burstActive,
      burst: (arg) => {
        if (!canBurst || burstActive) return false;
        burstActive = true;
        calls.push(['burst', arg]);
        return true;
      },
      respawn: () => {
        burstActive = false;
        calls.push(['respawn']);
      },
    },
  };
}
const toScreen = (x, y) => ({ x: x * 1000, y: y * 500 });

test('pinch 全流程', () => {
  const { squishy, calls } = mock(); const b = createBridge({ squishy, toScreen });
  b.handle({ type: 'pinchstart', handId: 1, x: .5, y: .5, force: .2, t: 0 });
  b.handle({ type: 'pinchmove', handId: 1, x: .6, y: .5, force: .8, t: 33 });
  b.handle({ type: 'pinchend', handId: 1, x: .6, y: .5, reason: 'release', t: 66 });
  expect(calls).toEqual([['down', 'hand:1', 500, 250, 'pinch'], ['force', 'hand:1', .2],
    ['move', 'hand:1', 600, 250], ['force', 'hand:1', .8], ['up', 'hand:1']]);
  expect(b.grabs[0].hit).toBe(true); expect(b.active.size).toBe(0);
});
test('tograb 不 up，switchTool', () => {
  const { squishy, calls } = mock(); const b = createBridge({ squishy, toScreen });
  b.handle({ type: 'pinchstart', handId: 1, x: .5, y: .5, force: .5, t: 0 });
  b.handle({ type: 'pinchend', handId: 1, x: .5, y: .5, reason: 'tograb', t: 10 });
  b.handle({ type: 'grabstart', handId: 1, x: .5, y: .5, force: .6, from: 'pinch', t: 10 });
  expect(calls.some((c) => c[0] === 'up')).toBe(false);
  expect(calls).toContainEqual(['switch', 'hand:1', 'grab']);
  b.handle({ type: 'grabend', handId: 1, x: .5, y: .5, reason: 'release', t: 50 });
  expect(calls.at(-1)).toEqual(['up', 'hand:1']);
});
test('未命中：记录 hit=false，后续不调用', () => {
  const { squishy, calls } = mock({ hit: false }); const b = createBridge({ squishy, toScreen });
  b.handle({ type: 'grabstart', handId: 2, x: .1, y: .1, force: 1, t: 0 });
  b.handle({ type: 'grabmove', handId: 2, x: .2, y: .1, force: 1, t: 10 });
  b.handle({ type: 'grabend', handId: 2, reason: 'lost', t: 20 });
  expect(calls).toEqual([['down', 'hand:2', 100, 50, 'grab']]);
  expect(b.grabs[0].hit).toBe(false);
});
test('releaseAll 与忽略 twohand', () => {
  const { squishy, calls } = mock(); const b = createBridge({ squishy, toScreen });
  b.handle({ type: 'grabstart', handId: 1, x: .5, y: .5, force: 0, t: 0 });
  b.handle({ type: 'twohand', a: 1, b: 2, kinds: ['grab', 'grab'], distance: .1, angle: 0, t: 1 });
  b.releaseAll();
  expect(calls.filter((c) => c[0] === 'up')).toHaveLength(1);
});

test('阶段5：葡萄 grab 甩手高速触发 burst，且 >=350ms 后新 grabstart 自动 respawn', () => {
  const { squishy, calls } = mock({ toy: 'grape', canBurst: true });
  const b = createBridge({ squishy, toScreen });
  b.handle({ type: 'grabstart', handId: 1, x: .5, y: .5, force: .5, t: 0 });
  b.handle({ type: 'grabmove', handId: 1, x: .5, y: .5, force: .85, vx: 0.1, vy: 0.1, t: 100 });
  expect(calls.some((c) => c[0] === 'burst')).toBe(false);
  b.handle({ type: 'grabmove', handId: 1, x: .6, y: .5, force: .88, vx: 0.9, vy: 0.2, t: 150 });
  expect(calls.filter((c) => c[0] === 'burst')).toHaveLength(1);
  b.handle({ type: 'grabend', handId: 1, x: .6, y: .5, vx: 1.0, vy: 0.2, reason: 'release', t: 200 });
  // 间隔 >=350ms 后新 grabstart 先 respawn
  b.handle({ type: 'grabstart', handId: 1, x: .5, y: .5, force: .8, t: 600 });
  expect(calls.filter((c) => c[0] === 'respawn')).toHaveLength(1);
  // 原地 force>0.6 持续 >=300ms 填满进度环并再次爆开
  b.handle({ type: 'grabmove', handId: 1, x: .5, y: .5, force: .68, vx: 0.02, vy: 0.01, t: 750 });
  expect(b.getBurstProgress(1)).toBeCloseTo(0.5, 2);
  expect(calls.filter((c) => c[0] === 'burst')).toHaveLength(1);
  b.handle({ type: 'grabmove', handId: 1, x: .5, y: .5, force: .72, vx: 0.02, vy: 0.01, t: 910 });
  expect(calls.filter((c) => c[0] === 'burst')).toHaveLength(2);
});

test('阶段5：<150ms 的短暂 pinch 不触发通用爆开，>=150ms 的快速加力触发通用爆开', () => {
  const { squishy, calls } = mock({ toy: 'grape', canBurst: true });
  const b = createBridge({ squishy, toScreen });
  // 100ms 内的短 pinch 即使涨到 0.95 也不爆
  b.handle({ type: 'pinchstart', handId: 1, x: .5, y: .5, force: .3, t: 0 });
  b.handle({ type: 'pinchmove', handId: 1, x: .5, y: .5, force: .96, vx: 0, vy: 0, t: 80 });
  b.handle({ type: 'pinchend', handId: 1, x: .5, y: .5, reason: 'release', t: 100 });
  expect(calls.some((c) => c[0] === 'burst')).toBe(false);

  // >=150ms 且在 150ms 窗口内从 <0.50 涨到 >0.92 时触发
  b.handle({ type: 'pinchstart', handId: 1, x: .5, y: .5, force: .35, t: 500 });
  b.handle({ type: 'pinchmove', handId: 1, x: .5, y: .5, force: .42, vx: 0, vy: 0, t: 620 });
  b.handle({ type: 'pinchmove', handId: 1, x: .5, y: .5, force: .95, vx: 0.3, vy: 0, t: 680 });
  expect(calls.filter((c) => c[0] === 'burst')).toHaveLength(1);
});
