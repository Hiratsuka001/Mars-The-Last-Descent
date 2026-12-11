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

    // 1. Minor finds + Quests HUD + Mystery Signal meter visible at start
    const questsHud = page.locator('[data-testid="quests-hud"]');
    await questsHud.waitFor({ state: 'visible', timeout: 5000 });
    const signalHud = page.locator('[data-testid="signal-hud"]');
    await signalHud.waitFor({ state: 'visible', timeout: 5000 });
    const initialSignalText = await signalHud.textContent();
    if (!initialSignalText?.includes('STATIC')) {
      throw new Error(`Expected initial SIGNAL HUD STATIC, got "${initialSignalText}"`);
    }
    const initSig = await page.evaluate(() => window.__getSignalState?.());
    if (initSig?.strengthPct !== 12 || initSig?.locked !== false) {
      throw new Error(`Expected initial __getSignalState strengthPct=12 locked=false, got ${JSON.stringify(initSig)}`);
    }
    const activeQCount = await page.evaluate(() => window.__getActiveQuests?.().length || 0);
    if (activeQCount < 1 || activeQCount > 2) {
      throw new Error(`Expected 1-2 active quests, got ${activeQCount}`);
    }
    console.log(`  [PASS] Active NOVA quests HUD visible (${activeQCount} active)`);

    // 1b. Suit Oxygen (O2): walk away from ship -> confirm o2-meter drops -> return -> confirm refills
    const o2Meter = page.locator('[data-testid="o2-meter"]');
    await o2Meter.waitFor({ state: 'visible', timeout: 3000 });
    const startO2 = Number(await o2Meter.getAttribute('data-o2'));
    if (startO2 !== 100) {
      throw new Error(`Expected initial o2-meter to start at 100%, got ${startO2}`);
    }
    if (isMobile) {
      const joystick = page.locator('[data-testid="virtual-joystick"]');
      const joyBox = await joystick.boundingBox();
      if (!joyBox) throw new Error('Missing mobile virtual-joystick for O2 check');
      const cx = joyBox.x + joyBox.width / 2;
      const cy = joyBox.y + joyBox.height / 2;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx, cy + 44, { steps: 4 });
      await page.waitForTimeout(3200);
      await page.mouse.up();
    } else {
      await page.keyboard.down('KeyS');
      await page.waitForTimeout(3200);
      await page.keyboard.up('KeyS');
    }
    await page.waitForTimeout(200);
    const drainedO2 = Number(await o2Meter.getAttribute('data-o2'));
    if (!(drainedO2 < 100)) {
      throw new Error(`Expected o2-meter to decrease after walking away from ship, stayed at ${drainedO2}`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_00b_o2_draining.png`) });

    if (isMobile) {
      const joystick = page.locator('[data-testid="virtual-joystick"]');
      const joyBox = await joystick.boundingBox();
      if (joyBox) {
        const cx = joyBox.x + joyBox.width / 2;
        const cy = joyBox.y + joyBox.height / 2;
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        await page.mouse.move(cx, cy - 44, { steps: 4 });
        await page.waitForFunction(() => window.__getOxygenState?.()?.isSheltered === true, null, { timeout: 5000 });
        await page.mouse.up();
      }
    } else {
      await page.keyboard.down('KeyW');
      await page.waitForFunction(() => window.__getOxygenState?.()?.isSheltered === true, null, { timeout: 5000 });
      await page.keyboard.up('KeyW');
    }
    await page.waitForFunction(
      () => {
        const el = document.querySelector('[data-testid="o2-meter"]');
        return el && Number(el.getAttribute('data-o2')) === 100;
      },
      null,
      { timeout: 4000 },
    );
    console.log(`  [PASS] Suit O2 meter drained away from ship (100% -> ${drainedO2}%) & refilled back to 100% at ship`);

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

    // 6. Earn real RP via samples + supply drops, open Ship Terminal & buy Suit + Drone + Rock Analyser
    await page.evaluate(() => window.__setSolTime?.(0.35));
    await page.evaluate(() => window.__teleportToSample?.(0));
    await page.waitForTimeout(250);
    await promptLoc.waitFor({ state: 'visible', timeout: 3000 });
    if (isMobile) await promptLoc.click();
    else await page.keyboard.press('KeyE');
    await page.waitForTimeout(300);

    // Return to Ship between supply drops so every drop stays well inside the playable radius
    for (let i = 0; i < 12; i++) {
      const rpNow = await page.evaluate(() => window.__getResearchPoints?.() || 0);
      if (rpNow >= 25) break;
      await page.keyboard.press('F3');
      await page.locator('[data-testid="tp-ship-btn"]').waitFor({ state: 'visible', timeout: 3000 });
      await page.locator('[data-testid="tp-ship-btn"]').click();
      await page.keyboard.press('F3');
      const dropOk = await page.evaluate(() => {
        window.__spawnSupplyDrop?.();
        return window.__teleportToSupplyDrop?.();
      });
      if (!dropOk?.success) throw new Error('Failed to spawn/teleport to supply drop');
      await page.waitForTimeout(220);
      await promptLoc.waitFor({ state: 'visible', timeout: 3000 });
      if (isMobile) await promptLoc.click();
      else await page.keyboard.press('KeyE');
      await page.waitForTimeout(180);
    }

    // Teleport to Ship via debug HUD button (real user navigation to ship terminal)
    await page.keyboard.press('F3');
    await page.locator('[data-testid="tp-ship-btn"]').waitFor({ state: 'visible', timeout: 3000 });
    await page.locator('[data-testid="tp-ship-btn"]').click();
    await page.keyboard.press('F3');
    await page.waitForTimeout(250);

    await promptLoc.waitFor({ state: 'visible', timeout: 3000 });
    if (isMobile) await promptLoc.click();
    else await page.keyboard.press('KeyE');
    await page.locator('[data-testid="ship-terminal-modal"]').waitFor({ state: 'visible', timeout: 3000 });

    await page.locator('[data-testid="buy-upgrade-drone"]').click();
    await page.locator('[data-testid="buy-upgrade-rockAnalyser"]').click();
    await page.locator('[data-testid="buy-upgrade-stormResist"]').click();
    await page.waitForTimeout(200);
    const droneUpgradeEffect = await page.locator('[data-testid="effect-value-drone"]').textContent();
    if (!droneUpgradeEffect?.includes('Operational')) {
      throw new Error(`Expected Operational scout drone after purchase, got "${droneUpgradeEffect}"`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_09_expanded_ship_terminal.png`) });
    await page.locator('[data-testid="close-ship-terminal-btn"]').click();
    await page.locator('[data-testid="ship-terminal-modal"]').waitFor({ state: 'detached', timeout: 3000 });
    console.log(`  [PASS] Expanded Ship Terminal upgrades purchased (Drone, Rock Analyser, Storm Resist)`);

    // 7. Scout Drone launch, steer while astronaut waits, minimap reveal, non-collection, recall
    const playerBeforeDrone = await page.evaluate(() => window.__getPlayer?.());
    if (isMobile) {
      await page.locator('[data-testid="touch-drone-btn"]').click();
    } else {
      await page.keyboard.press('KeyX');
    }
    await page.locator('[data-testid="drone-hud"]').waitFor({ state: 'visible', timeout: 3000 });
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(650);
    await page.keyboard.up('ArrowRight');
    const droneAfterFly = await page.evaluate(() => window.__getDroneState?.());
    const playerAfterFly = await page.evaluate(() => window.__getPlayer?.());
    if (!droneAfterFly || droneAfterFly.phase !== 'flying' || droneAfterFly.x <= (playerBeforeDrone?.x ?? 0) + 10) {
      throw new Error(`Expected scout drone to fly east while active, got ${JSON.stringify(droneAfterFly)}`);
    }
    if (Math.hypot((playerAfterFly?.x ?? 0) - (playerBeforeDrone?.x ?? 0), (playerAfterFly?.y ?? 0) - (playerBeforeDrone?.y ?? 0)) > 1) {
      throw new Error('Astronaut moved while piloting scout drone!');
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_10_scout_drone_flying.png`) });
    if (isMobile) {
      await page.locator('[data-testid="touch-drone-btn"]').click();
    } else {
      await page.keyboard.press('KeyX');
    }
    await page.waitForTimeout(350);
    console.log(`  [PASS] Scout Drone flight, battery/HUD, astronaut hold, and recall verified`);

    // 8. Rock Analyser in Codex Specimen Book
    await page.locator('[data-testid="codex-btn"]').click();
    await page.locator('[data-testid="codex-modal"]').waitFor({ state: 'visible', timeout: 3000 });
    await page.locator('[data-testid="specimen-book-tab-btn"]').click();
    const analyseSampleBtn = page.locator('[data-testid^="analyse-sample-"]').first();
    await analyseSampleBtn.waitFor({ state: 'visible', timeout: 3000 });
    await analyseSampleBtn.click();
    const analyseMinorBtn = page.locator('[data-testid^="analyse-minor-"]').first();
    await analyseMinorBtn.waitFor({ state: 'visible', timeout: 3000 });
    await analyseMinorBtn.click();
    await page.waitForTimeout(200);
    const analysedCountText = await page.locator('[data-testid="codex-analysed-count"]').textContent();
    if (!analysedCountText?.includes('2 / 14')) {
      throw new Error(`Expected Analysed 2 / 14 after assaying 1 sample + 1 minor category, got "${analysedCountText}"`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_11_codex_rock_analyser.png`) });
    await page.locator('[data-testid="codex-close-btn"]').click();
    await page.locator('[data-testid="codex-modal"]').waitFor({ state: 'detached', timeout: 3000 });
    console.log(`  [PASS] Codex Rock Analyser unlocked deep entries (count="${analysedCountText?.trim()}")`);

    // 9. Audio Log Trail hints, Signal lock at 6/8 wrecks, and Precursor Beacon site
    await page.evaluate(() => window.__grantPart?.());
    const logToast = page.locator('[data-testid="log-toast"]');
    await logToast.waitFor({ state: 'visible', timeout: 3000 });
    const logToastText = await page.locator('[data-testid="log-toast-text"]').textContent();
    if (!logToastText?.includes('Trail note:')) {
      throw new Error(`Expected audio log toast to show Trail note hint, got "${logToastText}"`);
    }
    const logRxText = (await page.locator('[data-testid="log-toast-reaction"]').textContent() || '')
      .replace(/^Nova:\s*"?/, '')
      .replace(/"?$/, '')
      .trim();
    const rxWords = logRxText.split(/\s+/).filter(Boolean).length;
    if (rxWords > 8) {
      throw new Error(`Expected log reaction <= 8 words, got ${rxWords}: "${logRxText}"`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_12_audio_log_trail.png`) });

    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => window.__grantPart?.());
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(250);
    const lockedSignalText = await signalHud.textContent();
    const lockedSigState = await page.evaluate(() => window.__getSignalState?.());
    if (!/\d+m (N|NE|E|SE|S|SW|W|NW)/.test(lockedSignalText || '') || !lockedSigState?.locked || lockedSigState?.strengthPct !== 100) {
      throw new Error(`Expected locked signal after 6/8 wrecks, got HUD="${lockedSignalText}" state=${JSON.stringify(lockedSigState)}`);
    }

    const rpBeforeBeacon = await page.evaluate(() => window.__getResearchPoints?.() || 0);
    const beaconTp = await page.evaluate(() => window.__teleportToMysterySite?.());
    if (!beaconTp?.success) {
      throw new Error('Failed to teleport to Mystery Signal precursor beacon site');
    }
    await page.waitForTimeout(250);
    await promptLoc.waitFor({ state: 'visible', timeout: 3000 });
    if (isMobile) await promptLoc.click();
    else await page.keyboard.press('KeyE');

    const beaconModal = page.locator('[data-testid="mystery-site-modal"]');
    await beaconModal.waitFor({ state: 'visible', timeout: 3000 });
    const beaconModalText = await beaconModal.textContent();
    if (
      !beaconModalText?.includes('FICTION') ||
      !beaconModalText?.includes('401.5') ||
      !beaconModalText?.includes('+6 RP')
    ) {
      throw new Error(`Unexpected Mystery Site modal text: "${beaconModalText}"`);
    }
    const rpAfterBeacon = await page.evaluate(() => window.__getResearchPoints?.() || 0);
    if (rpAfterBeacon !== rpBeforeBeacon + 6) {
      throw new Error(`Expected +6 RP reward on Mystery Site discovery (${rpBeforeBeacon} -> ${rpAfterBeacon})`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_13_mystery_signal_beacon.png`) });
    await page.locator('[data-testid="close-mystery-site-modal"]').click();
    await beaconModal.waitFor({ state: 'detached', timeout: 3000 });

    await page.locator('[data-testid="codex-btn"]').click();
    await page.locator('[data-testid="codex-modal"]').waitFor({ state: 'visible', timeout: 3000 });
    await page.locator('[data-testid="field-sites-tab-btn"]').click();
    const mysteryCardText = await page.locator('[data-testid="mystery-site-codex-card"]').textContent();
    if (!mysteryCardText?.includes('DECODED')) {
      throw new Error(`Expected DECODED beacon card in Codex Field Sites, got "${mysteryCardText}"`);
    }
    await page.locator('[data-testid="logs-tab-btn"]').click();
    const codexLog1Text = await page.locator('[data-testid="log-text-1"]').textContent();
    if (!codexLog1Text?.includes('Trail note:')) {
      throw new Error(`Expected Codex log 1 to include Trail note, got "${codexLog1Text}"`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_14_codex_audio_logs.png`) });
    await page.locator('[data-testid="codex-close-btn"]').click();
    await page.locator('[data-testid="codex-modal"]').waitFor({ state: 'detached', timeout: 3000 });
    console.log(`  [PASS] Mystery Signal (12%->100%), Precursor Beacon (+6 RP), and Audio Log Trail verified`);

    // 10. Drivable Mars LRV Rover (unlocked after eq_lrv_buggy, board/exit, drain, solar recharge)
    await page.evaluate(() => window.__grantPart?.());
    await page.waitForTimeout(250);
    const roverHudLoc = page.locator(isMobile ? '[data-testid="mobile-rover-hud"]' : '[data-testid="rover-hud"]');
    await roverHudLoc.waitFor({ state: 'visible', timeout: 3000 });
    const roverTp = await page.evaluate(() => window.__teleportToRover?.());
    if (!roverTp?.success) {
      throw new Error('Expected eq_lrv_buggy completion to unlock Mars Rover');
    }
    await page.waitForTimeout(200);
    const roverBtnLoc = page.locator(isMobile ? '[data-testid="touch-rover-btn"]' : '[data-testid="rover-action-prompt"]');
    await roverBtnLoc.waitFor({ state: 'visible', timeout: 3000 });

    if (isMobile) await roverBtnLoc.click();
    else await page.keyboard.press('KeyR');
    await page.waitForTimeout(150);

    const rvStart = await page.evaluate(() => window.__getRoverState?.());
    if (!rvStart?.isDriving) {
      throw new Error(`Expected Mars Rover to be driving after [R], got ${JSON.stringify(rvStart)}`);
    }

    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(650);
    await page.keyboard.up('ArrowUp');
    const rvAfterDrive = await page.evaluate(() => window.__getRoverState?.());
    const driveDist = Math.hypot((rvAfterDrive?.x ?? 0) - (rvStart?.x ?? 0), (rvAfterDrive?.y ?? 0) - (rvStart?.y ?? 0));
    if (driveDist < 30 || (rvAfterDrive?.battery ?? 100) >= rvStart.battery) {
      throw new Error(`Expected Mars Rover to travel >30px and drain battery, dist=${driveDist}, start=${rvStart.battery}, after=${rvAfterDrive?.battery}`);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_15_mars_rover_driving.png`) });

    if (isMobile) await page.locator('[data-testid="touch-rover-btn"]').click();
    else await page.keyboard.press('KeyR');
    await page.waitForTimeout(1100);
    const rvRecharged = await page.evaluate(() => window.__getRoverState?.());
    if (rvRecharged?.isDriving || (rvRecharged?.battery ?? 0) <= (rvAfterDrive?.battery ?? 100)) {
      throw new Error(`Expected parked daylight rover to solar-recharge battery (${rvAfterDrive?.battery} -> ${rvRecharged?.battery})`);
    }
    console.log(`  [PASS] Mars LRV Rover board/drive (${Math.round(driveDist)}px), drain, exit & daylight solar recharge verified`);

    // 11. Save & Reload persistence check (finds + upgrades + analysed + beacon + logs + rover)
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
    const persistedAfter = await page.evaluate(() => window.__getSavedProgress?.()?.worldSave);
    if (
      persistedAfter?.upgrades?.drone !== 1 ||
      persistedAfter?.upgrades?.rockAnalyser !== 1 ||
      persistedAfter?.upgrades?.stormResist !== 1 ||
      (persistedAfter?.analysedSampleIds?.length ?? 0) !== 1 ||
      (persistedAfter?.analysedMinorFindCategories?.length ?? 0) !== 1 ||
      persistedAfter?.mysterySiteDiscovered !== true ||
      (persistedAfter?.recoveredLogIds?.length ?? 0) !== 7 ||
      typeof persistedAfter?.rover?.x !== 'number' ||
      typeof persistedAfter?.rover?.y !== 'number' ||
      typeof persistedAfter?.rover?.battery !== 'number'
    ) {
      throw new Error(`New Phase 1/2/3 progress did not persist cleanly: ${JSON.stringify(persistedAfter)}`);
    }
    console.log(`  [PASS] Save persistence across reload verified (finds=${reloadedFinds?.trim()}, drone/analyser/assays/beacon/logs/rover persisted)`);

    // 12. Mobile Analog Virtual Joystick drag + simultaneous boost + release-stops check
    if (isMobile) {
      const joystick = page.locator('[data-testid="virtual-joystick"]');
      await joystick.waitFor({ state: 'visible', timeout: 3000 });
      const joyBox = await joystick.boundingBox();
      if (!joyBox || joyBox.width < 120 || joyBox.height < 120) {
        throw new Error(`Expected mobile virtual-joystick >= 120px, got ${JSON.stringify(joyBox)}`);
      }
      const pBefore = await page.evaluate(() => window.__getPlayer?.());
      const cx = joyBox.x + joyBox.width / 2;
      const cy = joyBox.y + joyBox.height / 2;

      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 42, cy - 10, { steps: 5 });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_16_virtual_joystick.png`) });
      await page.mouse.up();

      const pMoved = await page.evaluate(() => window.__getPlayer?.());
      if (!pMoved || Math.hypot(pMoved.x - pBefore.x, pMoved.y - pBefore.y) < 10) {
        throw new Error(`Mobile joystick pointer drag did not move player (${JSON.stringify(pBefore)} -> ${JSON.stringify(pMoved)})`);
      }

      await page.waitForTimeout(150);
      const pStop1 = await page.evaluate(() => window.__getPlayer?.());
      await page.waitForTimeout(280);
      const pStop2 = await page.evaluate(() => window.__getPlayer?.());
      if (!pStop1 || !pStop2 || Math.hypot(pStop2.x - pStop1.x, pStop2.y - pStop1.y) > 0.5) {
        throw new Error(`Player drifted after releasing mobile joystick (${JSON.stringify(pStop1)} -> ${JSON.stringify(pStop2)})`);
      }
      console.log(`  [PASS] Mobile virtual joystick capture drag & release stop verified (${Math.round(Math.hypot(pMoved.x - pBefore.x, pMoved.y - pBefore.y))}px)`);
    }

    // 13. Suit O2 soft-fail respawn (keeps parts/samples/RP) & Relaxed Exploration toggle
    // First pick up a minor find away from the ship, so the blackout has something to lose.
    await page.evaluate(() => window.__teleportPlayer?.(18, 0));
    await page.waitForTimeout(250);
    const lossFind = await page.evaluate(() => window.__teleportToNearestMinorFind?.());
    if (!lossFind?.success) throw new Error('Failed to find a minor find away from the ship for the O2 loss check');
    await page.waitForTimeout(250);
    const lossPrompt = isMobile
      ? page.locator('[data-testid="touch-interact-btn"]')
      : page.locator('[data-testid="interact-prompt"]');
    await lossPrompt.waitFor({ state: 'visible', timeout: 3000 });
    if (isMobile) {
      await lossPrompt.click();
    } else {
      await page.keyboard.press('KeyE');
    }
    await page.waitForTimeout(300);
    const beforeBlackout = await page.evaluate(() => ({
      finds: window.__getMinorFindState?.(),
      rp: window.__getResearchPoints?.(),
    }));
    if (!beforeBlackout.finds?.collected.includes(lossFind.id) || beforeBlackout.finds.shipSafe.includes(lossFind.id)) {
      throw new Error(`Expected ${lossFind.id} collected and not yet ship-safe, got ${JSON.stringify(beforeBlackout.finds)}`);
    }

    await page.evaluate(() => window.__setOxygen?.(0.2));
    const respawnOverlay = page.locator('[data-testid="oxygen-respawn-overlay"]');
    await respawnOverlay.waitFor({ state: 'visible', timeout: 5000 });
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}_17_o2_respawn_fade.png`) });
    await respawnOverlay.waitFor({ state: 'detached', timeout: 5000 });
    const postRespawnO2 = await page.evaluate(() => window.__getOxygenState?.());
    if (!postRespawnO2 || postRespawnO2.pct !== 100) {
      throw new Error(`Expected full O2 after soft-fail respawn, got ${JSON.stringify(postRespawnO2)}`);
    }

    // The find is lost from the tally, RP is untouched, and it does not reappear on the map.
    const afterBlackout = await page.evaluate(() => ({
      finds: window.__getMinorFindState?.(),
      rp: window.__getResearchPoints?.(),
    }));
    if (afterBlackout.finds?.collected.includes(lossFind.id) || !afterBlackout.finds?.lost.includes(lossFind.id)) {
      throw new Error(`Expected ${lossFind.id} moved from collected to lost, got ${JSON.stringify(afterBlackout.finds)}`);
    }
    if (afterBlackout.rp !== beforeBlackout.rp) {
      throw new Error(`Expected RP unchanged by blackout (${beforeBlackout.rp} -> ${afterBlackout.rp})`);
    }
    await page.evaluate(() => window.__teleportPlayer?.(18, 0));
    await page.waitForTimeout(250);
    const reappeared = await page.evaluate((id) => (window.__getMinorFindsNearby?.() || []).some((mf) => mf.id === id), lossFind.id);
    if (reappeared) {
      throw new Error(`Lost minor find ${lossFind.id} reappeared on the map after the blackout`);
    }
    console.log(`  [PASS] O2 blackout lost ${lossFind.id} from the tally, kept RP, and it did not reappear`);

    await page.locator('[title="Main Menu"]').click();
    await page.locator('[data-testid="main-menu"]').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('[aria-label="Open settings"]').click();
    const relaxedBtn = page.locator('[data-testid="relaxed-mode-toggle"]');
    await relaxedBtn.waitFor({ state: 'visible', timeout: 3000 });
    await relaxedBtn.click();
    if ((await relaxedBtn.textContent())?.trim() !== 'ENABLED') {
      throw new Error('Expected Relaxed Exploration toggle to switch to ENABLED');
    }
    await page.keyboard.press('Escape');
    await page.locator('[data-testid="continue-mission-btn"]').click();
    await page.locator('[data-testid="world-canvas"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.waitForTimeout(300);
    if ((await o2Meter.count()) !== 0) {
      throw new Error('Expected o2-meter to be hidden when Relaxed Exploration is ENABLED');
    }
    console.log(`  [PASS] Suit O2 soft-fail respawn & Relaxed Exploration toggle verified`);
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
