import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { root, openReplay, waitReplayDone, collect, collectErrors, report, shot } from './phase3-helpers.js';
// 阶段3 A3.6 / A3.7 / A3.8（含 G6）。
test.describe.configure({ mode: 'serial' });
test.use({ viewport: { width: 390, height: 780 } }); // 竖屏手机比例

test('A3.6 捏空不出事：玩具移出手的位置再回放 V03，无触点、无报错', async ({ page }) => {
  const errs = collectErrors(page);
  await openReplay(page, { fixture: 'V03', autoplace: false });
  // 把玩具放到屏幕角落外侧，手（V03 在画面中部）捏不到
  await page.evaluate(() => window.squishy.placeAt(-400, -400));
  await waitReplayDone(page);
  const { samples, events, errors } = await collect(page);
  const touchSamples = samples.filter((s) => s.touches.length > 0).length;
  const pinchstarts = events.filter((e) => e.type === 'pinchstart').length;
  report('A3.6', { pinchstarts, touchSamples, maxPress: Math.max(...samples.map((s) => s.maxPress)) });
  expect(pinchstarts).toBeGreaterThanOrEqual(8); // 手势照常识别
  expect(touchSamples).toBe(0);
  expect(errors).toEqual([]);
  expect(errs).toEqual([]);
});

