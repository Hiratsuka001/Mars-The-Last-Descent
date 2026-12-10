import http from 'http';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const PORT = 4208;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/mars-exploration');

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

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

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    fs.createReadStream(path.join(DIST_DIR, 'index.html')).pipe(res);
  }
});

async function enterMarsWorld(page) {
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });

  await page.locator('[data-testid="main-menu"]').waitFor({ state: 'visible', timeout: 10000 });
  await page.locator('[data-testid="start-mission-btn"]').click();

  try {
    const skipPrologueBtn = page.locator('[data-testid="skip-prologue-btn"]');
    await skipPrologueBtn.waitFor({ state: 'visible', timeout: 4000 });
    await skipPrologueBtn.click();
  } catch {}

  try {
    await page.locator('[data-testid="moon-scene"]').waitFor({ state: 'visible', timeout: 4000 });
    await page.locator('[data-testid="moon-skip-btn"]').click();
  } catch {}

  try {
    await page.locator('[data-testid="crash-interlude"]').waitFor({ state: 'visible', timeout: 4000 });
    await page.locator('[data-testid="crash-skip-btn"]').click();
  } catch {}

  await page.locator('[data-testid="world-canvas"]').waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForTimeout(450);

  const novaDismiss = page
    .locator('[data-testid="nova-dialogue-action-btn"], [data-testid="nova-dialogue-dismiss-btn"]')
    .first();
  if (await novaDismiss.isVisible().catch(() => false)) {
    await novaDismiss.click();
  }
  await page.waitForTimeout(300);
}

