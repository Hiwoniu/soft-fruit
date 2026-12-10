// 摄像头前后置无刷新热切换端到端测试（假摄像头）：
// 覆盖：
// 1. 双摄像头下右上角声音按钮旁显示「切换摄像头」（图标+文字提示），单摄像头与非摄像头模式隐藏；
// 2. 点击在 user（前置俯视桌面，mirrored=true，front 工作区映射）与 environment（后置 AR，mirrored=false，cover 映射）间无刷新切换，
//    旧视频流 track 被 stop，新 facingMode 重新 getUserMedia，映射方向均满足「手往用户右移 → 屏幕点右移」；
// 3. localStorage 持久化上次选择，下次打开自动沿用，且 URL ?facing= 参数优先级更高；
// 4. 切换失败（OverconstrainedError / NotAllowedError）时显示提示并自动回退恢复原摄像头，零 console.error / 未处理异常。
import { test, expect } from '@playwright/test';

async function installFakeCameras(page, { deviceCount = 2, failFacing = null, failErrorName = 'OverconstrainedError' } = {}) {
  await page.addInitScript(({ count, initialFailFacing, initialFailErr }) => {
    window.__fakeCam = {
      count,
      failFacing: initialFailFacing,
      failErrorName: initialFailErr,
      calls: [],
      tracks: [],
    };

    function extractFacing(constraints) {
      const fm = constraints?.video?.facingMode;
      if (!fm) return { facing: 'user', exact: false };
      if (typeof fm === 'string') return { facing: fm, exact: false };
      if (typeof fm === 'object') {
        if (fm.exact) return { facing: Array.isArray(fm.exact) ? fm.exact[0] : fm.exact, exact: true };
        if (fm.ideal) return { facing: Array.isArray(fm.ideal) ? fm.ideal[0] : fm.ideal, exact: false };
      }
      return { facing: 'user', exact: false };
    }

    function createCanvasStream(facing, width = 640, height = 480) {
      const cv = document.createElement('canvas');
      cv.width = width;
      cv.height = height;
      const g = cv.getContext('2d');
      let tick = 0;
      const paint = () => {
        g.fillStyle = facing === 'environment' ? '#263829' : '#3a2d24';
        g.fillRect(0, 0, width, height);
        g.fillStyle = '#e8d5b7';
        g.fillRect((tick * 7) % (width - 20), 20, 16, 16);
        tick++;
      };
      paint();
      const stream = cv.captureStream ? cv.captureStream(15) : new MediaStream();
      const rawTracks = stream.getTracks();
      const track = rawTracks[0];
      let stoppedFlag = false;
      const iv = setInterval(() => {
        if (stoppedFlag || (track && track.readyState === 'ended')) {
          clearInterval(iv);
          return;
        }
        paint();
      }, 60);
      const rec = {
        id: window.__fakeCam.tracks.length + 1,
        facing,
        _track: track,
        _isStopped: () => stoppedFlag || (track ? track.readyState === 'ended' : true),
      };
      window.__fakeCam.tracks.push(rec);
      if (track) {
        try {
          const origStop = track.stop.bind(track);
          Object.defineProperty(track, 'stop', {
            configurable: true,
            value: () => {
              stoppedFlag = true;
              clearInterval(iv);
              origStop();
            },
          });
        } catch {}
      }
      return stream;
    }

    const listeners = new Set();
    const mockMediaDevices = {
      async enumerateDevices() {
        const n = window.__fakeCam.count;
        const out = [];
        if (n >= 1) out.push({ kind: 'videoinput', deviceId: 'fake-front', label: 'Fake Front Camera', groupId: 'g1' });
        if (n >= 2) out.push({ kind: 'videoinput', deviceId: 'fake-back', label: 'Fake Back Camera', groupId: 'g2' });
        return out;
      },
      async getUserMedia(constraints) {
        const { facing, exact } = extractFacing(constraints);
        window.__fakeCam.calls.push({ facing, exact, raw: JSON.parse(JSON.stringify(constraints || {})) });
        if (window.__fakeCam.failFacing && facing === window.__fakeCam.failFacing) {
          const err = new Error(`Fake camera error for ${facing}`);
          err.name = window.__fakeCam.failErrorName || 'OverconstrainedError';
          throw err;
        }
        return createCanvasStream(facing, 640, 480);
      },
      addEventListener(type, fn) { if (type === 'devicechange') listeners.add(fn); },
      removeEventListener(type, fn) { if (type === 'devicechange') listeners.delete(fn); },
    };

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      enumerable: true,
      get: () => mockMediaDevices,
    });
  }, { count: deviceCount, initialFailFacing: failFacing, initialFailErr: failErrorName });
}

function collectConsoleErrors(page) {
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  return errs;
}

