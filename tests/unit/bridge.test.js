import { test, expect } from 'vitest';
import { createBridge } from '../../src/bridge.js';

function mock(hit = true) {
  const calls = [];
  return { calls, squishy: {
    down: (...a) => { calls.push(['down', ...a]); return hit; },
    move: (...a) => calls.push(['move', ...a]), up: (...a) => calls.push(['up', ...a]),
    setForce: (...a) => calls.push(['force', ...a]), switchTool: (...a) => calls.push(['switch', ...a]) } };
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
  const { squishy, calls } = mock(false); const b = createBridge({ squishy, toScreen });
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
