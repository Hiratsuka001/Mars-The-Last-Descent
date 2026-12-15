import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4229;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/lava-tubes');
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

const tubes = (page) => page.evaluate(() => window.__getLavaTubes?.());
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

const SURFACE_ONLY = ['minimap-hud', 'quests-hud', 'signal-hud', 'touch-sonar-btn', 'touch-boost-btn', 'desktop-drone-btn', 'touch-drone-btn'];

async function enterTube(page, isMobile, index) {
  await page.evaluate((i) => window.__teleportToLavaTube?.(i), index);
  await page.waitForTimeout(350);
  const text = await promptText(page, isMobile);
  if (!/CLIMB DOWN/.test(text)) throw new Error(`Expected climb-down prompt, got "${text}"`);
  await interact(page, isMobile);
  const st = await tubes(page);
  if (!st.inside) throw new Error('Did not enter the tube');
  return st;
}

async function runPass(browser, { name, width, height, isMobile }) {
  console.log(`\n======================================================`);
  console.log(`Lava Tube QA Pass: ${name.toUpperCase()} (${width}x${height})`);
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

    // --- Entrances, and the trial courses from Phase B did not move ---
    const t0 = await tubes(page);
    if (!t0 || t0.tubes.length !== 3) throw new Error(`Expected 3 entrances, got ${t0?.tubes?.length}`);
    for (const t of t0.tubes) {
      const d = Math.hypot(t.worldX - start.x, t.worldY - start.y) / 16;
      if (d < 12 || d > 95) throw new Error(`Entrance ${t.id} is ${d.toFixed(1)} tiles out`);
    }
    const courses = await page.evaluate(() => window.__getTrials?.().tracks.map((t) => `${t.name} ${t.parS}`).join(', '));
    if (courses !== 'Dust Devil Dash 10.5, Mesa Circuit 13.5, Regolith Ring 15') throw new Error(`Trial courses changed: ${courses}`);
    console.log(`  [PASS] 3 entrances (${t0.tubes.map((t) => `${t.name}/layout ${t.layoutIndex}`).join(', ')}); trial courses unchanged`);

    // --- Climb down ---
    let st = await enterTube(page, isMobile, 0);
    const surfaceBefore = await page.evaluate(() => window.__getPlayer?.());
    const tube = t0.tubes[0];
    if (st.inside.tubeId !== tube.id) throw new Error('Entered the wrong tube');
    if (!(await visible(page, 'tube-hud'))) throw new Error('Tube HUD not shown inside');
    for (const id of SURFACE_ONLY) if (await visible(page, id)) throw new Error(`${id} still visible underground`);
    if (!/CLIMB|LADDER|OUT/.test(await promptText(page, isMobile))) throw new Error(`Expected ladder prompt, got "${await promptText(page, isMobile)}"`);
    if (!(await bubble(page)).includes('radio')) throw new Error(`No NOVA radio bubble: ${await bubble(page)}`);
    if (!isMobile) {
      const footer = await page.evaluate(() => document.body.innerText);
      if (/\[M\]:\s*Map|\[P\] Pet NOVA/.test(footer)) throw new Error('Map / Pet hints still listed underground');
    }
    console.log('  [PASS] Climbed down: interior HUD shown, surface controls hidden, ladder prompt');

    // Walking uses the real input and is stopped by walls
    const y0 = st.inside.y;
    if (isMobile) {
      await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown', key: 'ArrowDown', bubbles: true })));
      await page.waitForTimeout(500);
      await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowDown', key: 'ArrowDown', bubbles: true })));
    } else {
      await page.keyboard.down('ArrowDown');
      await page.waitForTimeout(500);
      await page.keyboard.up('ArrowDown');
    }
    st = await tubes(page);
    if (!(st.inside.y > y0 + 5)) throw new Error(`Walking did not move us (${y0} -> ${st.inside.y})`);
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(3000);
    await page.keyboard.up('ArrowLeft');
    st = await tubes(page);
    if (st.inside.x < 16) throw new Error(`Walked through the wall (x=${st.inside.x})`);
    const surfaceNow = await page.evaluate(() => window.__getPlayer?.());
    if (Math.hypot(surfaceNow.x - surfaceBefore.x, surfaceNow.y - surfaceBefore.y) > 1) throw new Error('Surface player moved while underground');
    console.log('  [PASS] Walking moves the astronaut inside; walls hold; the surface player stays parked');

    // O2 keeps draining
    await page.evaluate(() => window.__setOxygen?.('full'));
    const o2a = (await page.evaluate(() => window.__getOxygenState?.())).current;
    await page.waitForTimeout(2500);
    const o2b = (await page.evaluate(() => window.__getOxygenState?.())).current;
    if (!(o2b < o2a)) throw new Error(`O2 did not drain underground (${o2a} -> ${o2b})`);
    console.log(`  [PASS] Suit O2 drains underground (${o2a.toFixed(1)} -> ${o2b.toFixed(1)})`);

    // Ice deposit: +RP once
    const rp0 = await rp(page);
    await page.evaluate(() => window.__tubeReach?.('ice', 0));
    await page.waitForTimeout(250);
    if (!/ICE/.test(await promptText(page, isMobile))) throw new Error(`Expected ice prompt, got "${await promptText(page, isMobile)}"`);
    await interact(page, isMobile);
    st = await tubes(page);
    if (!st.looted.includes(`${tube.id}_ice0`)) throw new Error(`Ice not recorded: ${JSON.stringify(st.looted)}`);
    if ((await rp(page)) !== rp0 + 1) throw new Error(`Expected +1 RP for ice, got ${rp0} -> ${await rp(page)}`);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(250);
    if ((await rp(page)) !== rp0 + 1) throw new Error('Ice paid twice');
    if (!/ICE 1\//.test((await page.locator('[data-testid="tube-hud"]').textContent()) || '')) throw new Error('Tube HUD ice count not updated');

    // Rare find: +3 RP and a NOVA fact
    await page.evaluate(() => window.__tubeReach?.('rare'));
    await page.waitForTimeout(250);
    if (!/COLLECT/.test(await promptText(page, isMobile))) throw new Error(`Expected collect prompt, got "${await promptText(page, isMobile)}"`);
    await interact(page, isMobile);
    if ((await rp(page)) !== rp0 + 4) throw new Error(`Expected +3 RP for the rare find, got ${await rp(page)}`);
    if (!/(Lavacicle|Gypsum|Opal)/.test(await bubble(page))) throw new Error(`No rare-find bubble: ${await bubble(page)}`);
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_a_inside.png`) });
    // NOVA's radio bubble must not cover the O2 gauge (the timer underground)
    const bubbleHit = await page.evaluate(() => {
      const b = document.querySelector('[data-testid="nova-speech-bubble"]')?.getBoundingClientRect();
      if (!b || b.width === 0) return 'no bubble';
      for (const m of document.querySelectorAll('[data-testid="o2-meter"]')) {
        const r = m.getBoundingClientRect();
        if (r.width === 0 || getComputedStyle(m).display === 'none') continue;
        if (b.left < r.right && r.left < b.right && b.top < r.bottom && r.top < b.bottom) return 'overlap';
      }
      return 'clear';
    });
    if (bubbleHit !== 'clear') throw new Error(`NOVA bubble vs O2 gauge: ${bubbleHit}`);
    if (isMobile) {
      await checkClear(page, 'tube-hud', `${name} tube pill`);
    }
    console.log('  [PASS] Ice sample (+1 RP, once) and rare find (+3 RP, NOVA fact)');

    // Reload while underground: back on the surface by the entrance, loot kept
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await reloadAndContinue(page);
    await page.evaluate(() => window.__setStormTimer?.(900));
    st = await tubes(page);
    if (st.inside) throw new Error('Still inside after a reload');
    if (!st.looted.includes(`${tube.id}_rare`) || !st.looted.includes(`${tube.id}_ice0`)) throw new Error(`Loot lost on reload: ${st.looted}`);
    const afterReload = await page.evaluate(() => window.__getPlayer?.());
    if (Math.hypot(afterReload.x - tube.worldX, afterReload.y - tube.worldY) > 40) throw new Error('Reload did not leave us at the entrance');
    console.log('  [PASS] Reload while underground: back at the entrance, loot kept');

    // Climb back out by the ladder
    await enterTube(page, isMobile, 0);
    await page.evaluate(() => window.__tubeReach?.('exit'));
    await page.waitForTimeout(250);
    await interact(page, isMobile);
    st = await tubes(page);
    if (st.inside) throw new Error('Ladder did not take us out');
    const out = await page.evaluate(() => window.__getPlayer?.());
    if (Math.hypot(out.x - tube.worldX, out.y - (tube.worldY + 14)) > 2) throw new Error('Not standing at the entrance after climbing out');
    if (!(await visible(page, 'minimap-hud'))) throw new Error('Minimap did not come back');
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_b_entrance.png`) });
    if (!isMobile) {
      // A clear look at the pit itself (NOVA usually stands on it right after climbing out)
      await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [tube.tileX + 4, tube.tileY + 3]);
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_c_pit.png`), clip: { x: width / 2 - 260, y: height / 2 - 200, width: 520, height: 400 } });
    }
    console.log('  [PASS] Ladder brings us back to the entrance with the surface HUD');

    // Running out of O2 underground: the usual blackout and rescue at the ship
    await enterTube(page, isMobile, 1);
    await page.evaluate(() => window.__setOxygen?.(0.2));
    await page.waitForFunction(() => window.__getLavaTubes?.().inside === null, null, { timeout: 15000 });
    await page.waitForTimeout(500);
    const rescued = await page.evaluate(() => window.__getPlayer?.());
    if (Math.hypot(rescued.x - start.x, rescued.y - start.y) > 80) throw new Error(`Not rescued to the ship: ${JSON.stringify(rescued)}`);
    if (!(await visible(page, 'minimap-hud'))) throw new Error('Surface HUD missing after the rescue');
    console.log('  [PASS] O2 blackout underground: rescued to the ship, surface HUD back');

    if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Lava Tube QA server running at http://127.0.0.1:${PORT}`);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    await runPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    await runPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true });
    await runPass(browser, { name: 'mobile_small', width: 360, height: 640, isMobile: true });
    await runPass(browser, { name: 'mobile_landscape', width: 844, height: 390, isMobile: true });
    await runPass(browser, { name: 'mobile_landscape_small', width: 740, height: 340, isMobile: true });
    console.log('\nALL LAVA TUBE QA CHECKS PASSED!');
    console.log(`Screenshots saved to: ${OUTPUT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[Lava Tube QA Failed]', err);
  server.close();
  process.exit(1);
});
