import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4226;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/weather-stations');
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  let reqPath = req.url.split('?')[0];
  if (reqPath === '/') reqPath = '/index.html';
  const filePath = path.join(DIST_DIR, reqPath);
  const file =
    fs.existsSync(filePath) && fs.statSync(filePath).isFile()
      ? filePath
      : path.join(DIST_DIR, 'index.html');
  res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
async function enterMarsWorld(page) {
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });

  await page.locator('[data-testid="main-menu"]').waitFor({ state: 'visible', timeout: 10000 });
  await page.locator('[data-testid="start-mission-btn"]').click();

  for (const sel of [
    '[data-testid="skip-prologue-btn"]',
    '[data-testid="moon-skip-btn"]',
    '[data-testid="crash-skip-btn"]',
  ]) {
    try {
      const btn = page.locator(sel);
      await btn.waitFor({ state: 'visible', timeout: 3000 });
      await btn.click();
    } catch {}
  }

  await page.locator('[data-testid="world-canvas"]').waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForTimeout(450);
  await dismissNovaDialogue(page);
}

async function dismissNovaDialogue(page) {
  const novaDismiss = page
    .locator('[data-testid="nova-dialogue-action-btn"], [data-testid="nova-dialogue-dismiss-btn"]')
    .first();
  if (await novaDismiss.isVisible().catch(() => false)) {
    await novaDismiss.click();
  }
  await page.waitForTimeout(300);
}

const wx = (page) => page.evaluate(() => window.__getWeatherStations?.());
const rp = (page) => page.evaluate(() => window.__getResearchPoints?.() ?? 0);
const bubble = (page) => page.evaluate(() => document.querySelector('[data-testid="nova-bubble-text"]')?.textContent || '');

/** Presses interact (desktop E key, phone tap) in the page as soon as `when` holds for the repair state. */
async function pressWhen(page, isMobile, when) {
  await page.evaluate(
    ([mobile, cond]) =>
      new Promise((resolve, reject) => {
        const test = new Function('r', `return (${cond})(r);`);
        const started = performance.now();
        const tick = () => {
          const r = window.__getWeatherStations?.().repair;
          if (r && r.flashS === 0 && test(r)) {
            if (mobile) {
              document.querySelector('[data-testid="touch-interact-btn"]')?.click();
            } else {
              window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
              window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', key: 'e', bubbles: true }));
            }
            resolve(true);
            return;
          }
          if (performance.now() - started > 8000) {
            reject(new Error('Timed out waiting for the needle'));
            return;
          }
          requestAnimationFrame(tick);
        };
        tick();
      }),
    [isMobile, when.toString()],
  );
  await page.waitForTimeout(120);
}

const inZone = (r) => {
  const mid = r.zoneStart + r.zoneWidth / 2;
  return Math.abs(r.needle - mid) < r.zoneWidth * 0.2;
};
const farFromZone = (r) => r.needle < r.zoneStart - 0.1 || r.needle > r.zoneStart + r.zoneWidth + 0.1;

async function interact(page, isMobile) {
  if (isMobile) await page.locator('[data-testid="touch-interact-btn"]').click();
  else await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
}

