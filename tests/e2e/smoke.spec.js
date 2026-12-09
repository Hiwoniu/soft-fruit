import { test, expect } from '@playwright/test';
// A0.2 / A0.3 / G6（阶段 5 适配）：
// 1) 无参数正式模式直接显示俯视水果桌面（默认 grape），canvas 非空白、断网零外部请求、零 console.error / pageerror
// 2) G6：无参数下鼠标戳、捏、压三种操作仍可用（maxPress > 0.05），且 ?classic=1 原版 30 捏捏卡片菜单仍可打开操作
async function variance(page) {
  const buf = await page.locator('canvas#stage').screenshot();
  return page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0, s2 = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i+1] + d[i+2]) / 3; s += v; s2 += v * v; n++; }
    const m = s / n; return s2 / n - m * m;
  }, buf.toString('base64'));
}

async function dismissGuideIfAny(page) {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('button, [data-dismiss-guide], .fruit-guide')) {
      if (/开始|知道|关闭|跳过|体验/.test(el.textContent || '') && el.tagName === 'BUTTON') el.click();
    }
  }).catch(() => {});
}

test('正式模式打开：canvas 非空白、无报错、外部请求为零（A0.2 / A0.3）', async ({ page, baseURL }) => {
  const errors = []; const external = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith(baseURL) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    external.push(u);
    return r.abort();
  });
  await page.goto('index.html');
  await page.waitForFunction(() => window.squishy, null, { timeout: 15000 });
  await page.evaluate(() => window.squishy.ready);
  await page.waitForTimeout(1500);
  expect(await variance(page)).toBeGreaterThan(50);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('G6：无参数正式模式下鼠标戳/捏/压可用，且 ?classic=1 原版卡片仍正常', async ({ page }) => {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));

  // 1) 无参数正式模式：直接显示水果，鼠标可压/捏/戳
  await page.goto('index.html');
  await page.waitForFunction(() => window.squishy, null, { timeout: 15000 });
  await page.evaluate(() => window.squishy.ready);
  await page.waitForTimeout(1000);
  await dismissGuideIfAny(page);
  const box = await page.locator('canvas#stage').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.waitForTimeout(700);
  const pressedFormal = await page.evaluate(() => window.squishy.state().maxPress);
  await page.mouse.move(cx + 40, cy + 20, { steps: 8 });
  await page.waitForTimeout(250);
  await page.mouse.up();
  await page.mouse.click(cx - 20, cy - 15);
  expect(pressedFormal).toBeGreaterThan(0.05);

  // 2) ?classic=1 原版 30 捏捏卡片菜单
  await page.goto('index.html?classic=1');
  await page.click('button[data-toy="crisp"]');
  await page.waitForTimeout(1500);
  const box2 = await page.locator('canvas#stage').boundingBox();
  const cx2 = box2.x + box2.width / 2, cy2 = box2.y + box2.height / 2;
  await page.mouse.move(cx2, cy2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  const pressedClassic = await page.evaluate(() => window.squishy.state().maxPress);
  await page.mouse.up();
  expect(pressedClassic).toBeGreaterThan(0.05);
  expect(errors).toEqual([]);
});
