import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4223;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/meteor-showers');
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

const meteorState = (page) => page.evaluate(() => window.__getMeteorState?.());

async function runShowerAndCollect(page, { name, isMobile, label }) {
  await page.waitForTimeout(600); // let the nightfall bubble pass first
  await page.evaluate(() => window.__triggerMeteorShower?.(1.5));
  await page.waitForFunction(
    () => (document.querySelector('[data-testid="nova-bubble-text"]')?.textContent || '').includes('Meteor shower'),
    null,
    { timeout: 3000 },
  );
  console.log(`  [PASS] ${label}: NOVA calls the shower`);
  await page.waitForFunction(() => window.__getMeteorState?.().phase === 'falling', null, { timeout: 5000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_${label}_a_falling.png`) });
  await page.waitForFunction(
    () => {
      const s = window.__getMeteorState?.();
      return s && s.phase === 'idle' && s.fragments.length >= 1;
    },
    null,
    { timeout: 20000 },
  );
  const st = await meteorState(page);
  const player = await page.evaluate(() => window.__getPlayer?.());
  for (const f of st.fragments) {
    const d = Math.hypot(f.worldX - player.x, f.worldY - player.y) / 16;
    if (d < 12 || d > 44) throw new Error(`Fragment ${f.id} landed ${d.toFixed(1)} tiles away`);
  }
  console.log(`  [PASS] ${label}: shower landed ${st.fragments.length} fragments (${st.fragments.map((f) => f.id).join(', ')})`);

  const before = await page.evaluate(() => window.__getMinorFindState?.());
  const tp = await page.evaluate(() => window.__teleportToMeteorFragment?.());
  if (!tp?.success) throw new Error('Could not teleport to a fragment');
  await page.waitForTimeout(350);
  const promptSel = isMobile ? '[data-testid="touch-interact-btn"]' : '[data-testid="interact-prompt"]';
  const prompt = page.locator(promptSel);
  await prompt.waitFor({ state: 'visible', timeout: 3000 });
  await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_${label}_b_fragment.png`) });
  if (isMobile) await prompt.click();
  else await page.keyboard.press('KeyE');
  await page.waitForTimeout(350);
  const after = await page.evaluate(() => window.__getMinorFindState?.());
  const stAfter = await meteorState(page);
  if (!after.collected.includes(tp.id) || after.collected.length !== before.collected.length + 1) {
    throw new Error(`Fragment ${tp.id} not collected: ${JSON.stringify(after)}`);
  }
  if (stAfter.fragments.some((f) => f.id === tp.id) || stAfter.fragments.length !== st.fragments.length - 1) {
    throw new Error(`Collected fragment still on the ground: ${JSON.stringify(stAfter)}`);
  }
  console.log(`  [PASS] ${label}: collected ${tp.id} as a meteorite find`);
  return tp.id;
}

async function runPass(browser, { name, width, height, isMobile }) {
  console.log(`\n======================================================`);
  console.log(`Meteor Shower QA Pass: ${name.toUpperCase()} (${width}x${height})`);
  console.log(`======================================================`);

  const context = await browser.newContext({ viewport: { width, height }, hasTouch: isMobile, isMobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  try {
    await enterMarsWorld(page);
    const initial = await meteorState(page);
    if (initial.phase !== 'idle' || initial.fragments.length !== 0 || initial.timerS < 200) {
      throw new Error(`Expected an idle shower with a long first delay, got ${JSON.stringify(initial)}`);
    }
    await page.waitForTimeout(1000);
    const ticking = await meteorState(page);
    if (!(ticking.timerS < initial.timerS - 0.5)) {
      throw new Error(`Shower countdown not running: ${initial.timerS} -> ${ticking.timerS}`);
    }
    console.log(`  [PASS] Natural shower countdown is running (${ticking.timerS.toFixed(1)} s left)`);
    await page.evaluate(() => window.__setSolTime?.(0.85));
    const firstId = await runShowerAndCollect(page, { name, isMobile, label: 'shower1' });

    // Save, reload: the shower is not saved, the collected fragment is
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await page.reload({ waitUntil: 'domcontentloaded' });
    const resumeBtn = page.locator('[data-testid="continue-mission-btn"]');
    if (await resumeBtn.isVisible({ timeout: 3000 }).catch(() => false)) await resumeBtn.click();
    await page.locator('[data-testid="world-canvas"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.waitForTimeout(400);
    await dismissNovaDialogue(page);
    const reloaded = await meteorState(page);
    const minor = await page.evaluate(() => window.__getMinorFindState?.());
    if (reloaded.phase !== 'idle' || reloaded.fragments.length !== 0) {
      throw new Error(`Expected a fresh shower state after reload, got ${JSON.stringify(reloaded)}`);
    }
    if (!minor.collected.includes(firstId)) throw new Error(`Collected fragment ${firstId} lost on reload`);
    console.log(`  [PASS] Reload keeps ${firstId} and restarts the shower countdown`);

    await page.evaluate(() => window.__setSolTime?.(0.85));
    const secondId = await runShowerAndCollect(page, { name, isMobile, label: 'shower2' });
    if (secondId === firstId) throw new Error('Second shower reused a fragment ID');

    if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Meteor Shower QA server running at http://127.0.0.1:${PORT}`);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    await runPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    await runPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true });
    console.log('\nALL METEOR SHOWER QA CHECKS PASSED!');
    console.log(`Screenshots saved to: ${OUTPUT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[Meteor Shower QA Failed]', err);
  server.close();
  process.exit(1);
});
