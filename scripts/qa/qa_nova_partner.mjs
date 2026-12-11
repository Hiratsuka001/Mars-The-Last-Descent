import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4215;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/nova-partner');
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
  console.log(`NOVA Partner QA Pass: ${name.toUpperCase()} (${width}x${height})`);
  console.log(`======================================================`);

  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: isMobile,
    isMobile,
  });
  const page = await context.newPage();

  try {
    await enterMarsWorld(page);

    // 1. Verify Bond starts at 0 and Codex displays Bond meter
    const initBond = await page.evaluate(() => window.__getNovaBondState?.());
    if (!initBond || initBond.bond !== 0 || initBond.tier !== 0) {
      throw new Error(`Expected initial bond 0 / tier 0, got ${JSON.stringify(initBond)}`);
    }

    if (!isMobile) {
      await page.keyboard.press('KeyP');
      await page.waitForTimeout(250);
      const afterPet = await page.evaluate(() => window.__getNovaBondState?.());
      if (!afterPet || afterPet.bond <= 0) {
        throw new Error(`Expected petting [P] to increase bond, got ${JSON.stringify(afterPet)}`);
      }
      const hudText = await page.locator('[data-testid="nova-bond-hud"]').textContent();
      if (!hudText?.includes('NOVA BOND')) {
        throw new Error(`Unexpected desktop nova-bond-hud text: "${hudText}"`);
      }
      console.log(`  [PASS] Desktop petting increased bond (${initBond.bond} -> ${afterPet.bond})`);
    } else {
      // Mobile top bar must NOT have nova-bond-hud
      if ((await page.locator('[data-testid="nova-bond-hud"]').count()) > 0) {
        const box = await page.locator('[data-testid="nova-bond-hud"]').boundingBox();
        if (box && box.width > 0) {
          throw new Error('Desktop nova-bond-hud should stay hidden on mobile viewport');
        }
      }
    }

    // Check Codex Bond pill
    await page.locator('[data-testid="codex-btn"]').click();
    const codexBond = page.locator('[data-testid="codex-nova-bond"]');
    await codexBond.waitFor({ state: 'visible', timeout: 3000 });
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_01_codex_bond.png`) });
    await page.locator('[data-testid="codex-close-btn"]').click();
    await page.locator('[data-testid="codex-modal"]').waitFor({ state: 'detached', timeout: 3000 });
    console.log(`  [PASS] Codex displays NOVA bond heart meter`);

    // 2. Set Bond to 80 and position 9 tiles above a non-night minor find
    await page.evaluate(() => window.__setNovaBond?.(80));
    const positioned = await page.evaluate(() => {
      const world = window.__getWorld?.();
      const player = window.__getPlayer?.();
      const list = window.__getMinorFindsNearby?.() || [];
      if (!world || !player || list.length === 0) return { success: false };
      const target = list.find((m) => !m.nightOnly) || list[0];
      const spawnTx = target.tileX;
      const spawnTy = target.tileY - 9;
      window.__teleportPlayer?.(spawnTx, spawnTy);
      // Center player cleanly at spawnTx, spawnTy so distance to target is exactly ~9 tiles (> 8)
      const p = window.__getPlayer?.();
      const n = window.__getNova?.();
      if (p) {
        p.x = spawnTx * 16 + 8;
        p.y = spawnTy * 16 + 12;
      }
      if (n && p) {
        n.x = p.x - 16;
        n.y = p.y;
      }
      return { success: true, id: target.id, tx: spawnTx, ty: spawnTy };
    });
    if (!positioned.success) {
      throw new Error('Failed to position player 9 tiles away from minor find');
    }

    const fetchBtnSel = isMobile ? '[data-testid="touch-fetch-btn"]' : '[data-testid="fetch-action-prompt"]';
    const fetchBtn = page.locator(fetchBtnSel);
    await fetchBtn.waitFor({ state: 'visible', timeout: 4000 });

    if (isMobile) {
      const overlapErr = await page.evaluate(() => {
        const getRect = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          return el ? el.getBoundingClientRect() : null;
        };
        const fetchR = getRect('touch-fetch-btn');
        const joyR = getRect('virtual-joystick');
        const mapR = getRect('minimap-hud');
        const chatR = getRect('nova-chat-trigger');
        if (!fetchR) return 'missing touch-fetch-btn';
        const checks = [
          ['virtual-joystick', joyR],
          ['minimap-hud', mapR],
          ['nova-chat-trigger', chatR],
        ];
        const ov = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
        for (const [label, r] of checks) {
          if (r && ov(fetchR, r)) return `touch-fetch-btn overlaps ${label}`;
        }
        return null;
      });
      if (overlapErr) throw new Error(overlapErr);
    }

    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_02_fetch_ready.png`) });

    if (isMobile) {
      await fetchBtn.click();
    } else {
      await page.keyboard.press('KeyF');
    }

    await page.waitForTimeout(250);
    const fetchingState = await page.evaluate(() => window.__getNovaBondState?.());
    if (fetchingState?.behaviour !== 'fetching_out' && fetchingState?.behaviour !== 'fetching_back') {
      throw new Error(`Expected NOVA fetching behaviour after triggering fetch, got ${JSON.stringify(fetchingState)}`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_03_fetching.png`) });

    // Wait for NOVA to complete retrieval and trigger normal collection toast/counter once
    await page.locator('[data-testid="minor-find-toast"]').waitFor({ state: 'visible', timeout: 6000 });
    const findsText1 = await page
      .locator(isMobile ? '[data-testid="mobile-minor-finds-counter"]' : '[data-testid="minor-finds-counter"]')
      .textContent();
    if (!findsText1?.includes('1')) {
      throw new Error(`Expected 1 collected find after NOVA fetch, got "${findsText1}"`);
    }

    // Ensure collect-once (does not increment again after staying idle)
    await page.waitForTimeout(1400);
    const findsText2 = await page
      .locator(isMobile ? '[data-testid="mobile-minor-finds-counter"]' : '[data-testid="minor-finds-counter"]')
      .textContent();
    if (!findsText2?.includes('1')) {
      throw new Error(`Expected collect-once (1) after fetch cooldown, got "${findsText2}"`);
    }
    const afterFetch = await page.evaluate(() => window.__getNovaBondState?.());
    if (!afterFetch || afterFetch.fetchCooldownS <= 0) {
      throw new Error(`Expected fetch cooldown active after retrieval, got ${JSON.stringify(afterFetch)}`);
    }
    console.log(`  [PASS] Fetch collected far find once (cooldown=${afterFetch.fetchCooldownS}s, counter="${findsText2?.trim()}")`);

    // 3. Save/reload persistence check for novaBond
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await page.reload({ waitUntil: 'domcontentloaded' });
    const resumeBtn = page.locator('[data-testid="continue-mission-btn"]');
    if (await resumeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await resumeBtn.click();
    }
    await page.locator('[data-testid="world-canvas"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.waitForTimeout(300);
    const reloadedBond = await page.evaluate(() => window.__getNovaBondState?.());
    if (!reloadedBond || reloadedBond.bond < 80 || reloadedBond.tier !== 3) {
      throw new Error(`Expected reloaded bond >= 80 / tier 3, got ${JSON.stringify(reloadedBond)}`);
    }
    console.log(`  [PASS] Bond persisted across save/reload (bond=${reloadedBond.bond}, tier=${reloadedBond.tier})`);
  } finally {
    await context.close();
  }
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`NOVA Partner QA server running at http://127.0.0.1:${PORT}`);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  try {
    await runPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    await runPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true });
    console.log('\nALL NOVA PARTNER QA CHECKS PASSED!');
    console.log(`Screenshots saved to: ${OUTPUT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[NOVA Partner QA Failed]', err);
  server.close();
  process.exit(1);
});
