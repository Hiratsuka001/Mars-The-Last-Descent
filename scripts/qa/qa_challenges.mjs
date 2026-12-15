import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4228;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/challenges');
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

const trials = (page) => page.evaluate(() => window.__getTrials?.());
const bounties = (page) => page.evaluate(() => window.__getBounties?.());
const rp = (page) => page.evaluate(() => window.__getResearchPoints?.() ?? 0);
const bubble = (page) => page.evaluate(() => document.querySelector('[data-testid="nova-bubble-text"]')?.textContent || '');
const driveTo = async (page, g) => {
  await page.evaluate(([x, y]) => window.__driveRoverTo?.(x, y), [g.worldX, g.worldY]);
  await page.waitForTimeout(220);
};

/** Desktop [R]; phones use the rover button (portrait) or its landscape twin. */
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

async function interact(page, isMobile) {
  if (isMobile) await page.locator('[data-testid="touch-interact-btn"]').click();
  else await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
}

/** Runs a whole course: start gate, every checkpoint in order, back to the start. */
async function runCourse(page, track) {
  await driveTo(page, { worldX: track.gates[1].worldX, worldY: track.gates[1].worldY });
  await driveTo(page, track.gates[0]);
  for (let g = 1; g < track.gates.length; g++) await driveTo(page, track.gates[g]);
  await driveTo(page, track.gates[0]);
}

