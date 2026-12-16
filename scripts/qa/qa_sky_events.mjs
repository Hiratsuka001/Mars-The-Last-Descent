import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4231;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/sky-events');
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

async function reloadAndContinue(page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  const resumeBtn = page.locator('[data-testid="continue-mission-btn"]');
  if (await resumeBtn.isVisible({ timeout: 3000 }).catch(() => false)) await resumeBtn.click();
  await page.locator('[data-testid="world-canvas"]').waitFor({ state: 'visible', timeout: 8000 });
  await page.waitForTimeout(500);
  await dismissNovaDialogue(page);
}

const rp = (page) => page.evaluate(() => window.__getResearchPoints?.() ?? 0);
const bubble = (page) => page.evaluate(() => document.querySelector('[data-testid="nova-bubble-text"]')?.textContent || '');
const visible = (page, id) =>
  page.evaluate((tid) => {
    const el = document.querySelector(`[data-testid="${tid}"]`);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none';
  }, id);

async function interact(page, isMobile) {
  if (isMobile) await page.locator('[data-testid="touch-interact-btn"]').click();
  else await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
}

async function promptText(page, isMobile) {
  const loc = page.locator(isMobile ? '[data-testid="touch-interact-btn"]' : '[data-testid="interact-prompt"]');
  await loc.waitFor({ state: 'visible', timeout: 3000 });
  return ((await loc.textContent()) || '').trim();
}

/** The given element is on screen and overlaps no other HUD element. */
async function checkClear(page, id, label) {
  const res = await page.evaluate((wanted) => {
    const el = document.querySelector(`[data-testid="${wanted}"]`);
    if (!el) return { missing: true };
    const r = el.getBoundingClientRect();
    const hits = [];
    for (const o of document.querySelectorAll('[data-testid]')) {
      if (o === el || o.contains(el) || el.contains(o)) continue;
      const oid = o.getAttribute('data-testid') || '';
      if (/nova-bubble|nova-speech|world-canvas|world-scene|label|photo-flash/.test(oid)) continue;
      const b = o.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) continue;
      const st = getComputedStyle(o);
      if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) === 0) continue;
      if (r.left < b.right - 2 && b.left < r.right - 2 && r.top < b.bottom - 2 && b.top < r.bottom - 2) hits.push(oid);
    }
    return { r: { l: r.left, t: r.top, rr: r.right, b: r.bottom }, vw: innerWidth, vh: innerHeight, hits };
  }, id);
  if (res.missing) throw new Error(`${label}: ${id} missing`);
  if (res.r.l < 0 || res.r.t < 0 || res.r.rr > res.vw + 0.5 || res.r.b > res.vh + 0.5) throw new Error(`${label}: ${id} off screen`);
  if (res.hits.length) throw new Error(`${label}: ${id} overlaps ${[...new Set(res.hits)].join(', ')}`);
}

const sky = (page) => page.evaluate(() => window.__getSky?.());
const skyAttr = (page) =>
  page.evaluate(() => document.querySelector('[data-testid="sky-hud"]')?.getAttribute('data-transit') ?? null);
const promptVisible = (page, isMobile) =>
  page.evaluate((m) => {
    const el = document.querySelector(m ? '[data-testid="touch-interact-btn"]' : '[data-testid="interact-prompt"]');
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none';
  }, isMobile);

/** Walk to a spot with nothing to interact with, so [E] reaches the end of the chain. */
async function findOpenSpot(page, isMobile, start) {
  const sx = Math.floor(start.x / 16);
  const sy = Math.floor(start.y / 16);
  for (const [dx, dy] of [[0, 9], [9, 0], [-9, 0], [0, -9], [7, 7], [-7, 7], [7, -7], [-7, -7], [0, 14], [14, 0], [-14, 0], [0, -14]]) {
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [sx + dx, sy + dy]);
    await page.waitForTimeout(300);
    if (!(await promptVisible(page, isMobile))) return [sx + dx, sy + dy];
  }
  throw new Error('No open spot without an interact prompt');
}

