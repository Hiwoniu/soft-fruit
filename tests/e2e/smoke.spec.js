import { test, expect } from '@playwright/test';
// A0.2 / A0.3 / G6：原版页面能打开、canvas 非空白、无报错、可断网加载、鼠标可操作
async function variance(page) {
  const buf = await page.locator('canvas#stage').screenshot();
  // 用页面内解码 PNG 计算像素方差
  return page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0, s2 = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i+1] + d[i+2]) / 3; s += v; s2 += v * v; n++; }
    const m = s / n; return s2 / n - m * m;
  }, buf.toString('base64'));
}
test('原版页面打开：canvas 非空白、无报错、外部请求为零', async ({ page, baseURL }) => {
  const errors = []; const external = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/*', r => { const u = r.request().url(); if (u.startsWith(baseURL) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); external.push(u); return r.abort(); });
  await page.goto('/index.html'); await page.click('button[data-toy="crisp"]'); await page.waitForTimeout(3000);
  expect(await variance(page)).toBeGreaterThan(50);
  expect(external).toEqual([]); expect(errors).toEqual([]);
});
test('G6：鼠标按压/拖动不报错', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/index.html'); await page.click('button[data-toy="crisp"]'); await page.waitForTimeout(2000);
  const box = await page.locator('canvas#stage').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 40, cy + 20, { steps: 8 }); await page.waitForTimeout(500); await page.mouse.up();
  expect(errors).toEqual([]);
});