test('A3.7 画面：默认俯视无摄像头画面，有手影与光圈；debug 有小窗；environment 不报错', async ({ page }) => {
  const errs = collectErrors(page);
  // 1) 默认模式，空镜头（V01）作基线，再用 V05 在握拳时截图
  await openReplay(page, { fixture: 'V01', autoplace: false, hook: false });
  await waitReplayDone(page);
  await page.waitForTimeout(500);
  const base = await page.screenshot({ path: shot('A3.7-empty.png') });
  const vis = await page.evaluate(() => [...document.querySelectorAll('video')].filter((v) => { const r = v.getBoundingClientRect(); const cs = getComputedStyle(v); return r.width > 4 && r.height > 4 && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0'; }).length);
  report('A3.7-video-visible-default', vis);
  expect(vis).toBe(0);

  // 2) 握拳（V05）：在第一次 grabstart 之后截图（光圈）；之前张开手时截图（手影）
  const page2 = await page.context().newPage();
  const errs2 = collectErrors(page2);
  await openReplay(page2, { fixture: 'V05', autoplace: true });
  await page2.waitForFunction(() => window.__fruitTest.events().some((e) => e.type === 'grabstart') && window.squishy.state().touches.length > 0, null, { timeout: 60000 });
  await page2.waitForTimeout(300);
  const grabShot = await page2.screenshot({ path: shot('A3.7-grab.png') });
  const st = await page2.evaluate(() => window.squishy.state());
  report('A3.7-grab-state', { touches: st.touches.length, mode: st.mode });
  // 手影/光圈确实画出来了：与空镜头基线的像素差明显
  const diff = await page2.evaluate(async ([a, b]) => {
    const load = async (u8) => { const img = new Image(); img.src = 'data:image/png;base64,' + u8; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const A = await load(a), B = await load(b); let n = 0;
    for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 60) n++;
    return n / (A.length / 4);
  }, [base.toString('base64'), grabShot.toString('base64')]);
  report('A3.7-pixel-diff-grab-vs-empty', diff);
  expect(diff).toBeGreaterThan(0.01);
  const mode = await page2.evaluate(() => window.squishy.mode);
  expect(mode).toBe('topdown');
  expect(errs2).toEqual([]);
  await page2.close();

  // 3) debug=1：角落有摄像头小窗（<50% 宽，贴近某一角）
  const page3 = await page.context().newPage();
  const errs3 = collectErrors(page3);
  await openReplay(page3, { fixture: 'V03', debug: true, autoplace: true, hook: false });
  await page3.waitForTimeout(1500);
  await page3.screenshot({ path: shot('A3.7-debug.png') });
  const box = await page3.evaluate(() => {
    const vp = { w: innerWidth, h: innerHeight };
    const cands = [...document.querySelectorAll('video, canvas')].filter((e) => e.id !== 'stage').map((e) => {
      const r = e.getBoundingClientRect();
      const pr = e.parentElement ? e.parentElement.getBoundingClientRect() : r;
      return { tag: e.tagName, x: r.x, y: r.y, w: r.width, h: r.height, px: pr.x, py: pr.y, pw: pr.width, ph: pr.height };
    }).filter((r) => r.w > 20 && r.h > 20);
    return { vp, cands };
  });
  report('A3.7-debug-elements', box);
  const corner = box.cands.find((r) =>
    r.w < box.vp.w * 0.6 && r.h < box.vp.h * 0.6 &&
    (r.px < 30 || r.px + r.pw > box.vp.w - 30) &&
    (r.py < 80 || r.py + r.ph > box.vp.h - 80),
  );
  expect(corner, 'debug=1 时角落应有摄像头小窗').toBeTruthy();
  expect(errs3).toEqual([]);
  await page3.close();

  // 4) ?facing=environment：能打开、无报错，AR 模式
  const page4 = await page.context().newPage();
  const errs4 = collectErrors(page4);
  await openReplay(page4, { fixture: 'V03', facing: 'environment', autoplace: true, hook: false });
  await page4.waitForTimeout(2000);
  await page4.screenshot({ path: shot('A3.7-environment.png') });
  const mode4 = await page4.evaluate(() => window.squishy.mode);
  report('A3.7-environment-mode', mode4);
  expect(mode4).toBe('ar');
  expect(errs4).toEqual([]);
  await page4.close();
  expect(errs).toEqual([]);
});

test('A3.8 补丁记录与 G6：UPSTREAM-PATCHES.md 有内容；鼠标捏/压/戳仍可用', async ({ page }) => {
  const f = path.join(root, 'UPSTREAM-PATCHES.md');
  expect(fs.existsSync(f)).toBe(true);
  const md = fs.readFileSync(f, 'utf8');
  const items = (md.match(/^#{2,3} |^\d+\. |^- |^\| *\d+ *\|/gm) || []).length;
  report('A3.8-patches', { bytes: md.length, items });
  expect(md.length).toBeGreaterThan(300);
  expect(items).toBeGreaterThanOrEqual(5);

  const errs = collectErrors(page);
  // 1) 无参数正式模式：直接显示默认水果桌面，鼠标可压/捏/戳
  await page.goto('index.html');
  await page.waitForFunction(() => window.squishy, null, { timeout: 15000 });
  await page.evaluate(() => window.squishy.ready);
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('button')) {
      if (/开始|知道|关闭|跳过|体验/.test(el.textContent || '')) el.click();
    }
  }).catch(() => {});
  const box = await page.locator('canvas#stage').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.waitForTimeout(900);
  const pressed = await page.evaluate(() => window.squishy.state().maxPress);
  await page.mouse.up();
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 55, cy + 25, { steps: 10 }); await page.waitForTimeout(250); await page.mouse.up();
  await page.mouse.click(cx - 25, cy - 18);
  await page.waitForTimeout(300);

  // 2) ?classic=1 原版卡片菜单仍正常
  await page.goto('index.html?classic=1');
  await page.click('button[data-toy="crisp"]');
  await page.waitForTimeout(1500);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.waitForTimeout(800);
  const classicPressed = await page.evaluate(() => window.squishy.state().maxPress);
  await page.mouse.up();

  report('G6', { maxPressWhilePressed: pressed, classicPressed });
  expect(pressed).toBeGreaterThan(0.05);
  expect(classicPressed).toBeGreaterThan(0.05);
  expect(errs).toEqual([]);
});

test('G3 全部场景结束时 __fruitTest.errors() 为空（V01/V02/V08 补充回放）', async ({ page }) => {
  for (const id of ['V01', 'V02', 'V08']) {
    await openReplay(page, { fixture: id, speed: 4, hook: false, autoplace: true });
    await waitReplayDone(page);
    const errors = await page.evaluate(() => window.__fruitTest.errors());
    report('G3-' + id, errors);
    expect(errors).toEqual([]);
  }
});