async function toggleRover(page, isMobile) {
  if (!isMobile) {
    await page.keyboard.press('KeyR');
  } else {
    const portrait = page.locator('[data-testid="touch-rover-btn"]');
    if (await portrait.isVisible()) await portrait.click();
    else await page.locator('[data-testid="touch-rover-btn-landscape"]').click();
  }
  await page.waitForTimeout(350);
}

async function runPass(browser, { name, width, height, isMobile }) {
  console.log(`\n======================================================`);
  console.log(`Sky Events QA Pass: ${name.toUpperCase()} (${width}x${height})`);
  console.log(`======================================================`);

  const context = await browser.newContext({ viewport: { width, height }, hasTouch: isMobile, isMobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  try {
    await enterMarsWorld(page);
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__setStormTimer?.(900));
    const start = await page.evaluate(() => window.__getPlayer?.());

    // --- Sol 1 is ordinary; a twist shows as a badge by the sol number ---
    let s = await sky(page);
    if (s.plan.sol !== 1 || s.plan.twist !== 'normal' || s.plan.transitAt !== null) throw new Error(`Sol 1 not ordinary: ${JSON.stringify(s.plan)}`);
    if (await visible(page, 'sol-twist-badge')) throw new Error('Twist badge shown on an ordinary sol');
    await page.evaluate(() => window.__setSkyPlan?.({ twist: 'clear' }));
    await page.waitForTimeout(250);
    const badge = await page.evaluate(() => document.querySelector('[data-testid="sol-twist-badge"]')?.getAttribute('data-twist'));
    if (badge !== 'clear') throw new Error(`Twist badge: ${badge}`);
    await page.evaluate(() => window.__setSkyPlan?.({ twist: 'normal' }));
    console.log('  [PASS] Sol 1 ordinary; clear-sol badge shows by the sol number');

    // --- Phobos transit: dims the day, [E] takes one photo ---
    const spot = await findOpenSpot(page, isMobile, start);
    await page.evaluate(() => {
      window.__setSolTime?.(0.45);
      window.__setSkyPlan?.({ transitAt: 0.4515 });
    });
    await page.waitForFunction(() => document.querySelector('[data-testid="sky-hud"]')?.getAttribute('data-transit') === 'available', null, { timeout: 5000 });
    await page.waitForTimeout(300);
    if (!/Phobos/.test(await bubble(page))) throw new Error(`No transit announcement: ${await bubble(page)}`);
    const tPrompt = await promptText(page, isMobile);
    if (!/PHOBOS/.test(tPrompt)) throw new Error(`Expected Phobos photo prompt, got "${tPrompt}"`);
    await checkClear(page, 'sky-hud', 'transit');
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_a_transit.png`) });
    const rp0 = await rp(page);
    await interact(page, isMobile);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_a2_after_photo.png`) });
    if ((await rp(page)) !== rp0 + 2) throw new Error(`Transit photo RP ${rp0} -> ${await rp(page)}`);
    if ((await skyAttr(page)) !== 'done') throw new Error(`Transit HUD after photo: ${await skyAttr(page)}`);
    if (!/Transit photo saved/.test(await bubble(page))) throw new Error(`No transit photo bubble: ${await bubble(page)}`);
    if (await promptVisible(page, isMobile)) throw new Error('Photo prompt still shown after the photo');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(300);
    if ((await rp(page)) !== rp0 + 2) throw new Error('A second transit photo paid again');
    console.log(`  [PASS] Phobos transit at (${spot}): announced, [E] photo +2 RP once, HUD shows done`);

    // --- Saved across a reload; the first roll after a load is not announced ---
    // (The same reload unlocks the rover through the save, parked beside the start, for the dust devil check)
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await page.evaluate(() => { window.__disableAutoSave = true; });
    await page.evaluate(([x, y]) => {
      const key = 'beyond_depth_save_v3';
      const save = JSON.parse(localStorage.getItem(key));
      save.worldSave.rover = { x, y: y + 20, angle: 0, battery: 100, isDriving: false };
      localStorage.setItem(key, JSON.stringify(save));
    }, [start.x, start.y]);
    await reloadAndContinue(page);
    await page.evaluate(() => window.__setStormTimer?.(900));
    s = await sky(page);
    if (!s.phobosPhotoSols.includes(1)) throw new Error(`Transit photo not saved: ${JSON.stringify(s.phobosPhotoSols)}`);
    if (/sol!/i.test(await bubble(page))) throw new Error(`Twist announced on reload: ${await bubble(page)}`);
    console.log('  [PASS] Transit photo survives a reload; nothing re-announced');

    // --- Blue sunset: vista photos +1 RP ---
    await page.evaluate(() => window.__setSolTime?.(0.69));
    await page.waitForFunction(() => /BLUE SUNSET/.test(document.querySelector('[data-testid="sky-hud"]')?.textContent || ''), null, { timeout: 4000 });
    await checkClear(page, 'sky-hud', 'blue sunset');
    await page.evaluate(() => window.__teleportToVista?.(0));
    await page.waitForTimeout(400);
    const vPrompt = await promptText(page, isMobile);
    if (!/PHOTO/.test(vPrompt)) throw new Error(`Expected vista prompt, got "${vPrompt}"`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_b_blue_sunset.png`) });
    const rp1 = await rp(page);
    await interact(page, isMobile);
    if ((await rp(page)) !== rp1 + 2) throw new Error(`Blue-sunset vista photo RP ${rp1} -> ${await rp(page)}`);
    if (!/blue sunset bonus/.test(await bubble(page))) throw new Error(`No bonus mention: ${await bubble(page)}`);
    console.log('  [PASS] Blue sunset pill; vista photo pays +1 RP bonus');

    // --- Dust devil cleans the rover's panels ---
    await page.evaluate(() => {
      window.__setSolTime?.(0.45);
      window.__setSkyPlan?.({ twist: 'bright' });
    });
    await page.evaluate(() => window.__teleportToRover?.());
    await page.waitForTimeout(300);
    await toggleRover(page, isMobile);
    if (!(await page.evaluate(() => window.__getRoverState?.()))?.isDriving) throw new Error('Could not board the rover');
    await page.evaluate(() => window.__setRoverBattery?.(40));
    await page.evaluate(() => window.__spawnDustDevil?.(-70, 12));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_c_dust_devil.png`) });
    if ((await sky(page)).roverBattery > 41) throw new Error('A distant devil charged the rover');
    await page.evaluate(() => window.__spawnDustDevil?.(0, 0));
    await page.waitForTimeout(400);
    s = await sky(page);
    if (s.roverBattery < 69) throw new Error(`Dust devil did not charge the rover: ${s.roverBattery}`);
    if (!/dust devil/i.test(await bubble(page))) throw new Error(`No dust devil bubble: ${await bubble(page)}`);
    if (!s.devils.some((d) => d.spent)) throw new Error('Devil not marked used');
    await page.waitForTimeout(600);
    if ((await sky(page)).roverBattery > s.roverBattery + 2) throw new Error('Same devil charged twice');
    await toggleRover(page, isMobile);
    console.log(`  [PASS] Driving through a dust devil: battery 40 -> ${Math.round(s.roverBattery)}, once only`);

    // --- Hidden underground ---
    await page.evaluate(() => window.__setSolTime?.(0.69));
    await page.waitForTimeout(400);
    if (!(await visible(page, 'sky-hud'))) throw new Error('Sky pill missing before the tube');
    await page.evaluate(() => window.__teleportToLavaTube?.(0));
    await page.waitForTimeout(350);
    await interact(page, isMobile);
    if (!(await page.evaluate(() => window.__getLavaTubes?.().inside))) throw new Error('Did not enter the tube');
    if (await visible(page, 'sky-hud')) throw new Error('Sky pill visible underground');
    await page.evaluate(() => window.__tubeReach?.('exit'));
    await page.waitForTimeout(250);
    await interact(page, isMobile);
    console.log('  [PASS] Sky pill hidden inside a lava tube');

    // --- Calm sol: a due storm waits; on an ordinary sol it starts ---
    await page.evaluate(() => {
      window.__setSolTime?.(0.45);
      window.__setSkyPlan?.({ twist: 'calm' });
      window.__setStormTimer?.(0);
    });
    await page.waitForTimeout(800);
    if (await visible(page, 'storm-hud')) throw new Error('Storm started on a calm sol');
    if (await visible(page, 'storm-forecast-hud')) throw new Error('Forecast shown on a calm sol');
    await page.evaluate(() => {
      window.__setSkyPlan?.({ twist: 'normal' });
      window.__setStormTimer?.(0);
    });
    await page.waitForFunction(() => !!document.querySelector('[data-testid="storm-hud"]'), null, { timeout: 4000 });
    console.log('  [PASS] Calm sol holds a due storm; an ordinary sol lets it start');

    if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

