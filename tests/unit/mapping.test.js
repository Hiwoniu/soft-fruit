import { test, expect, describe } from 'vitest';
import { videoToScreen, screenToVideo, palmScale } from '../../src/hand/mapping.js';

const screens = [[390, 844], [844, 390], [768, 1024], [1024, 768], [1920, 1080], [1080, 1920], [1000, 1000]];
const videos = [[1920, 1080], [1080, 1920]];
const near = (a, b) => expect(Math.abs(a - b)).toBeLessThan(1);

describe('front', () => {
  for (const [w, h] of screens) {
    test(`${w}x${h}`, () => {
      const o = { mode: 'front', screenW: w, screenH: h };
      near(videoToScreen({ x: 0.5, y: 0.5 }, o).x, w / 2);
      near(videoToScreen({ x: 0.5, y: 0.5 }, o).y, h / 2);
      // 工作区边界 → 屏幕边界；默认不翻转
      near(videoToScreen({ x: 0.1, y: 0.1 }, o).x, 0);
      near(videoToScreen({ x: 0.9, y: 0.9 }, o).x, w);
      near(videoToScreen({ x: 0.1, y: 0.1 }, o).y, 0);
      near(videoToScreen({ x: 0.9, y: 0.9 }, o).y, h);
      // 性质：用户视角 x 增大（手往右）→ 屏幕 x 增大，y 增大 → 屏幕 y 增大
      expect(videoToScreen({ x: 0.6, y: 0.5 }, o).x).toBeGreaterThan(videoToScreen({ x: 0.4, y: 0.5 }, o).x);
      expect(videoToScreen({ x: 0.5, y: 0.6 }, o).y).toBeGreaterThan(videoToScreen({ x: 0.5, y: 0.4 }, o).y);
      // flipX=true 翻转（喂原始镜头坐标时用）
      expect(videoToScreen({ x: 0.6, y: 0.5 }, { ...o, flipX: true }).x).toBeLessThan(w / 2);
      near(videoToScreen({ x: 0.1, y: 0.5 }, { ...o, flipX: true }).x, w);
      // 往返
      const p = { x: 0.37, y: 0.62 };
      const b = screenToVideo(videoToScreen(p, o), o);
      near(b.x * w, p.x * w); near(b.y * h, p.y * h);
    });
  }
  test('clamp', () => {
    const o = { mode: 'front', screenW: 400, screenH: 800, clamp: true };
    expect(videoToScreen({ x: 0, y: 1 }, o)).toEqual({ x: 0, y: 800 });
  });
  test('自定义工作区', () => {
    const o = { mode: 'front', screenW: 1000, screenH: 500, workArea: { x: 0, y: 0, w: 1, h: 1 } };
    near(videoToScreen({ x: 0.25, y: 0.5 }, o).x, 250);
  });
});

describe('ar (cover)', () => {
  for (const [w, h] of screens) for (const [vw, vh] of videos) {
    test(`screen ${w}x${h} video ${vw}x${vh}`, () => {
      const o = { mode: 'ar', screenW: w, screenH: h, videoW: vw, videoH: vh };
      const s = Math.max(w / vw, h / vh);
      // 中心 → 屏幕中心
      near(videoToScreen({ x: 0.5, y: 0.5 }, o).x, w / 2);
      near(videoToScreen({ x: 0.5, y: 0.5 }, o).y, h / 2);
      // 角点：按 cover 缩放偏移
      near(videoToScreen({ x: 0, y: 0 }, o).x, (w - vw * s) / 2);
      near(videoToScreen({ x: 1, y: 1 }, o).y, (h + vh * s) / 2);
      // 向右移 → 屏幕向右（不翻转）
      expect(videoToScreen({ x: 0.6, y: 0.5 }, o).x).toBeGreaterThan(videoToScreen({ x: 0.4, y: 0.5 }, o).x);
      // 覆盖整个屏幕：至少一个维度恰好贴合
      const tl = videoToScreen({ x: 0, y: 0 }, o), br = videoToScreen({ x: 1, y: 1 }, o);
      expect(tl.x).toBeLessThanOrEqual(0.001); expect(tl.y).toBeLessThanOrEqual(0.001);
      expect(br.x).toBeGreaterThanOrEqual(w - 0.001); expect(br.y).toBeGreaterThanOrEqual(h - 0.001);
      const p = { x: 0.3, y: 0.7 };
      const b = screenToVideo(videoToScreen(p, o), o);
      near(b.x * vw * s, p.x * vw * s); near(b.y * vh * s, p.y * vh * s);
    });
  }
});

describe('palmScale', () => {
  test('无参数为比例因子', () => expect(palmScale(0.2)).toBeCloseTo(1));
  test('front 像素', () => near(palmScale(0.16, { mode: 'front', screenW: 500, screenH: 900 }), 100));
  test('ar 像素', () => near(palmScale(0.1, { mode: 'ar', screenW: 400, screenH: 800, videoW: 1920, videoH: 1080 }), 0.1 * 1920 * (800 / 1080)));
  test('越大越大', () => expect(palmScale(0.3)).toBeGreaterThan(palmScale(0.1)));
});
