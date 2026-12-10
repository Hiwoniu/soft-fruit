import { describe, test, expect, beforeEach, vi } from 'vitest';
import {
  CAMERA_FACING_STORAGE_KEY,
  resolveCameraFacing,
  saveCameraFacing,
  countVideoInputs,
} from '../../src/hand/sources.js';

describe('摄像头 facing 优先级与设备枚举辅助函数', () => {
  let store;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
    });
  });

  test('默认无参数且无 localStorage 时返回 user', () => {
    expect(resolveCameraFacing(new URLSearchParams(''))).toBe('user');
  });

  test('无 URL facing 参数时沿用 localStorage 记忆', () => {
    saveCameraFacing('environment');
    expect(store.get(CAMERA_FACING_STORAGE_KEY)).toBe('environment');
    expect(resolveCameraFacing(new URLSearchParams(''))).toBe('environment');
  });

  test('URL 里的 facing 参数优先于 localStorage', () => {
    saveCameraFacing('environment');
    expect(resolveCameraFacing(new URLSearchParams('facing=user'))).toBe('user');
    saveCameraFacing('user');
    expect(resolveCameraFacing(new URLSearchParams('facing=environment'))).toBe('environment');
  });

  test('countVideoInputs 只统计 videoinput 设备数量', async () => {
    vi.stubGlobal('navigator', {
      mediaDevices: {
        enumerateDevices: async () => [
          { kind: 'audioinput', deviceId: 'a1' },
          { kind: 'videoinput', deviceId: 'v1' },
          { kind: 'videoinput', deviceId: 'v2' },
        ],
      },
    });
    expect(await countVideoInputs()).toBe(2);
  });
});
