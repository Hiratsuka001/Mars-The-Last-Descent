import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4227;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/landmarks');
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

const lm = (page) => page.evaluate(() => window.__getLandmarks?.());
const rp = (page) => page.evaluate(() => window.__getResearchPoints?.() ?? 0);
const bubble = (page) => page.evaluate(() => document.querySelector('[data-testid="nova-bubble-text"]')?.textContent || '');

/** Desktop: [C] key. Mobile: the CAIRN button. */
async function pressCairn(page, isMobile) {
  if (isMobile) await page.locator('[data-testid="touch-cairn-btn"]').click();
  else await page.keyboard.press('KeyC');
  await page.waitForTimeout(250);
}

async function interact(page, isMobile) {
  if (isMobile) await page.locator('[data-testid="touch-interact-btn"]').click();
  else await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
}

/**
 * Every visible mobile control in `ids` must be fully on screen and clear of
 * every other HUD control (the outpost/cairn row is one container, so its two
 * buttons are compared against everything else but not against the row itself).
 */
async function checkMobileLayout(page, label, ids) {
  const res = await page.evaluate((wanted) => {
    const out = { vw: innerWidth, vh: innerHeight, missing: [], off: [], hits: [] };
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const st = getComputedStyle(el);
      return st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) !== 0;
    };
    for (const id of wanted) {
      const btn = document.querySelector(`[data-testid="${id}"]`);
      if (!btn || !visible(btn)) {
        out.missing.push(id);
        continue;
      }
      const r = btn.getBoundingClientRect();
      if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.off.push(id);
      for (const el of document.querySelectorAll('[data-testid]')) {
        if (el === btn || el.contains(btn) || btn.contains(el)) continue;
        const oid = el.getAttribute('data-testid') || '';
        if (/nova-bubble|world-canvas|label|photo-flash/.test(oid)) continue;
        if (!visible(el)) continue;
        const o = el.getBoundingClientRect();
        if (r.left < o.right - 2 && o.left < r.right - 2 && r.top < o.bottom - 2 && o.top < r.bottom - 2) {
          out.hits.push(`${id}~${oid}`);
        }
      }
    }
    return out;
  }, ids);
  if (res.missing.length) throw new Error(`${label}: missing controls ${res.missing.join(', ')}`);
  if (res.off.length) throw new Error(`${label}: off screen ${res.off.join(', ')} in ${res.vw}x${res.vh}`);
  if (res.hits.length) throw new Error(`${label}: overlapping ${[...new Set(res.hits)].join(', ')}`);
  console.log(`  [PASS] ${label}: ${ids.join(' + ')} on screen and clear of other controls`);
}

/** Walks a ring around the start until the HUD offers to build a cairn. */
async function findCairnSpot(page, start, radiusTiles, startAngle) {
  for (let i = 0; i < 24; i++) {
    const a = startAngle + (i * Math.PI * 2) / 24;
    const tx = Math.round(start.x / 16 + Math.cos(a) * radiusTiles);
    const ty = Math.round(start.y / 16 + Math.sin(a) * radiusTiles);
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [tx, ty]);
    await page.waitForTimeout(160);
    const hint = await page.locator('[data-testid="cairn-hint-btn"]').textContent();
    const cls = await page.locator('[data-testid="cairn-hint-btn"]').getAttribute('class');
    if (/\[C\] Cairn/.test(hint || '') && !/text-slate-500/.test(cls || '')) return { tx, ty };
  }
  throw new Error(`No cairn spot found ${radiusTiles} tiles out`);
}