test.describe('切换摄像头按钮（前后置无刷新热切换）', () => {
  test('双摄像头显示按钮、无刷新切换 user↔environment、停旧流、镜像与映射方向正确、localStorage 记忆与 URL 优先', async ({ page }) => {
    const errs = collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 780 });
    await installFakeCameras(page, { deviceCount: 2 });

    // delegate=cpu 保证无头环境下 MediaPipe 初始化稳定
    await page.goto('index.html?input=camera&delegate=cpu&test=1');
    await page.waitForFunction(() => window.__fruitTest, null, { timeout: 30000 });
    await page.evaluate(() => window.__fruitTest.ready);

    // 1. 按钮显示在右上角声音开关旁边，包含图标与文字及 title 提示
    const camBtn = page.locator('#fruit-cam-switch');
    const soundBtn = page.locator('#fruit-sound');
    await expect(camBtn).toBeVisible();
    await expect(camBtn).toContainText('切换摄像头');
    const title0 = await camBtn.getAttribute('title');
    expect(title0).toContain('前置');

    const camBox = await camBtn.boundingBox();
    const soundBox = await soundBtn.boundingBox();
    expect(camBox).not.toBeNull();
    expect(soundBox).not.toBeNull();
    expect(camBox.x + camBox.width).toBeLessThanOrEqual(soundBox.x + 2);
    expect(Math.abs(camBox.y - soundBox.y)).toBeLessThan(6);

    // 初始状态：user（前置俯视桌面模式）
    await page.evaluate(() => { window.__noReloadSentinel = 'same-page-instance'; });
    const cam0 = await page.evaluate(() => window.__fruitTest.camera());
    expect(cam0).toMatchObject({
      active: true,
      kind: 'camera',
      facing: 'user',
      mirrored: true,
      mappingMode: 'front',
      squishyMode: 'topdown',
      deviceCount: 2,
    });

    // 验证前置俯视映射方向：手机平放镜头朝上，用户手往自己右边移 → 原始传感器 rawX 从大变小(0.70→0.30)，
    // 经 mirrored 翻转 + front 工作区(0.1~0.9)映射后，屏幕像素 X 从左往右增大
    const frontMap = await page.evaluate(() => ({
      userLeft: window.__fruitTest.mapRawPoint(0.70, 0.50),
      userRight: window.__fruitTest.mapRawPoint(0.30, 0.50),
      workAreaLeftEdge: window.__fruitTest.mapRawPoint(0.90, 0.50),
      workAreaRightEdge: window.__fruitTest.mapRawPoint(0.10, 0.50),
    }));
    expect(frontMap.userRight.x).toBeGreaterThan(frontMap.userLeft.x + 150);
    expect(Math.abs(frontMap.workAreaLeftEdge.x - 0)).toBeLessThan(1);
    expect(Math.abs(frontMap.workAreaRightEdge.x - 390)).toBeLessThan(1);

    // 2. 点击切换到后置（environment，AR 模式）：不刷新页面，旧流停止，新流 exact environment
    await camBtn.click();
    await expect.poll(() => page.evaluate(() => window.__fruitTest.camera()?.facing)).toBe('environment');

    const afterToEnv = await page.evaluate(() => ({
      sentinel: window.__noReloadSentinel,
      cam: window.__fruitTest.camera(),
      bodyAr: document.body.classList.contains('ar'),
      arVideoHasStream: !!document.getElementById('arVideo')?.srcObject,
      stored: localStorage.getItem('soft_fruit_camera_facing'),
      calls: window.__fakeCam.calls,
      tracks: window.__fakeCam.tracks.map((t) => ({
        id: t.id,
        facing: t.facing,
        stopped: t._isStopped(),
        readyState: t._track ? t._track.readyState : 'ended',
      })),
      arLeft: window.__fruitTest.mapRawPoint(0.30, 0.50),
      arRight: window.__fruitTest.mapRawPoint(0.70, 0.50),
    }));
    expect(afterToEnv.sentinel).toBe('same-page-instance');
    expect(afterToEnv.cam).toMatchObject({
      active: true,
      facing: 'environment',
      mirrored: false,
      mappingMode: 'ar',
      squishyMode: 'ar',
    });
    expect(afterToEnv.bodyAr).toBe(true);
    expect(afterToEnv.arVideoHasStream).toBe(true);
    expect(afterToEnv.stored).toBe('environment');
    // 旧前置流必须已被 stop，且第二次请求了 exact environment
    expect(afterToEnv.tracks[0]).toMatchObject({ facing: 'user', stopped: true });
    expect(afterToEnv.tracks[1]).toMatchObject({ facing: 'environment', stopped: false });
    expect(afterToEnv.calls[1]).toMatchObject({ facing: 'environment', exact: true });
    // 后置 AR 映射方向：镜头朝向与视线一致，不镜像，rawX 从 0.30→0.70 时屏幕 X 向右增大（object-fit: cover）
    expect(afterToEnv.arRight.x).toBeGreaterThan(afterToEnv.arLeft.x + 300);

    // 3. 刷新页面（URL 不带 facing）：自动沿用 localStorage 里的 environment
    await page.reload();
    await page.waitForFunction(() => window.__fruitTest, null, { timeout: 30000 });
    await page.evaluate(() => window.__fruitTest.ready);
    const afterReload = await page.evaluate(() => ({
      cam: window.__fruitTest.camera(),
      bodyAr: document.body.classList.contains('ar'),
    }));
    expect(afterReload.cam).toMatchObject({ facing: 'environment', mirrored: false, mappingMode: 'ar', squishyMode: 'ar' });
    expect(afterReload.bodyAr).toBe(true);

    // 4. URL 显式指定 ?facing=user 时优先于 localStorage 里的 environment
    await page.goto('index.html?input=camera&facing=user&delegate=cpu&test=1');
    await page.waitForFunction(() => window.__fruitTest, null, { timeout: 30000 });
    await page.evaluate(() => window.__fruitTest.ready);
    const urlOverride = await page.evaluate(() => window.__fruitTest.camera());
    expect(urlOverride).toMatchObject({ facing: 'user', mirrored: true, mappingMode: 'front', squishyMode: 'topdown' });

    const testErrs = await page.evaluate(() => window.__fruitTest.errors());
    expect(testErrs).toEqual([]);
    expect(errs).toEqual([]);
  });

  test('只有一个摄像头或非摄像头回放模式下隐藏「切换摄像头」按钮', async ({ page }) => {
    const errs = collectConsoleErrors(page);
    await installFakeCameras(page, { deviceCount: 1 });

    // 单摄像头：按钮隐藏
    await page.goto('index.html?input=camera&delegate=cpu&test=1');
    await page.waitForFunction(() => window.__fruitTest, null, { timeout: 30000 });
    await page.evaluate(() => window.__fruitTest.ready);
    await expect(page.locator('#fruit-cam-switch')).toBeHidden();
    expect((await page.evaluate(() => window.__fruitTest.camera())).deviceCount).toBe(1);

    // 即使有 2 个摄像头，在 landmarks 回放模式下也不显示切换摄像头按钮
    await page.evaluate(() => { window.__fakeCam.count = 2; });
    await page.goto('index.html?input=landmarks&src=fixtures/landmarks/V01.json&speed=6&test=1');
    await page.waitForFunction(() => window.__fruitTest, null, { timeout: 30000 });
    await page.evaluate(() => window.__fruitTest.ready);
    await expect(page.locator('#fruit-cam-switch')).toBeHidden();

    expect(await page.evaluate(() => window.__fruitTest.errors())).toEqual([]);
    expect(errs).toEqual([]);
  });

  test('切换失败（无该摄像头或无权限）时提示并回退到原摄像头，不进入死状态且零报错', async ({ page }) => {
    const errs = collectConsoleErrors(page);
    await installFakeCameras(page, { deviceCount: 2, failFacing: 'environment', failErrorName: 'OverconstrainedError' });

    await page.goto('index.html?input=camera&delegate=cpu&test=1');
    await page.waitForFunction(() => window.__fruitTest, null, { timeout: 30000 });
    await page.evaluate(() => window.__fruitTest.ready);

    const camBtn = page.locator('#fruit-cam-switch');
    await expect(camBtn).toBeVisible();

    // 第一次失败：OverconstrainedError（没有后置摄像头）
    await camBtn.click();
    const notice = page.locator('#fruit-camera-notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('已回到原摄像头');

    // 验证已回退到原来的 user 摄像头，且未退回纯触摸降级态
    const rollback1 = await page.evaluate(() => ({
      cam: window.__fruitTest.camera(),
      touchFallback: document.body.classList.contains('fruit-touch-fallback'),
      stored: localStorage.getItem('soft_fruit_camera_facing'),
    }));
    expect(rollback1.cam).toMatchObject({
      active: true,
      facing: 'user',
      mirrored: true,
      mappingMode: 'front',
      squishyMode: 'topdown',
    });
    expect(rollback1.touchFallback).toBe(false);
    expect(rollback1.stored).toBeNull();

    // 第二次失败：NotAllowedError（无权限）
    await page.evaluate(() => { window.__fakeCam.failErrorName = 'NotAllowedError'; });
    await camBtn.click();
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('没有该摄像头权限，已回到原摄像头');

    const rollback2 = await page.evaluate(() => ({
      cam: window.__fruitTest.camera(),
      errors: window.__fruitTest.errors(),
    }));
    expect(rollback2.cam).toMatchObject({ active: true, facing: 'user', mirrored: true, squishyMode: 'topdown' });
    expect(rollback2.errors).toEqual([]);
    expect(errs).toEqual([]);
  });
});
