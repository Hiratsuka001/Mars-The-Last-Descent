import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4225;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/outposts');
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

const outposts = (page) => page.evaluate(() => window.__getOutposts?.() ?? []);
const rp = (page) => page.evaluate(() => window.__getResearchPoints?.() ?? 0);
const bubble = (page) => page.evaluate(() => document.querySelector('[data-testid="nova-bubble-text"]')?.textContent || '');

/** Desktop: [B] key. Mobile: the OUTPOST button (only shown when it would do something). */
async function pressOutpost(page, isMobile) {
  if (isMobile) await page.locator('[data-testid="touch-outpost-btn"]').click();
  else await page.keyboard.press('KeyB');
  await page.waitForTimeout(250);
}

/** Walks a ring around the start until the HUD offers a deploy. */
async function findDeploySpot(page, start, radiusTiles, startAngle) {
  for (let i = 0; i < 24; i++) {
    const a = startAngle + (i * Math.PI * 2) / 24;
    const tx = Math.round(start.x / 16 + Math.cos(a) * radiusTiles);
    const ty = Math.round(start.y / 16 + Math.sin(a) * radiusTiles);
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [tx, ty]);
    await page.waitForTimeout(160);
    const hint = await page.locator('[data-testid="outpost-hint-btn"]').textContent();
    if (/Outpost \(\d+ RP\)/.test(hint || '')) return { tx, ty };
  }
  throw new Error(`No deploy spot found ${radiusTiles} tiles out`);
}

async function runPass(browser, { name, width, height, isMobile }) {
  console.log(`\n======================================================`);
  console.log(`Outpost QA Pass: ${name.toUpperCase()} (${width}x${height})`);
  console.log(`======================================================`);

  const context = await browser.newContext({ viewport: { width, height }, hasTouch: isMobile, isMobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  try {
    await enterMarsWorld(page);
    await page.waitForTimeout(600);
    const start = await page.evaluate(() => window.__getPlayer?.());

    // Next to the ship: refused, nothing spent
    await page.evaluate(() => window.__setResearchPoints?.(20));
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(250);
    if (!(await bubble(page)).includes('Too close to the ship')) throw new Error(`Expected ship refusal, got "${await bubble(page)}"`);
    if ((await rp(page)) !== 20 || (await outposts(page)).length !== 0) throw new Error('Refused deploy changed state');
    if (isMobile && (await page.locator('[data-testid="touch-outpost-btn"]').isVisible())) {
      throw new Error('Mobile outpost button shown where it cannot deploy');
    }
    console.log('  [PASS] Deploy refused next to the ship');

    // Too little RP: no deploy offer at all, [B] explains
    await page.evaluate(() => window.__setResearchPoints?.(1));
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [Math.round(start.x / 16) + 30, Math.round(start.y / 16)]);
    await page.waitForTimeout(250);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(250);
    const lowBubble = await bubble(page);
    if (!/deposit|ground here|Another outpost/.test(lowBubble)) throw new Error(`Expected a refusal, got "${lowBubble}"`);
    if ((await outposts(page)).length !== 0 || (await rp(page)) !== 1) throw new Error('Low-RP deploy changed state');
    console.log('  [PASS] Deploy refused without enough RP');

    // Deploy: first press arms, second confirms
    await page.evaluate(() => window.__setResearchPoints?.(20));
    const spot = await findDeploySpot(page, start, 28, 0);
    await pressOutpost(page, isMobile);
    if ((await outposts(page)).length !== 0) throw new Error('First press deployed without confirmation');
    if (!(await bubble(page)).includes('again to confirm')) throw new Error('No confirm prompt');
    await pressOutpost(page, isMobile);
    const list1 = await outposts(page);
    if (list1.length !== 1 || (await rp(page)) !== 17) throw new Error(`Deploy failed: ${JSON.stringify(list1)} rp=${await rp(page)}`);
    console.log(`  [PASS] Outpost deployed at ${spot.tx},${spot.ty} for 3 RP after confirming`);

    // Refill beside it
    await page.evaluate(() => window.__setOxygen?.(20));
    await page.waitForTimeout(1200);
    const ox = await page.evaluate(() => window.__getOxygenState?.());
    if (!(ox.current > 25 && ox.isSheltered)) throw new Error(`No outpost refill: ${JSON.stringify(ox)}`);
    if (!(await page.locator('[data-testid="outpost-hint-btn"]').textContent()).includes('Pack up')) {
      throw new Error('HUD does not offer pack-up beside the outpost');
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_a_outpost.png`) });
    console.log(`  [PASS] O2 refills beside the outpost (20 -> ${ox.current.toFixed(1)})`);

    // Second outpost costs more; too close to the first is refused
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [spot.tx + 6, spot.ty]);
    await page.waitForTimeout(200);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(250);
    if (!(await bubble(page)).includes('Another outpost')) throw new Error(`Expected spacing refusal, got "${await bubble(page)}"`);
    await findDeploySpot(page, start, 28, Math.PI);
    await pressOutpost(page, isMobile);
    await pressOutpost(page, isMobile);
    if ((await outposts(page)).length !== 2 || (await rp(page)) !== 12) throw new Error('Second deploy failed or wrong cost');
    console.log('  [PASS] Spacing enforced; second outpost cost 5 RP');

    // Night lights + persistence
    await page.evaluate(() => window.__setSolTime?.(0.85));
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_b_night.png`) });
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await page.reload({ waitUntil: 'domcontentloaded' });
    const resumeBtn = page.locator('[data-testid="continue-mission-btn"]');
    if (await resumeBtn.isVisible({ timeout: 3000 }).catch(() => false)) await resumeBtn.click();
    await page.locator('[data-testid="world-canvas"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.waitForTimeout(400);
    await dismissNovaDialogue(page);
    const reloaded = await outposts(page);
    if (reloaded.length !== 2 || (await rp(page)) !== 12) throw new Error(`Outposts lost on reload: ${JSON.stringify(reloaded)}`);
    console.log('  [PASS] Outposts and RP survive a reload');

    // Pack up refunds the latest deposit
    const first = reloaded[0];
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [first.tileX, first.tileY]);
    await page.waitForTimeout(250);
    await pressOutpost(page, isMobile);
    await pressOutpost(page, isMobile);
    const after = await outposts(page);
    if (after.length !== 1 || after[0].id === first.id || (await rp(page)) !== 17) {
      throw new Error(`Pack-up failed: ${JSON.stringify(after)} rp=${await rp(page)}`);
    }
    console.log('  [PASS] Packing up removes the outpost and refunds 5 RP');

    if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Outpost QA server running at http://127.0.0.1:${PORT}`);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    await runPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    await runPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true });
    console.log('\nALL OUTPOST QA CHECKS PASSED!');
    console.log(`Screenshots saved to: ${OUTPUT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[Outpost QA Failed]', err);
  server.close();
  process.exit(1);
});