async function runPass(browser, { name, width, height, isMobile, crowded }) {
  console.log(`\n======================================================`);
  console.log(`Landmarks QA Pass: ${name.toUpperCase()} (${width}x${height})`);
  console.log(`======================================================`);

  const context = await browser.newContext({ viewport: { width, height }, hasTouch: isMobile, isMobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  try {
    await enterMarsWorld(page);
    await page.waitForTimeout(600);
    const start = await page.evaluate(() => window.__getPlayer?.());
    await page.evaluate(() => window.__setStormTimer?.(400));

    // --- Vistas ---
    const initial = await lm(page);
    if (!initial || initial.vistas.length < 4) throw new Error(`Expected 4-5 vistas, got ${JSON.stringify(initial)}`);
    if (initial.cairns.length !== 0) throw new Error('A new game should have no cairns');
    for (const v of initial.vistas) {
      const d = Math.hypot(v.worldX - start.x, v.worldY - start.y) / 16;
      if (d < 18 || d > 110) throw new Error(`Vista ${v.id} is ${d.toFixed(1)} tiles from the start`);
    }
    const wx = await page.evaluate(() => window.__getWeatherStations?.().stations ?? []);
    for (const v of initial.vistas) {
      for (const s of wx) {
        if (Math.hypot(v.tileX - s.tileX, v.tileY - s.tileY) < 6) throw new Error(`Vista ${v.id} sits on station ${s.id}`);
      }
    }
    console.log(`  [PASS] ${initial.vistas.length} vistas placed around the landing site, clear of weather stations`);

    await page.evaluate(() => window.__teleportToVista?.(0));
    await page.waitForTimeout(350);
    const promptSel = isMobile ? '[data-testid="touch-interact-btn"]' : '[data-testid="interact-prompt"]';
    const prompt = page.locator(promptSel);
    await prompt.waitFor({ state: 'visible', timeout: 3000 });
    const promptText = (await prompt.textContent()) || '';
    if (!/PHOTO/.test(promptText)) throw new Error(`Unexpected vista prompt: ${promptText}`);
    if (!isMobile && !promptText.includes(initial.vistas[0].name.toUpperCase())) throw new Error(`Prompt lacks the vista name: ${promptText}`);
    if (isMobile) await checkMobileLayout(page, `${name} at a vista`, ['touch-interact-btn']);

    // Dust spoils the shot
    const rp0 = await rp(page);
    await page.evaluate(() => window.__setStormTimer?.(0));
    await page.waitForTimeout(400);
    await interact(page, isMobile);
    if (!(await bubble(page)).includes('Too much dust')) throw new Error(`Expected a dust refusal, got "${await bubble(page)}"`);
    if ((await lm(page)).vistas[0].photographed || (await rp(page)) !== rp0) throw new Error('Photo taken during a storm warning');
    console.log('  [PASS] Storm warning blocks the photo (nothing spent or saved)');

    // Clear sky again (reload resets the storm cycle), then take the photo
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await reloadAndContinue(page);
    await page.evaluate(() => window.__setStormTimer?.(400));
    await page.evaluate(() => window.__teleportToVista?.(0));
    await page.waitForTimeout(350);
    await prompt.waitFor({ state: 'visible', timeout: 3000 });
    await interact(page, isMobile);
    let state = await lm(page);
    if (!state.vistas[0].photographed) throw new Error('Photo not recorded');
    if ((await rp(page)) !== rp0 + 1) throw new Error(`Expected +1 RP, got ${rp0} -> ${await rp(page)}`);
    if (!(await bubble(page)).includes(`Photo of ${initial.vistas[0].name}`)) throw new Error(`No photo bubble: ${await bubble(page)}`);
    const flashCount = await page.locator('[data-testid="photo-flash"]').count();
    if (flashCount !== 1) throw new Error('Camera flash overlay missing');
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_a_photo.png`) });
    if (await page.locator(promptSel).isVisible()) throw new Error('Prompt still offered after the photo');
    console.log('  [PASS] Photo taken: +1 RP, NOVA fact, flash, prompt gone');

    // --- Cairns ---
    // Next to the ship: refused
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [Math.round(start.x / 16) + 2, Math.round(start.y / 16)]);
    await page.waitForTimeout(250);
    if (isMobile) {
      if (await page.locator('[data-testid="touch-cairn-btn"]').isVisible()) throw new Error('CAIRN button offered beside the ship');
      await page.evaluate(() => window.__triggerCairnAction?.());
      await page.waitForTimeout(250);
    } else {
      await pressCairn(page, false);
    }
    if (!(await bubble(page)).includes('landmark enough')) throw new Error(`Expected ship refusal, got "${await bubble(page)}"`);
    console.log('  [PASS] No cairns right beside the ship');

    const spotA = await findCairnSpot(page, start, 14, 0);
    await pressCairn(page, isMobile);
    state = await lm(page);
    if (state.cairns.length !== 1 || Math.hypot(state.cairns[0].tileX - spotA.tx, state.cairns[0].tileY - spotA.ty) > 1.5) {
      throw new Error(`Cairn not built at the spot: ${JSON.stringify(state.cairns)}`);
    }
    if (!(await bubble(page)).includes('Cairn 1 of 8')) throw new Error(`No build bubble: ${await bubble(page)}`);
    console.log(`  [PASS] Cairn built at (${spotA.tx}, ${spotA.ty})`);

    // Too close to it (step 3 tiles away)
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [spotA.tx + 3, spotA.ty]);
    await page.waitForTimeout(250);
    await page.evaluate(() => window.__triggerCairnAction?.());
    await page.waitForTimeout(250);
    if (!(await bubble(page)).includes('already a cairn')) throw new Error(`Expected spacing refusal, got "${await bubble(page)}"`);
    if ((await lm(page)).cairns.length !== 1) throw new Error('Cairn built too close to another');
    console.log('  [PASS] Cairns keep their spacing');

    // Second cairn, then knock it down and rebuild it
    const spotB = await findCairnSpot(page, start, 24, Math.PI);
    await pressCairn(page, isMobile);
    if ((await lm(page)).cairns.length !== 2) throw new Error('Second cairn not built');
    await page.evaluate(() => window.__setSolTime?.(0.95));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_b_cairn_night.png`) });
    await page.evaluate(() => window.__setSolTime?.(0.4));
    const hint = (await page.locator('[data-testid="cairn-hint-btn"]').textContent()) || '';
    if (!/Knock down/.test(hint)) throw new Error(`Expected knock-down hint beside a cairn, got "${hint}"`);
    if (isMobile && !/KNOCK DOWN/.test((await page.locator('[data-testid="touch-cairn-btn"]').textContent()) || '')) {
      throw new Error('Mobile button does not offer to knock the cairn down');
    }
    await pressCairn(page, isMobile);
    state = await lm(page);
    if (state.cairns.length !== 1 || Math.hypot(state.cairns[0].tileX - spotA.tx, state.cairns[0].tileY - spotA.ty) > 1.5) throw new Error(`Knock-down failed: ${JSON.stringify(state.cairns)}`);
    await pressCairn(page, isMobile);
    if ((await lm(page)).cairns.length !== 2) throw new Error('Rebuild failed');
    console.log(`  [PASS] Second cairn at (${spotB.tx}, ${spotB.ty}): knocked down and rebuilt`);

    // Map overlay shows numbered cairns
    if (!isMobile) {
      await page.keyboard.press('KeyM');
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_c_map.png`) });
      await page.keyboard.press('KeyM');
      await page.waitForTimeout(300);
    }

    // Persistence
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await reloadAndContinue(page);
    const reloaded = await lm(page);
    if (reloaded.vistas.map((v) => v.id).join() !== initial.vistas.map((v) => v.id).join()) throw new Error('Vistas moved after reload');
    if (!reloaded.vistas[0].photographed || reloaded.vistas.filter((v) => v.photographed).length !== 1) {
      throw new Error(`Photo lost on reload: ${JSON.stringify(reloaded.vistas)}`);
    }
    if (reloaded.cairns.length !== 2) throw new Error(`Cairns lost on reload: ${JSON.stringify(reloaded.cairns)}`);
    console.log('  [PASS] Same vistas, photo and both cairns after a reload');

    // Crowded phone layout: interact + rover + outpost + cairn all at once
    if (crowded) {
      await page.evaluate(() => window.__setResearchPoints?.(20));
      // NOVA at top bond so her fetch button shows when another find is 8-15 tiles away
      await page.evaluate(() => window.__setNovaBond?.(100));
      let found = null;
      let withFetch = false;
      for (let i = 0; i < 32 && !withFetch; i++) {
        const a = (i * Math.PI * 2) / 16;
        const dist = i < 16 ? 30 : 40;
        await page.evaluate(
          ([x, y]) => window.__teleportPlayer?.(x, y),
          [Math.round(start.x / 16 + Math.cos(a) * dist), Math.round(start.y / 16 + Math.sin(a) * dist)],
        );
        await page.waitForTimeout(200);
        const tp = await page.evaluate(() => window.__teleportToNearestMinorFind?.());
        if (!tp?.success) continue;
        await page.waitForTimeout(250);
        const p = await page.evaluate(() => window.__getPlayer?.());
        const farEnough = Math.hypot(p.x - start.x, p.y - start.y) / 16 > 22;
        const both =
          (await page.locator('[data-testid="touch-outpost-btn"]').isVisible()) &&
          (await page.locator('[data-testid="touch-cairn-btn"]').isVisible()) &&
          (await page.locator('[data-testid="touch-interact-btn"]').isVisible());
        if (farEnough && both) {
          await page.waitForTimeout(300);
          const fetchShown = await page.locator('[data-testid="touch-fetch-btn"]').isVisible();
          if (fetchShown || !found) found = p;
          if (fetchShown) withFetch = true;
        }
      }
      if (!found) throw new Error('No spot with a find, an outpost offer and a cairn offer');
      // Park a rover next to the explorer through the save, then come back to the same spot
      await page.evaluate(() => window.__saveCurrentWorldState?.());
      await page.evaluate(([x, y]) => {
        const key = 'beyond_depth_save_v3';
        const save = JSON.parse(localStorage.getItem(key));
        save.worldSave.rover = { x, y: y + 22, angle: 0, battery: 100, isDriving: false };
        save.worldSave.playerTileX = Math.floor(x / 16);
        save.worldSave.playerTileY = Math.floor(y / 16);
        localStorage.setItem(key, JSON.stringify(save));
        window.__disableAutoSave = true;
      }, [found.x, found.y]);
      await reloadAndContinue(page);
      await page.evaluate(() => {
        window.__disableAutoSave = false;
        window.__setResearchPoints?.(20);
        window.__setNovaBond?.(100);
      });
      await page.evaluate(([x, y]) => window.__teleportPlayer?.(Math.floor(x / 16), Math.floor(y / 16)), [found.x, found.y]);
      await page.waitForTimeout(200);
      await page.evaluate(() => window.__teleportToNearestMinorFind?.());
      await page.waitForTimeout(400);
      const roverOk = await page.locator('[data-testid="touch-rover-btn"]').isVisible();
      const ids = ['touch-interact-btn', 'touch-outpost-btn', 'touch-cairn-btn'];
      if (roverOk) ids.push('touch-rover-btn');
      else if (await page.locator('[data-testid="touch-rover-btn-landscape"]').isVisible()) ids.push('touch-rover-btn-landscape');
      else console.log('  [NOTE] Rover button not shown at this spot; checking the other three');
      if (await page.locator('[data-testid="touch-fetch-btn"]').isVisible()) ids.push('touch-fetch-btn');
      else console.log('  [NOTE] NOVA fetch button not offered here (no far find in view); layout checked without it');
      await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_d_crowded.png`) });
      await checkMobileLayout(page, `${name} crowded`, ids);
    }

    if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Landmarks QA server running at http://127.0.0.1:${PORT}`);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    await runPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    await runPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true, crowded: true });
    await runPass(browser, { name: 'mobile_small', width: 360, height: 640, isMobile: true, crowded: true });
    await runPass(browser, { name: 'mobile_landscape', width: 844, height: 390, isMobile: true, crowded: true });
    await runPass(browser, { name: 'mobile_landscape_small', width: 740, height: 340, isMobile: true, crowded: true });
    console.log('\nALL LANDMARKS QA CHECKS PASSED!');
    console.log(`Screenshots saved to: ${OUTPUT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[Landmarks QA Failed]', err);
  server.close();
  process.exit(1);
});
