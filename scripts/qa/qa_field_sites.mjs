import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4221;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/field-sites');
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

const fieldState = (page) => page.evaluate(() => window.__getFieldSiteState?.());

async function runPass(browser, { name, width, height, isMobile }) {
  console.log(`\n======================================================`);
  console.log(`Field Sites QA Pass: ${name.toUpperCase()} (${width}x${height})`);
  console.log(`======================================================`);

  const context = await browser.newContext({ viewport: { width, height }, hasTouch: isMobile, isMobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  try {
    await enterMarsWorld(page);
    const minorBefore = await page.evaluate(() => window.__getMinorFindState?.());

    // 1. Buried cache is hidden until a sonar ping
    const tp = await page.evaluate(() => window.__teleportToO2Cache?.({ unrevealedOnly: true }));
    if (!tp?.success) throw new Error('No unrevealed O2 cache found near spawn');
    await page.waitForTimeout(300);
    let st = await fieldState(page);
    if (st.nearbyCacheId !== null || st.revealed.includes(tp.id)) {
      throw new Error(`Cache should be hidden before sonar, got ${JSON.stringify(st)}`);
    }
    console.log(`  [PASS] Cache ${tp.id} hidden before sonar`);

    await page.evaluate(() => window.__setOxygen?.(60));
    if (isMobile) await page.locator('[data-testid="touch-sonar-btn"]').click();
    else await page.keyboard.press('KeyQ');
    await page.waitForTimeout(350);
    st = await fieldState(page);
    if (!st.revealed.includes(tp.id) || st.nearbyCacheId !== tp.id) {
      throw new Error(`Sonar should reveal ${tp.id}, got ${JSON.stringify(st)}`);
    }
    const promptSel = isMobile ? '[data-testid="touch-interact-btn"]' : '[data-testid="interact-prompt"]';
    const prompt = page.locator(promptSel);
    await prompt.waitFor({ state: 'visible', timeout: 3000 });
    const promptText = (await prompt.textContent()) ?? '';
    if (!promptText.includes('O₂')) throw new Error(`Expected O2 dig prompt, got "${promptText}"`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_01_cache_revealed.png`) });
    console.log(`  [PASS] Sonar revealed cache; prompt reads "${promptText.trim()}"`);

    // 2. Digging it up refills O2 once
    const o2Before = await page.evaluate(() => window.__getOxygenState?.().current);
    if (isMobile) await prompt.click();
    else await page.keyboard.press('KeyE');
    await page.waitForTimeout(300);
    const o2After = await page.evaluate(() => window.__getOxygenState?.().current);
    st = await fieldState(page);
    if (!st.opened.includes(tp.id) || st.nearbyCacheId !== null) {
      throw new Error(`Cache should be opened, got ${JSON.stringify(st)}`);
    }
    if (!(o2After - o2Before >= 18)) throw new Error(`Expected ~+20 O2, got ${o2Before} -> ${o2After}`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_02_cache_opened.png`) });
    console.log(`  [PASS] Cache opened: O2 ${o2Before.toFixed(1)} -> ${o2After.toFixed(1)}`);

    // 3. Survey beacon: hint on foot, scan with the drone
    const rpBefore = await page.evaluate(() => window.__getResearchPoints?.());
    await page.evaluate(() => window.__setUpgradeLevel?.('drone', 1));
    const site = await page.evaluate(() => window.__teleportNearSurveySite?.());
    if (!site?.success) throw new Error('No survey beacon found near spawn');
    await page.waitForTimeout(400);
    const bubble = page.locator('[data-testid="nova-bubble-text"]');
    const bubbleText = (await bubble.textContent().catch(() => '')) ?? '';
    if (!bubbleText.includes('Survey beacon')) {
      throw new Error(`Expected on-foot survey hint, got "${bubbleText}"`);
    }
    console.log(`  [PASS] On-foot hint shown for ${site.id} (${site.host})`);

    if (isMobile) await page.locator('[data-testid="touch-drone-btn"]').click();
    else await page.keyboard.press('KeyX');
    await page.locator('[data-testid="drone-hud"]').waitFor({ state: 'visible', timeout: 3000 });
    const moved = await page.evaluate(({ x, y }) => window.__setDronePosition?.(x, y), { x: site.worldX, y: site.worldY });
    if (!moved) throw new Error('Drone did not launch');
    await page.waitForTimeout(700);
    st = await fieldState(page);
    if (st.scanSiteId !== site.id || !(st.scanProgress > 0)) {
      throw new Error(`Expected scan in progress on ${site.id}, got ${JSON.stringify(st)}`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_03_survey_scanning.png`) });
    await page.waitForTimeout(1400);
    st = await fieldState(page);
    const rpAfter = await page.evaluate(() => window.__getResearchPoints?.());
    if (!st.scanned.includes(site.id)) throw new Error(`Expected ${site.id} scanned, got ${JSON.stringify(st)}`);
    if (rpAfter !== rpBefore + 1) throw new Error(`Expected +1 RP from survey, got ${rpBefore} -> ${rpAfter}`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_04_survey_done.png`) });
    console.log(`  [PASS] Drone scanned ${site.id}: RP ${rpBefore} -> ${rpAfter}`);

    if (isMobile) await page.locator('[data-testid="touch-drone-btn"]').click();
    else await page.keyboard.press('KeyX');
    await page.waitForTimeout(300);

    // 4. Field sites never touch minor-find state
    const minorAfter = await page.evaluate(() => window.__getMinorFindState?.());
    if (JSON.stringify(minorAfter) !== JSON.stringify(minorBefore)) {
      throw new Error(`Minor-find state changed: ${JSON.stringify(minorBefore)} -> ${JSON.stringify(minorAfter)}`);
    }

    // 5. Save / reload keeps opened caches and scanned beacons
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await page.reload({ waitUntil: 'domcontentloaded' });
    const resumeBtn = page.locator('[data-testid="continue-mission-btn"]');
    if (await resumeBtn.isVisible({ timeout: 3000 }).catch(() => false)) await resumeBtn.click();
    await page.locator('[data-testid="world-canvas"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.waitForTimeout(400);
    st = await fieldState(page);
    if (!st.opened.includes(tp.id) || !st.revealed.includes(tp.id) || !st.scanned.includes(site.id)) {
      throw new Error(`Field-site state not persisted: ${JSON.stringify(st)}`);
    }
    console.log(`  [PASS] Opened cache and scanned beacon persisted across reload`);

    if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Field Sites QA server running at http://127.0.0.1:${PORT}`);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    await runPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    await runPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true });
    console.log('\nALL FIELD SITES QA CHECKS PASSED!');
    console.log(`Screenshots saved to: ${OUTPUT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[Field Sites QA Failed]', err);
  server.close();
  process.exit(1);
});