async function runPass(browser, { name, width, height, isMobile }) {
  console.log(`\n======================================================`);
  console.log(`Weather Station QA Pass: ${name.toUpperCase()} (${width}x${height})`);
  console.log(`======================================================`);

  const context = await browser.newContext({ viewport: { width, height }, hasTouch: isMobile, isMobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  try {
    await enterMarsWorld(page);
    await page.waitForTimeout(500);
    const initial = await wx(page);
    const player0 = await page.evaluate(() => window.__getPlayer?.());
    if (!initial || initial.stations.length < 5) throw new Error(`Expected 5-6 stations, got ${JSON.stringify(initial)}`);
    for (const s of initial.stations) {
      const d = Math.hypot(s.worldX - player0.x, s.worldY - player0.y) / 16;
      if (d < 12 || d > 110) throw new Error(`Station ${s.id} is ${d.toFixed(1)} tiles from the start`);
    }
    if (initial.forecastS !== null) throw new Error('Forecast shown before any station is repaired');
    console.log(`  [PASS] ${initial.stations.length} stations placed around the landing site (${initial.stations.map((s) => s.id).join(', ')})`);

    // Start a repair
    await page.evaluate(() => window.__teleportToWeatherStation?.(0));
    await page.waitForTimeout(300);
    const promptSel = isMobile ? '[data-testid="touch-interact-btn"]' : '[data-testid="interact-prompt"]';
    const prompt = page.locator(promptSel);
    await prompt.waitFor({ state: 'visible', timeout: 3000 });
    if (!/REPAIR/.test((await prompt.textContent()) || '')) throw new Error(`Unexpected prompt: ${await prompt.textContent()}`);
    const rp0 = await rp(page);
    await interact(page, isMobile);
    let st = await wx(page);
    if (!st.repair) throw new Error('Repair did not start');
    if (!(await bubble(page)).includes('weather mast')) throw new Error(`No repair intro bubble: ${await bubble(page)}`);
    console.log('  [PASS] Repair starts with NOVA explaining the gauge');

    // A miss widens the band and does not end the repair
    const w0 = st.repair.zoneWidth;
    await pressWhen(page, isMobile, farFromZone);
    st = await wx(page);
    if (!st.repair || st.repair.misses !== 1 || !(st.repair.zoneWidth > w0)) throw new Error(`Miss not handled: ${JSON.stringify(st.repair)}`);
    console.log(`  [PASS] Miss widens the band (${w0.toFixed(2)} -> ${st.repair.zoneWidth.toFixed(2)}) without locking out`);

    // Three hits complete the repair
    await pressWhen(page, isMobile, inZone);
    await pressWhen(page, isMobile, inZone);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_a_gauge.png`) });
    await pressWhen(page, isMobile, inZone);
    await page.waitForTimeout(250);
    st = await wx(page);
    if (st.repair || !st.stations[0].repaired) throw new Error(`Repair not completed: ${JSON.stringify(st)}`);
    if ((await rp(page)) !== rp0 + 1) throw new Error(`Expected +1 RP, got ${rp0} -> ${await rp(page)}`);
    if (!(await bubble(page)).includes('Weather station online')) throw new Error(`No completion bubble: ${await bubble(page)}`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_b_repaired.png`) });
    console.log('  [PASS] Three locks repair the station (+1 RP, NOVA fact)');

    // Forecast: one station sees 45 s ahead
    await page.evaluate(() => window.__setStormTimer?.(100));
    await page.waitForTimeout(300);
    if ((await wx(page)).forecastS !== null) throw new Error('Forecast beyond the 1-station horizon');
    if (await page.locator('[data-testid="storm-forecast-hud"]').isVisible()) throw new Error('Forecast pill shown beyond horizon');
    await page.evaluate(() => window.__setStormTimer?.(40));
    await page.waitForTimeout(300);
    const f = (await wx(page)).forecastS;
    if (!(f >= 38 && f <= 40)) throw new Error(`Expected a ~40 s forecast, got ${f}`);
    await page.locator('[data-testid="storm-forecast-hud"]').waitFor({ state: 'visible', timeout: 2000 });
    await page.evaluate(() => window.__setStormTimer?.(25));
    await page.waitForFunction(
      () => (document.querySelector('[data-testid="nova-bubble-text"]')?.textContent || '').includes('Weather network'),
      null,
      { timeout: 3000 },
    );
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_c_forecast.png`) });
    console.log(`  [PASS] Forecast pill within the horizon (${f}s) and NOVA heads-up near the storm`);
    await page.evaluate(() => window.__setStormTimer?.(150));

    // Walking away pauses (cancels) a repair
    await page.evaluate(() => window.__teleportToWeatherStation?.(1));
    await page.waitForTimeout(300);
    await interact(page, isMobile);
    if (!(await wx(page)).repair) throw new Error('Second repair did not start');
    const s1 = (await wx(page)).stations[1];
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [s1.tileX + 6, s1.tileY]);
    await page.waitForTimeout(300);
    if ((await wx(page)).repair) throw new Error('Repair kept running after walking away');
    console.log('  [PASS] Walking away pauses the repair');

    // Persistence
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await page.reload({ waitUntil: 'domcontentloaded' });
    const resumeBtn = page.locator('[data-testid="continue-mission-btn"]');
    if (await resumeBtn.isVisible({ timeout: 3000 }).catch(() => false)) await resumeBtn.click();
    await page.locator('[data-testid="world-canvas"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.waitForTimeout(500);
    await dismissNovaDialogue(page);
    const reloaded = await wx(page);
    const ids0 = initial.stations.map((s) => s.id).join();
    if (reloaded.stations.map((s) => s.id).join() !== ids0) throw new Error('Stations moved after reload');
    if (!reloaded.stations[0].repaired || reloaded.stations.filter((s) => s.repaired).length !== 1) {
      throw new Error(`Repair lost on reload: ${JSON.stringify(reloaded.stations)}`);
    }
    console.log('  [PASS] Same stations and repaired state after a reload');

    if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Weather Station QA server running at http://127.0.0.1:${PORT}`);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    await runPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    await runPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true });
    await runPass(browser, { name: 'mobile_landscape', width: 844, height: 390, isMobile: true });
    console.log('\nALL WEATHER STATION QA CHECKS PASSED!');
    console.log(`Screenshots saved to: ${OUTPUT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[Weather Station QA Failed]', err);
  server.close();
  process.exit(1);
});
