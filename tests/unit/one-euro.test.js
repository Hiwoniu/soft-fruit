import { describe, it, expect } from 'vitest';
import { OneEuro, OneEuro2D } from '../../src/hand/one-euro.js';

describe('OneEuro', () => {
  it('首个值原样返回，常量输入保持不变', () => {
    const f = new OneEuro({ minCutoff: 1, beta: 0 });
    expect(f.filter(5, 0)).toBe(5);
    for (let i = 1; i < 30; i++) expect(f.filter(5, i / 30)).toBeCloseTo(5, 10);
  });
  it('平滑噪声：输出方差明显小于输入', () => {
    const f = new OneEuro({ minCutoff: 1, beta: 0 });
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const out = [], inp = [];
    for (let i = 0; i < 300; i++) {
      const v = rnd() * 0.01;
      inp.push(v);
      out.push(f.filter(v, i / 30));
    }
    const sd = (a) => Math.sqrt(a.reduce((x, y) => x + y * y, 0) / a.length);
    expect(sd(out.slice(30))).toBeLessThan(sd(inp) * 0.5);
  });
  it('beta 越大，快速运动时滞后越小', () => {
    const run = (beta) => {
      const f = new OneEuro({ minCutoff: 1, beta, dCutoff: 1 });
      let y = 0;
      for (let i = 0; i <= 30; i++) y = f.filter(i / 30, i / 30); // 1 单位/秒的斜坡
      return 1 - y;
    };
    expect(run(10)).toBeLessThan(run(0));
  });
  it('时间不前进时返回上一值', () => {
    const f = new OneEuro();
    f.filter(1, 1);
    expect(f.filter(9, 1)).toBe(1);
  });
  it('2D 版本分别滤波', () => {
    const f = new OneEuro2D({ minCutoff: 1, beta: 0 });
    f.filter(0, 0, 0);
    const [x, y] = f.filter(1, 0, 1 / 30);
    expect(x).toBeGreaterThan(0);
    expect(y).toBe(0);
  });
});
