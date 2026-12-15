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

/** The mobile OUTPOST button must sit fully on screen and clear of every other HUD control. */
async function checkOutpostButtonLayout(page, label) {
  const res = await page.evaluate(() => {
    const btn = document.querySelector('[data-testid="touch-outpost-btn"]');
    if (!btn) return { missing: true };
    const r = btn.getBoundingClientRect();
    const hits = [];
    for (const el of document.querySelectorAll('[data-testid]')) {
      if (el === btn || el.contains(btn) || btn.contains(el)) continue;
      const id = el.getAttribute('data-testid') || '';
      if (/nova-bubble|world-canvas|label/.test(id)) continue;
      const o = el.getBoundingClientRect();
      if (o.width === 0 || o.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) continue;
      if (r.left < o.right - 2 && o.left < r.right - 2 && r.top < o.bottom - 2 && o.top < r.bottom - 2) hits.push(id);
    }
    return { rect: { l: r.left, t: r.top, r: r.right, b: r.bottom }, vw: innerWidth, vh: innerHeight, hits };
  });
  if (res.missing) throw new Error(`${label}: outpost button missing`);
  const { rect, vw, vh, hits } = res;
  if (rect.l < 0 || rect.t < 0 || rect.r > vw + 0.5 || rect.b > vh + 0.5) {
    throw new Error(`${label}: outpost button off screen ${JSON.stringify(rect)} in ${vw}x${vh}`);
  }
  if (hits.length) throw new Error(`${label}: outpost button overlaps ${hits.join(', ')}`);
  console.log(`  [PASS] ${label}: outpost button on screen and clear of other controls`);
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

    // Find a valid spot, then drop the RP: the offer disappears and [B] explains the deposit
    await page.evaluate(() => window.__setResearchPoints?.(20));
    const spot = await findDeploySpot(page, start, 28, 0);
    await page.evaluate(() => window.__setResearchPoints?.(1));
    await page.waitForTimeout(250);
    if (isMobile && (await page.locator('[data-testid="touch-outpost-btn"]').isVisible())) {
      throw new Error('Mobile outpost button shown without enough RP');
    }
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(250);
    const lowBubble = await bubble(page);
    if (!lowBubble.includes('RP deposit')) throw new Error(`Expected the deposit refusal, got "${lowBubble}"`);
    if ((await outposts(page)).length !== 0 || (await rp(page)) !== 1) throw new Error('Low-RP deploy changed state');
    console.log('  [PASS] Deploy refused without enough RP');

    // Deploy: first press arms, second confirms
    await page.evaluate(() => window.__setResearchPoints?.(20));
    await page.waitForTimeout(250);
    if (isMobile) {
      await checkOutpostButtonLayout(page, `${name} deploy offer`);
      await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_0_offer.png`) });
    }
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
    if (after.length !== 1 || after[0].id === first.id || (await rp(page)) !== 14) {
      throw new Error(`Pack-up failed: ${JSON.stringify(after)} rp=${await rp(page)}`);
    }
    console.log('  [PASS] Packing up removes the outpost and refunds 2 of the 5 RP');

    // Arming then stepping away must not leave a stale "confirm" on the HUD
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [first.tileX, first.tileY]);
    await page.waitForTimeout(250);
    await pressOutpost(page, isMobile);
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [first.tileX + 1, first.tileY]);
    await page.waitForTimeout(300);
    const hud = await page.locator('[data-testid="outpost-hint-btn"]').getAttribute('class');
    if (hud.includes('text-amber-300')) throw new Error('HUD still armed after the action changed');
    console.log('  [PASS] Confirm is dropped when the action changes');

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
    for (const [w, h] of [[360, 640], [844, 390], [740, 340]]) {
      await runPass(browser, { name: `mobile_${w}x${h}`, width: w, height: h, isMobile: true });
    }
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
