import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const host = 'http://127.0.0.1:4173';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'production' },
});

let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(host);
      if (response.ok) { ready = true; break; }
    } catch {}
    await delay(250);
  }
  assert.equal(ready, true, 'Vite preview server should become ready');

  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/data/**', (route) => route.fulfill({ status: 404, body: 'Map data intentionally disabled in the foundation smoke test' }));
  await page.route('https://cdn.3dassets.dev/**', (route) => route.fulfill({ status: 404, body: 'Remote model intentionally disabled in the foundation smoke test' }));

  await page.goto(host, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#game canvas', { timeout: 15000 });
  await page.waitForFunction(() => {
    const canvas = document.querySelector('#game canvas');
    return canvas && canvas.width > 0 && canvas.height > 0;
  });

  for (const viewport of [
    { width: 320, height: 700 },
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#game canvas');
      return canvas && Math.abs(canvas.getBoundingClientRect().width - window.innerWidth) <= 1;
    }, { timeout: 3000 });
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      canvas: document.querySelector('#game canvas')?.getBoundingClientRect().width ?? 0,
      overflowing: [...document.querySelectorAll('body *')].map((el) => ({ tag: el.tagName, id: el.id, className: typeof el.className === 'string' ? el.className : '', right: Math.round(el.getBoundingClientRect().right), width: Math.round(el.getBoundingClientRect().width), whiteSpace: getComputedStyle(el).whiteSpace })).filter((item) => item.right > window.innerWidth + 1).slice(0, 8),
    }));
    assert.ok(dimensions.document <= dimensions.viewport + 1, `horizontal overflow at ${viewport.width}px: ${JSON.stringify(dimensions)}`);
    assert.ok(Math.abs(dimensions.canvas - viewport.width) <= 1, `canvas should fill ${viewport.width}px viewport`);
    assert.equal(await page.locator('#speed').count(), 1, 'speed HUD should remain mounted');
    assert.equal(await page.locator('[data-control="throttle"]').isVisible(), true, 'accelerator should remain visible');
    assert.equal(await page.locator('[data-control="brake"]').isVisible(), true, 'brake should remain visible');
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-gear="D"]').click();
  assert.equal(await page.locator('[data-gear="D"]').evaluate((el) => el.classList.contains('active')), true);

  const speedBefore = Number(await page.locator('#speed').textContent());
  const accelerator = await page.locator('[data-control="throttle"]').boundingBox();
  assert.ok(accelerator, 'accelerator must have a visible hit target');
  await page.mouse.move(accelerator.x + accelerator.width / 2, accelerator.y + accelerator.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(900);
  await page.mouse.up();
  const speedAfter = Number(await page.locator('#speed').textContent());
  assert.ok(speedAfter > speedBefore, `touch-style accelerator should move the bus (before=${speedBefore}, after=${speedAfter})`);

  await page.keyboard.down('s');
  await page.waitForTimeout(1200);
  await page.keyboard.up('s');
  const stoppedSpeed = Number(await page.locator('#speed').textContent());
  assert.ok(stoppedSpeed < speedAfter, 'keyboard brake should reduce speed');

  await page.locator('#camera').click();
  await page.locator('#horn').click();
  await page.locator('#lights').click();
  assert.deepEqual(pageErrors, [], `browser runtime errors: ${pageErrors.join('; ')}`);
  console.log('Browser foundation smoke test passed: WebGL canvas, six viewport sizes, touch throttle, keyboard brake and HUD controls.');
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}