async function checkOnScreenAndClear(page, id, label) {
  const res = await page.evaluate((wanted) => {
    const el = document.querySelector(`[data-testid="${wanted}"]`);
    if (!el) return { missing: true };
    const r = el.getBoundingClientRect();
    const hits = [];
    for (const o of document.querySelectorAll('[data-testid]')) {
      if (o === el || o.contains(el) || el.contains(o)) continue;
      const oid = o.getAttribute('data-testid') || '';
      if (/nova-bubble|world-canvas|label|photo-flash/.test(oid)) continue;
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

const inZone = (r) => Math.abs(r.needle - (r.zoneStart + r.zoneWidth / 2)) < r.zoneWidth * 0.2;

/** Presses E as soon as the weather-mast needle sits in the band (same approach as the weather QA). */
async function pressWhenInZone(page) {
  await page.evaluate(
    (cond) =>
      new Promise((resolve, reject) => {
        const test = new Function('r', `return (${cond})(r);`);
        const started = performance.now();
        const tick = () => {
          const r = window.__getWeatherStations?.().repair;
          if (r && r.flashS === 0 && test(r)) {
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', key: 'e', bubbles: true }));
            resolve(true);
            return;
          }
          if (performance.now() - started > 8000) return reject(new Error('Timed out waiting for the needle'));
          requestAnimationFrame(tick);
        };
        tick();
      }),
    inZone.toString(),
  );
}

/** Puts the given bounties on the board through the save, then reloads. */
async function injectBounties(page, ids) {
  await page.evaluate(() => window.__saveCurrentWorldState?.());
  await page.evaluate(() => { window.__disableAutoSave = true; });
  await page.evaluate((list) => {
    const key = 'beyond_depth_save_v3';
    const save = JSON.parse(localStorage.getItem(key));
    const prev = save.worldSave.bounties || {};
    save.worldSave.bounties = { ...prev, active: list.map((id) => ({ id, progress: 0 })), taken: [] };
    localStorage.setItem(key, JSON.stringify(save));
  }, ids);
  await reloadAndContinue(page);
  await page.evaluate(() => window.__setStormTimer?.(900));
  if ((await page.evaluate(() => window.__getRoverState?.()))?.isDriving) await toggleRover(page, false);
  const got = (await page.evaluate(() => window.__getBounties?.())).active.map((a) => a.id);
  if (got.join() !== ids.join()) throw new Error(`Injected ${ids.join()} but board has ${got.join()}`);
}

const progressOf = async (page, id) =>
  (await page.evaluate(() => window.__getBounties?.())).active.find((a) => a.id === id)?.progress ?? -1;

/** Every bounty hook moves its bounty by one (desktop only; the UI path is covered per viewport). */
async function checkBountyHooks(page) {
  await injectBounties(page, ['b_finds_4', 'b_vista_2']);
  await page.evaluate(() => window.__teleportToNearestMinorFind?.());
  await page.waitForTimeout(350);
  await interact(page, false);
  if ((await progressOf(page, 'b_finds_4')) !== 1) throw new Error(`minor_find hook: ${await progressOf(page, 'b_finds_4')}`);
  await page.evaluate(() => window.__teleportToVista?.());
  await page.waitForTimeout(400);
  await interact(page, false);
  if ((await progressOf(page, 'b_vista_2')) !== 1) throw new Error(`vista_photo hook: ${await progressOf(page, 'b_vista_2')}`);
  // Quests panel shows bounty rows
  await page.locator('[data-testid="bounty-item-b_finds_4"]').waitFor({ state: 'visible', timeout: 2000 });

  await injectBounties(page, ['b_samples_2', 'b_o2_2']);
  await page.evaluate(() => window.__teleportToSample?.(0));
  await page.waitForTimeout(400);
  await interact(page, false);
  await page.waitForTimeout(500);
  if ((await progressOf(page, 'b_samples_2')) !== 1) throw new Error(`sample hook: ${await progressOf(page, 'b_samples_2')}`);
  for (const sel of ['[data-testid="discovery-modal-close-btn"]', '[data-testid="discovery-close-btn"]']) {
    const b = page.locator(sel);
    if (await b.isVisible().catch(() => false)) await b.click();
  }
  await page.keyboard.press('Escape');
  await dismissNovaDialogue(page);
  const tp = await page.evaluate(() => window.__teleportToO2Cache?.({ unrevealedOnly: true }));
  if (!tp?.success) throw new Error('No O2 cache to dig');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__setOxygen?.(60));
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(400);
  await interact(page, false);
  if ((await progressOf(page, 'b_o2_2')) !== 1) throw new Error(`o2_cache hook: ${await progressOf(page, 'b_o2_2')}`);

  await injectBounties(page, ['b_wx_2']);
  await page.evaluate(() => window.__teleportToWeatherStation?.(0));
  await page.waitForTimeout(300);
  await interact(page, false);
  for (let i = 0; i < 3 && (await page.evaluate(() => window.__getWeatherStations?.().repair)); i++) {
    await page.waitForTimeout(350);
    await pressWhenInZone(page);
  }
  await page.waitForTimeout(300);
  if ((await progressOf(page, 'b_wx_2')) !== 1) throw new Error(`weather_repair hook: ${await progressOf(page, 'b_wx_2')} ${JSON.stringify(await page.evaluate(() => { const w = window.__getWeatherStations?.(); return { repair: w?.repair, s0: w?.stations?.[0] }; }))}`);
  console.log('  [PASS] Bounty hooks: minor find, vista, sample, O2 cache and weather repair each count once');
}

/** Only bounties active (no NOVA quests): the panel still makes sense. */
async function checkBountiesOnlyPanel(page, isMobile, name) {
  await page.evaluate(() => window.__saveCurrentWorldState?.());
  await page.evaluate(() => { window.__disableAutoSave = true; });
  await page.evaluate(() => {
    const key = 'beyond_depth_save_v3';
    const save = JSON.parse(localStorage.getItem(key));
    save.worldSave.activeQuests = [];
    save.worldSave.bounties = { ...(save.worldSave.bounties || {}), active: [{ id: 'b_finds_8', progress: 3 }] };
    localStorage.setItem(key, JSON.stringify(save));
  });
  await reloadAndContinue(page);
  const quests = await page.evaluate(() => window.__getActiveQuests?.() ?? []);
  const panel = page.locator('[data-testid="quests-hud"]');
  const row = page.locator('[data-testid="bounty-item-b_finds_8"]');
  if (quests.length > 0) {
    console.log('  [SKIP] Bounties-only panel: the game re-offered quests on load');
    return;
  }
  const landscape = await page.evaluate(() => innerWidth > innerHeight && innerHeight < 500);
  if (landscape) {
    // Bounty rows are hidden on landscape phones, so a bounty-only panel would be an empty box
    if (await panel.isVisible()) throw new Error(`${name}: empty quests panel shown in landscape`);
    console.log('  [PASS] Bounty-only panel stays hidden on a landscape phone');
    return;
  }
  if (!(await panel.isVisible())) throw new Error(`${name}: quests panel hidden with an active bounty`);
  if (!(await row.isVisible())) throw new Error(`${name}: bounty row hidden`);
  await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_c_bounties_only.png`) });
  console.log(`  [PASS] Panel with only a bounty: "${((await panel.textContent()) || '').replace(/\s+/g, ' ').slice(0, 60)}"`);
}

async function runPass(browser, { name, width, height, isMobile }) {
  console.log(`\n======================================================`);
  console.log(`Challenges QA Pass: ${name.toUpperCase()} (${width}x${height})`);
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

    // --- Courses ---
    const t0 = await trials(page);
    if (!t0 || t0.tracks.length < 2) throw new Error(`Expected 2-3 courses, got ${JSON.stringify(t0?.tracks?.length)}`);
    for (const t of t0.tracks) {
      if (t.gates.length !== 6) throw new Error(`Course ${t.id} has ${t.gates.length} gates`);
      const d = Math.hypot(t.gates[0].worldX - start.x, t.gates[0].worldY - start.y) / 16;
      if (d < 8 || d > 80) throw new Error(`Course ${t.id} start is ${d.toFixed(1)} tiles out`);
      if (!(t.parS > 0)) throw new Error(`Course ${t.id} has no par`);
    }
    const courseSig = (t) => JSON.stringify(t.tracks.map((k) => [k.id, k.parS, k.gates.map((g) => [g.tileX, g.tileY])]));
    const sig0 = courseSig(t0);
    console.log(`  [PASS] ${t0.tracks.length} courses placed (${t0.tracks.map((t) => `${t.name} par ${t.parS}s`).join(', ')})`);

    // Unlock the rover through the save: parked right beside the start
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
    await page.evaluate(() => window.__teleportToRover?.());
    await page.waitForTimeout(300);
    await toggleRover(page, isMobile);
    let rover = await page.evaluate(() => window.__getRoverState?.());
    if (!rover?.isDriving) throw new Error(`Could not board the rover: ${JSON.stringify(rover)}`);
    console.log('  [PASS] Rover boarded');

    const track = (await trials(page)).tracks[0];
    // Near the start gate: the ready pill
    await driveTo(page, { worldX: track.gates[0].worldX + 60, worldY: track.gates[0].worldY });
    const pill = page.locator('[data-testid="trial-hud"]');
    await pill.waitFor({ state: 'visible', timeout: 2000 });
    if (!/DRIVE THROUGH THE GATE/.test((await pill.textContent()) || '')) throw new Error(`Unexpected ready pill: ${await pill.textContent()}`);
    if (isMobile) await checkOnScreenAndClear(page, 'trial-hud', `${name} ready pill`);
    console.log('  [PASS] Ready pill beside the start gate');

    // Start, then try to skip a gate
    const rp0 = await rp(page);
    await driveTo(page, track.gates[0]);
    let st = await trials(page);
    if (!st.run || st.run.trackId !== track.id) throw new Error('Run did not start at the gate');
    await driveTo(page, track.gates[3]);
    if ((await trials(page)).run.passed !== 0) throw new Error('A gate out of order counted');
    for (let g = 1; g < track.gates.length; g++) {
      await driveTo(page, track.gates[g]);
      const passed = (await trials(page)).run?.passed;
      if (passed !== g) throw new Error(`Gate ${g}: passed=${passed}`);
      if (g === 2) {
        if (!/GATE 3\/5/.test((await pill.textContent()) || '')) throw new Error(`Pill not tracking gates: ${await pill.textContent()}`);
        await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_a_running.png`) });
        if (isMobile) await checkOnScreenAndClear(page, 'trial-hud', `${name} running pill`);
      }
    }
    await driveTo(page, track.gates[0]);
    st = await trials(page);
    if (st.run) throw new Error('Run did not finish back at the start gate');
    const best = st.best[track.id];
    if (!(best > 0)) throw new Error(`No best time saved: ${JSON.stringify(st.best)}`);
    const expectRp = 2 + (best <= track.parS ? 1 : 0);
    if ((await rp(page)) !== rp0 + expectRp) throw new Error(`Expected +${expectRp} RP, got ${rp0} -> ${await rp(page)}`);
    if (!(await bubble(page)).includes('Finished!')) throw new Error(`No finish bubble: ${await bubble(page)}`);
    await page.waitForTimeout(400);
    if ((await trials(page)).run) throw new Error('Sitting on the finish gate restarted the clock');
    console.log(`  [PASS] Course finished in ${best}s (par ${track.parS}s): +${expectRp} RP, best saved`);

    // A second run pays nothing more
    const rp1 = await rp(page);
    await runCourse(page, track);
    if ((await trials(page)).run) throw new Error('Second run did not finish');
    if ((await rp(page)) !== rp1) throw new Error(`Repeat run paid RP: ${rp1} -> ${await rp(page)}`);
    console.log('  [PASS] Repeat runs pay no more RP');

    // Leaving the rover calls a run off
    await driveTo(page, { worldX: track.gates[1].worldX, worldY: track.gates[1].worldY });
    await driveTo(page, track.gates[0]);
    if (!(await trials(page)).run) throw new Error('Third run did not start');
    await driveTo(page, track.gates[1]);
    await toggleRover(page, isMobile);
    if ((await trials(page)).run) throw new Error('Run kept going after leaving the rover');
    if (!(await bubble(page)).includes('left the rover')) throw new Error(`No cancel bubble: ${await bubble(page)}`);
    console.log('  [PASS] Leaving the rover calls the run off');

    // --- Bounties ---
    await page.evaluate(([x, y]) => window.__teleportPlayer?.(x, y), [Math.floor(start.x / 16), Math.floor(start.y / 16)]);
    await page.waitForTimeout(400);
    await interact(page, isMobile);
    const modal = page.locator('[data-testid="ship-terminal-modal"]');
    await modal.waitFor({ state: 'visible', timeout: 3000 });
    const board = page.locator('[data-testid="bounty-board"]');
    await board.waitFor({ state: 'visible', timeout: 2000 });
    const offerIds = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid^="bounty-offer-"]')].map((e) => e.getAttribute('data-testid').replace('bounty-offer-', '')),
    );
    if (offerIds.length !== 3) throw new Error(`Expected 3 offers, got ${offerIds.join(', ')}`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_b_board.png`) });
    // Prefer bounties this script can finish quickly
    const easy = ['b_trial_1', 'b_par_1', 'b_vista_2', 'b_samples_2', 'b_finds_4', 'b_finds_8'];
    const pick = easy.find((id) => offerIds.includes(id));
    if (!pick) throw new Error(`No finishable bounty among ${offerIds.join(', ')}`);
    const other = offerIds.find((id) => id !== pick);
    await page.locator(`[data-testid="accept-bounty-${pick}"]`).click();
    await page.locator(`[data-testid="accept-bounty-${other}"]`).click();
    await page.waitForTimeout(200);
    const third = offerIds.find((id) => id !== pick && id !== other);
    if (third && (await page.locator(`[data-testid="bounty-offer-${third}"]`).count()) > 0) {
      if (await page.locator(`[data-testid="accept-bounty-${third}"]`).isEnabled()) throw new Error('A third bounty could be accepted');
    }
    let bs = await bounties(page);
    if (bs.active.length !== 2) throw new Error(`Expected 2 active bounties: ${JSON.stringify(bs)}`);
    await page.locator(`[data-testid="drop-bounty-${other}"]`).click();
    await page.waitForTimeout(200);
    bs = await bounties(page);
    if (bs.active.length !== 1 || bs.active[0].id !== pick) throw new Error(`Drop failed: ${JSON.stringify(bs)}`);
    if ((await page.locator(`[data-testid="bounty-offer-${other}"]`).count()) !== 0) throw new Error('A dropped offer came back the same sol');
    await page.locator('[data-testid="close-ship-terminal-btn"]').click();
    await modal.waitFor({ state: 'detached', timeout: 3000 });
    console.log(`  [PASS] Board: 3 offers, 2-active limit, drop works (kept ${pick})`);

    if (!(await page.evaluate(() => innerWidth > innerHeight && innerHeight < 500))) {
      const row = page.locator(`[data-testid="bounty-item-${pick}"]`);
      await row.waitFor({ state: 'visible', timeout: 2000 });
    }

    // Persist an accepted bounty and the best time (after building a cairn, to prove courses don't move)
    await page.evaluate(() => window.__triggerCairnAction?.());
    await page.evaluate(() => window.__saveCurrentWorldState?.());
    await reloadAndContinue(page);
    await page.evaluate(() => window.__setStormTimer?.(900));
    bs = await bounties(page);
    if (bs.active.length !== 1 || bs.active[0].id !== pick) throw new Error(`Bounty lost on reload: ${JSON.stringify(bs)}`);
    if (!((await trials(page)).best[track.id] > 0)) throw new Error('Best time lost on reload');
    if (courseSig(await trials(page)) !== sig0) throw new Error('Courses moved after play (collected finds, cairn) and a reload');
    console.log('  [PASS] Active bounty and best time survive a reload');

    // Complete it
    const rpB = await rp(page);
    if (pick === 'b_trial_1' || pick === 'b_par_1') {
      await page.evaluate(() => window.__teleportToRover?.());
      await page.waitForTimeout(300);
      await toggleRover(page, isMobile);
      await runCourse(page, track);
    } else if (pick === 'b_vista_2') {
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => window.__teleportToVista?.());
        await page.waitForTimeout(400);
        await interact(page, isMobile);
      }
    } else if (pick === 'b_samples_2') {
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => window.__teleportToSample?.(0));
        await page.waitForTimeout(400);
        await interact(page, isMobile);
        await page.waitForTimeout(400);
        await dismissNovaDialogue(page);
        const discovery = page.locator('[data-testid="discovery-modal-close-btn"], [data-testid="discovery-close-btn"]').first();
        if (await discovery.isVisible().catch(() => false)) await discovery.click();
      }
    } else {
      const n = pick === 'b_finds_4' ? 4 : 8;
      for (let i = 0; i < n; i++) {
        await page.evaluate(() => window.__teleportToNearestMinorFind?.());
        await page.waitForTimeout(350);
        await interact(page, isMobile);
      }
    }
    await page.waitForTimeout(400);
    bs = await bounties(page);
    if (bs.active.some((a) => a.id === pick)) throw new Error(`Bounty ${pick} not completed: ${JSON.stringify(bs)}`);
    if (bs.completedCount < 1) throw new Error('Completion not counted');
    if (!((await rp(page)) > rpB)) throw new Error('Bounty paid no RP');
    console.log(`  [PASS] Bounty ${pick} completed and paid (${rpB} -> ${await rp(page)} RP)`);
    if (courseSig(await trials(page)) !== sig0) throw new Error('Courses moved during play');

    if (!isMobile) await checkBountyHooks(page);
    await checkBountiesOnlyPanel(page, isMobile, name);

    if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Challenges QA server running at http://127.0.0.1:${PORT}`);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    await runPass(browser, { name: 'desktop', width: 1366, height: 768, isMobile: false });
    await runPass(browser, { name: 'mobile', width: 390, height: 844, isMobile: true });
    await runPass(browser, { name: 'mobile_landscape_small', width: 740, height: 340, isMobile: true });
    await runPass(browser, { name: 'mobile_landscape', width: 844, height: 390, isMobile: true });
    await runPass(browser, { name: 'mobile_small', width: 360, height: 640, isMobile: true });
    console.log('\nALL CHALLENGES QA CHECKS PASSED!');
    console.log(`Screenshots saved to: ${OUTPUT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[Challenges QA Failed]', err);
  server.close();
  process.exit(1);
});