/** Patch the saved world and reload (autosave off, so the page doesn't overwrite the patch on unload). */
async function patchSaveAndReload(page, patch) {
  await page.evaluate(() => window.__saveCurrentWorldState?.());
  await page.evaluate(() => { window.__disableAutoSave = true; });
  await page.evaluate((p) => {
    const key = 'beyond_depth_save_v3';
    const save = JSON.parse(localStorage.getItem(key));
    if (p.playTimeSeconds !== undefined) save.worldSave.playTimeSeconds = p.playTimeSeconds;
    if (p.worldSave) Object.assign(save.worldSave, p.worldSave);
    localStorage.setItem(key, JSON.stringify(save));
  }, patch);
  await reloadAndContinue(page);
}

/**
 * The real trigger: the seeded sky of the default seed (19970704: sol 3 clear, sol 5 calm),
 * reached by play time rather than forced with __setSkyPlan.
 */
async function runRolloverPass(browser, { name, width, height, isMobile }) {
  console.log(`\n======================================================`);
  console.log(`Sky Events Sol Rollover Pass: ${name.toUpperCase()} (${width}x${height})`);
  console.log(`======================================================`);
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: isMobile, isMobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  try {
    await enterMarsWorld(page);
    await page.waitForTimeout(600);
    const stationIds = (await page.evaluate(() => window.__getWeatherStations?.())).stations.map((st) => st.id);

    // Three seconds before sol 3: the sol flips live and its twist is announced
    await patchSaveAndReload(page, { playTimeSeconds: 357, worldSave: { repairedWeatherStationIds: stationIds } });
    await page.evaluate(() => window.__setStormTimer?.(900));
    let s = await sky(page);
    if (s.plan.sol !== 2) throw new Error(`Expected sol 2 after the load, got ${JSON.stringify(s.plan)}`);
    if (/sol!/i.test(await bubble(page))) throw new Error(`Twist announced on load: ${await bubble(page)}`);
    await page.waitForFunction(() => window.__getSky?.().plan.sol === 3, null, { timeout: 8000 });
    await page.waitForTimeout(300);
    s = await sky(page);
    if (s.plan.twist !== 'clear') throw new Error(`Seeded sol 3 should be clear: ${JSON.stringify(s.plan)}`);
    const badge = await page.evaluate(() => document.querySelector('[data-testid="sol-twist-badge"]')?.getAttribute('data-twist'));
    if (badge !== s.plan.twist) throw new Error(`Badge ${badge} vs plan ${s.plan.twist}`);
    if (!/Clear sol!/.test(await bubble(page))) throw new Error(`No clear-sol announcement: ${await bubble(page)}`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_d_sol_rollover.png`) });
    console.log('  [PASS] Sol 2 -> 3 flips live: clear-sol badge and announcement match the seeded plan');

    // Reloading during sol 3: same sky, nothing re-announced
    await patchSaveAndReload(page, { playTimeSeconds: 365 });
    await page.waitForTimeout(1500);
    s = await sky(page);
    if (s.plan.sol !== 3 || s.plan.twist !== 'clear') throw new Error(`Sky after reload: ${JSON.stringify(s.plan)}`);
    if (/sol!/i.test(await bubble(page))) throw new Error(`Twist re-announced on reload: ${await bubble(page)}`);
    console.log('  [PASS] Reload mid-sol keeps the clear sky without re-announcing it');

    // Calm sol 5 with the weather network repaired: no forecast and no storm; an ordinary sky shows both
    await patchSaveAndReload(page, { playTimeSeconds: 725 });
    s = await sky(page);
    if (s.plan.sol !== 5 || s.plan.twist !== 'calm') throw new Error(`Seeded sol 5 should be calm: ${JSON.stringify(s.plan)}`);
    await page.evaluate(() => window.__setStormTimer?.(20));
    await page.waitForTimeout(600);
    let wx = await page.evaluate(() => window.__getWeatherStations?.());
    if (wx.forecastS !== null) throw new Error(`Forecast ${wx.forecastS}s shown on a calm sol`);
    await page.evaluate(() => window.__setSkyPlan?.({ twist: 'normal' }));
    await page.waitForTimeout(600);
    wx = await page.evaluate(() => window.__getWeatherStations?.());
    if (typeof wx.forecastS !== 'number') throw new Error('No forecast on an ordinary sol with the masts repaired');
    console.log(`  [PASS] Calm sol hides the forecast; ordinary sky shows it (${wx.forecastS}s)`);

    // A transit during a storm warning: pill says no clear shot, no Phobos prompt, [E] pays nothing
    await findOpenSpot(page, isMobile, await page.evaluate(() => window.__getPlayer?.()));
    await page.evaluate(() => window.__setStormTimer?.(0));
    await page.waitForFunction(() => !!document.querySelector('[data-testid="storm-hud"]'), null, { timeout: 4000 });
    await page.evaluate(() => {
      const t = 0.45;
      window.__setSolTime?.(t);
      window.__setSkyPlan?.({ transitAt: t + 0.0015 });
    });
    await page.waitForFunction(() => document.querySelector('[data-testid="sky-hud"]')?.getAttribute('data-transit') === 'blocked', null, { timeout: 5000 });
    if (!/NO CLEAR SHOT/.test(await page.evaluate(() => document.querySelector('[data-testid="sky-hud"]')?.textContent || ''))) throw new Error('Blocked pill text');
    if (await promptVisible(page, isMobile)) {
      const t = await promptText(page, isMobile);
      if (/PHOBOS/.test(t)) throw new Error(`Phobos prompt during a storm: "${t}"`);
    }
    const rpB = await rp(page);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(350);
    if ((await rp(page)) !== rpB) throw new Error('A transit photo paid during a storm');
    if ((await sky(page)).phobosPhotoSols.includes(5)) throw new Error('Blocked transit marked as photographed');
    console.log('  [PASS] Transit in a storm: "no clear shot", no prompt, [E] pays nothing');

    if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Sky Events QA server running at http://127.0.0.1:${PORT}`);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    if (!process.env.SKY_ROLLOVER_ONLY) await runPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    if (!process.env.SKY_ROLLOVER_ONLY) await runPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true });
    if (!process.env.SKY_ROLLOVER_ONLY) await runPass(browser, { name: 'mobile_small', width: 360, height: 640, isMobile: true });
    if (!process.env.SKY_ROLLOVER_ONLY) await runPass(browser, { name: 'mobile_landscape', width: 844, height: 390, isMobile: true });
    if (!process.env.SKY_ROLLOVER_ONLY) await runPass(browser, { name: 'mobile_landscape_small', width: 740, height: 340, isMobile: true });
    await runRolloverPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    await runRolloverPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true });
    console.log('\nALL SKY EVENT QA CHECKS PASSED!');
    console.log(`Screenshots saved to: ${OUTPUT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[Sky Events QA Failed]', err);
  server.close();
  process.exit(1);
});