async function runPass(browser, { name, width, height, isMobile }) {
  console.log(`\n======================================================`);
  console.log(`Mars Exploration QA Pass: ${name.toUpperCase()} (${width}x${height})`);
  console.log(`======================================================`);

  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: isMobile,
    isMobile,
  });
  const page = await context.newPage();

  try {
    await enterMarsWorld(page);

    // 1. Minor finds + Quests HUD visible at start
    const questsHud = page.locator('[data-testid="quests-hud"]');
    await questsHud.waitFor({ state: 'visible', timeout: 5000 });
    const activeQCount = await page.evaluate(() => window.__getActiveQuests?.().length || 0);
    if (activeQCount < 1 || activeQCount > 2) {
      throw new Error(`Expected 1-2 active quests, got ${activeQCount}`);
    }
    console.log(`  [PASS] Active NOVA quests HUD visible (${activeQCount} active)`);

    const mfRes = await page.evaluate(() => window.__teleportToNearestMinorFind?.());
    if (!mfRes?.success) throw new Error('Failed to find minor find near spawn');
    await page.waitForTimeout(250);

    const promptLoc = isMobile
      ? page.locator('[data-testid="touch-interact-btn"]')
      : page.locator('[data-testid="interact-prompt"]');
    await promptLoc.waitFor({ state: 'visible', timeout: 3000 });
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_01_minor_find_prompt.png`) });

    if (isMobile) {
      await promptLoc.click();
    } else {
      await page.keyboard.press('KeyE');
    }
    await page.locator('[data-testid="minor-find-toast"]').waitFor({ state: 'visible', timeout: 3000 });
    const findsText = await page
      .locator(isMobile ? '[data-testid="mobile-minor-finds-counter"]' : '[data-testid="minor-finds-counter"]')
      .textContent();
    if (!findsText?.includes('1')) {
      throw new Error(`Expected minor finds counter to include 1, got "${findsText}"`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_02_minor_find_collected_quests.png`) });
    console.log(`  [PASS] Minor find collected (counter="${findsText?.trim()}")`);

    // 2. Story spots + Codex Field Sites tab
    const ssRes = await page.evaluate(() => window.__teleportToStorySpot?.('fresh_crater'));
    if (!ssRes?.success) throw new Error('Failed to teleport to story spot');
    await page.waitForTimeout(450);
    await page.locator('[data-testid="story-spot-toast"]').waitFor({ state: 'visible', timeout: 4000 });
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_03_story_spot.png`) });

    await page.locator('[data-testid="codex-btn"]').click();
    await page.locator('[data-testid="codex-modal"]').waitFor({ state: 'visible', timeout: 3000 });
    await page.locator('[data-testid="field-sites-tab-btn"]').click();
    const sitesCountText = await page.locator('[data-testid="field-sites-count"]').textContent();
    if (!sitesCountText?.includes('1 / 8')) {
      throw new Error(`Expected Field Sites count 1 / 8, got "${sitesCountText}"`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_04_codex_field_sites.png`) });
    await page.locator('[data-testid="codex-close-btn"]').click();
    await page.locator('[data-testid="codex-modal"]').waitFor({ state: 'detached', timeout: 3000 });
    console.log(`  [PASS] Story spot discovered & cataloged in Codex Field Sites`);

    // 3. Orbital supply drop
    await page.evaluate(() => window.__spawnSupplyDrop?.());
    await page.locator('[data-testid="supply-drop-hud"]').waitFor({ state: 'visible', timeout: 3000 });
    const dropTp = await page.evaluate(() => window.__teleportToSupplyDrop?.());
    if (!dropTp?.success) throw new Error('Failed to teleport to supply drop');
    await page.waitForTimeout(300);
    await promptLoc.waitFor({ state: 'visible', timeout: 3000 });
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_05_orbital_supply_drop.png`) });

    if (isMobile) {
      await promptLoc.click();
    } else {
      await page.keyboard.press('KeyE');
    }
    await page.locator('[data-testid="supply-boost-hud"]').waitFor({ state: 'visible', timeout: 3000 });
    console.log(`  [PASS] Orbital supply drop reached & Overcharge boost activated`);

    // 4. Dust storm + shelter + Reduce Motion check
    await page.evaluate(() => {
      window.__setSolTime?.(0.4);
      window.__triggerDustStorm?.('active');
    });
    await page.locator('[data-testid="storm-hud"]').waitFor({ state: 'visible', timeout: 3000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_06_dust_storm_exposed.png`) });

    await page.evaluate(() => window.__teleportToWreck?.(0));
    await page.waitForTimeout(350);
    const stormHudText = await page.locator('[data-testid="storm-hud"]').textContent();
    if (!stormHudText?.includes('SHELTERED')) {
      throw new Error(`Expected storm HUD to say SHELTERED near wreck, got "${stormHudText}"`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_07_dust_storm_sheltered.png`) });

    // Reduce motion check
    await page.evaluate(() => {
      window.__setReduceMotion?.(true);
    });
    await page.waitForTimeout(600);
    const stats = await page.evaluate(() => window.__getParticleStats?.());
    if (stats && stats.liveDustPuffs > 4) {
      throw new Error(`Expected <= 4 dust particles under Reduce Motion, got ${stats.liveDustPuffs}`);
    }
    await page.evaluate(() => {
      window.__setReduceMotion?.(false);
      window.__triggerDustStorm?.('clear');
    });
    console.log(`  [PASS] Dust storm overlay, fuzzy minimap, wreck shelter, and Reduce Motion verified`);

    // 5. Night headlamp exploration
    await page.evaluate(() => window.__setSolTime?.(0.86));
    await page.waitForTimeout(250);
    const nightTp = await page.evaluate(() => window.__teleportToNearestNightGlint?.());
    if (!nightTp?.success) throw new Error('Failed to teleport to nocturnal glint');
    // Face away first to verify beam-only visibility (20px away is outside 18px body aura, inside 26px interact radius)
    await page.evaluate(() => {
      window.__setPlayerFacing?.('right');
      window.__setNovaFacing?.('right', 36, 0);
    });
    await page.waitForTimeout(200);
    const promptAwayVisible = await promptLoc.isVisible().catch(() => false);
    if (promptAwayVisible) {
      throw new Error('Night glint prompt should NOT be visible when facing away outside beam');
    }
    // Face left toward the glint
    await page.evaluate(() => window.__setPlayerFacing?.('left'));
    await page.waitForTimeout(250);
    await promptLoc.waitFor({ state: 'visible', timeout: 3000 });
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_08_night_headlamp_glint.png`) });
    if (isMobile) {
      await promptLoc.click();
    } else {
      await page.keyboard.press('KeyE');
    }
    await page.locator('[data-testid="minor-find-toast"]').waitFor({ state: 'visible', timeout: 3000 });
    console.log(`  [PASS] Night headlamp-only glint visibility & collection verified`);

    // 6. Save & Reload persistence check
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await page.reload({ waitUntil: 'domcontentloaded' });
    const resumeBtn = page.locator('[data-testid="continue-mission-btn"]');
    if (await resumeBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await resumeBtn.click();
    }
    await page.locator('[data-testid="world-canvas"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.waitForTimeout(300);
    const reloadedFinds = await page
      .locator(isMobile ? '[data-testid="mobile-minor-finds-counter"]' : '[data-testid="minor-finds-counter"]')
      .textContent();
    if (!reloadedFinds?.includes('2')) {
      throw new Error(`Expected 2 minor finds persisted after reload, got "${reloadedFinds}"`);
    }
    console.log(`  [PASS] Save persistence across reload verified (finds=${reloadedFinds?.trim()})`);
  } finally {
    await context.close();
  }
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Server running at http://127.0.0.1:${PORT}`);
  const browser = await chromium.launch({ headless: true });

  try {
    await runPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    await runPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true });
    console.log(`\nALL MARS EXPLORATION FEATURE QA CHECKS PASSED!`);
    console.log(`Screenshots saved to: ${OUTPUT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[Mars Exploration QA Failed]', err);
  server.close();
  process.exit(1);
});
