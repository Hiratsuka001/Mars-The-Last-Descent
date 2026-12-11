/**
 * Mobile layout regression check for the Mars and Moon open-world HUDs.
 *
 * Real phones lose 100-180px of height to the browser's address bar and toolbar, and a
 * test browser can't fake those. So instead this checks, at phone sizes in portrait and
 * landscape (including heights with toolbars already taken off):
 *   - no element sizes itself with 100vh (.h-screen / .min-h-screen), which hides the
 *     bottom of the screen behind phone toolbars; the scene fills exactly the visible height;
 *   - the joystick and the main touch buttons are fully on screen;
 *   - top-bar items don't run off the right edge;
 *   - key controls don't overlap each other.
 *
 * Needs a fresh build: npm run build && node scripts/qa/qa_mobile_layout.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4214;
const DIST_DIR = path.resolve('dist');
const OUTPUT_DIR = path.resolve('qa-screenshots/mobile-layout');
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
  const file = fs.existsSync(filePath) && fs.statSync(filePath).isFile() ? filePath : path.join(DIST_DIR, 'index.html');
  res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

// [name, width, height] — visible heights, i.e. with phone toolbars already removed.
const SIZES = [
  ['portrait_390x664', 390, 664],
  ['portrait_375x553', 375, 553],
  ['portrait_360x560', 360, 560],
  ['landscape_844x390', 844, 390],
  ['landscape_740x340', 740, 340],
];

const MARS_SAVE = {
  version: 3,
  currentChapter: 4,
  unlockedMissions: [],
  quizzesCompleted: [],
  solvedMiniGames: [],
  badges: [],
  worldSave: {
    seed: 19970704,
    playerTileX: 50,
    playerTileY: 50,
    playerFacing: 'down',
    collectedPartIds: [],
    completedEquipmentIds: [],
    exploredFog: null,
    shipRepaired: false,
    playTimeSeconds: 60,
    lastSavedAt: 0,
  },
};

const MOON_SAVE = {
  version: 3,
  currentChapter: 8,
  unlockedMissions: [],
  quizzesCompleted: [],
  solvedMiniGames: [],
  badges: [],
  moonChapter: {
    relicIds: [],
    secretIds: [],
    iceScannedIds: [],
    monumentIds: [],
    lunarRockIds: [],
    thumperFired: false,
    completed: false,
    rpApplied: false,
  },
};

const SCENES = [
  {
    name: 'mars',
    save: MARS_SAVE,
    mustBeOnScreen: ['virtual-joystick', 'touch-boost-btn', 'touch-sonar-btn', 'minimap-hud', 'codex-btn', 'parts-hud', 'o2-meter', 'nova-chat-trigger'],
    mustNotOverlap: [
      ['minimap-hud', 'touch-boost-btn'],
      ['minimap-hud', 'touch-sonar-btn'],
      ['minimap-hud', 'virtual-joystick'],
      ['minimap-hud', 'nova-chat-trigger'],
      ['nova-chat-trigger', 'signal-hud'],
      ['nova-chat-trigger', 'virtual-joystick'],
      ['nova-chat-trigger', 'touch-boost-btn'],
      ['quests-hud', 'virtual-joystick'],
      ['parts-hud', 'codex-btn'],
      ['o2-meter', 'codex-btn'],
      ['o2-meter', 'quests-hud'],
      ['o2-meter', 'parts-hud'],
    ],
  },
  {
    name: 'moon',
    save: MOON_SAVE,
    mustBeOnScreen: ['virtual-joystick', 'moon-hop-btn', 'nova-chat-trigger'],
    mustNotOverlap: [
      ['nova-chat-trigger', 'virtual-joystick'],
      ['nova-chat-trigger', 'moon-hop-btn'],
      ['virtual-joystick', 'moon-hop-btn'],
    ],
  },
];

const failures = [];

function check(condition, message) {
  if (!condition) failures.push(message);
  return condition;
}

async function inspect(page, ids) {
  return page.evaluate((testIds) => {
    const rects = {};
    for (const id of testIds) {
      // Some HUD items exist twice (desktop + phone copy); use the one actually shown.
      for (const el of document.querySelectorAll(`[data-testid="${id}"]`)) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        rects[id] = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
        break;
      }
    }
    const root = document.getElementById('root')?.firstElementChild;
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      rootHeight: root ? root.getBoundingClientRect().height : -1,
      screenHeightElements: document.querySelectorAll('.h-screen, .min-h-screen').length,
      rects,
    };
  }, ids);
}

function overlaps(a, b) {
  // 2px tolerance for touching borders and shadows.
  return a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
}

async function run() {
  await new Promise((resolve) => server.listen(PORT, resolve));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  try {
    // Main menu: everything must be reachable by scrolling (it used to be clipped on phones).
    for (const [sizeName, width, height] of SIZES) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
      const page = await context.newPage();
      await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(2000);
      // Scroll like a user would (scrollIntoView also moves overflow:hidden boxes, so it can't catch this).
      // Passes if the button is fully on screen at any point while scrolling down.
      const measureLastButton = () =>
        page.evaluate(() => {
          const buttons = [...document.querySelectorAll('button')].filter((b) => /CREDITS & SOURCES/i.test(b.textContent || ''));
          const target = buttons[buttons.length - 1];
          if (!target) return 'missing';
          const r = target.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= window.innerHeight + 0.5
            ? 'ok'
            : `at ${Math.round(r.top)}-${Math.round(r.bottom)} of ${window.innerHeight}`;
        });
      let lastButton = await measureLastButton();
      for (let i = 0; i < 20 && lastButton !== 'ok' && lastButton !== 'missing'; i++) {
        await page.mouse.move(width / 2, height / 2);
        await page.mouse.wheel(0, 120);
        await page.waitForTimeout(150);
        lastButton = await measureLastButton();
      }
      check(lastButton === 'ok', `menu ${sizeName}: last menu button cannot be scrolled into view (${lastButton})`);
      console.log(`  checked menu ${sizeName}`);
      await context.close();
    }

    for (const scene of SCENES) {
      for (const [sizeName, width, height] of SIZES) {
        const label = `${scene.name} ${sizeName}`;
        const context = await browser.newContext({
          viewport: { width, height },
          hasTouch: true,
          isMobile: true,
          deviceScaleFactor: 2,
        });
        const page = await context.newPage();
        await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
        await page.evaluate((save) => {
          const withTime = JSON.parse(JSON.stringify(save));
          if (withTime.worldSave) withTime.worldSave.lastSavedAt = Date.now();
          localStorage.setItem('beyond_depth_save_v3', JSON.stringify(withTime));
        }, scene.save);
        await page.reload({ waitUntil: 'domcontentloaded' });

        const joystickShown = await page
          .waitForSelector('[data-testid="virtual-joystick"]', { timeout: 15000 })
          .then(() => true)
          .catch(() => false);
        if (!check(joystickShown, `${label}: joystick never appeared (touch layout not used)`)) {
          await page.screenshot({ path: path.join(OUTPUT_DIR, `${scene.name}_${sizeName}.png`) });
          await context.close();
          continue;
        }
        await page.waitForTimeout(2000);

        const ids = [...new Set([...scene.mustBeOnScreen, ...scene.mustNotOverlap.flat()])];
        const info = await inspect(page, ids);

        check(info.screenHeightElements === 0, `${label}: ${info.screenHeightElements} element(s) still use h-screen/min-h-screen (100vh)`);
        check(Math.abs(info.rootHeight - info.vh) <= 1, `${label}: app height ${info.rootHeight}px != visible height ${info.vh}px`);

        for (const id of scene.mustBeOnScreen) {
          const r = info.rects[id];
          if (!check(Boolean(r), `${label}: [${id}] is missing or hidden`)) continue;
          check(
            r.left >= 0 && r.top >= 0 && r.right <= info.vw + 0.5 && r.bottom <= info.vh + 0.5,
            `${label}: [${id}] is not fully on screen (${Math.round(r.left)},${Math.round(r.top)} → ${Math.round(r.right)},${Math.round(r.bottom)} in ${info.vw}x${info.vh})`,
          );
        }

        for (const [a, b] of scene.mustNotOverlap) {
          if (!info.rects[a] || !info.rects[b]) continue;
          check(!overlaps(info.rects[a], info.rects[b]), `${label}: [${a}] overlaps [${b}]`);
        }

        await page.screenshot({ path: path.join(OUTPUT_DIR, `${scene.name}_${sizeName}.png`) });
        console.log(`  checked ${label}`);
        await context.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failures.length > 0) {
    console.error(`\nMOBILE LAYOUT CHECK FAILED (${failures.length}):`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`\nMOBILE LAYOUT CHECK PASSED (${SCENES.length} scenes x ${SIZES.length} sizes). Screenshots: ${OUTPUT_DIR}`);
}

run().catch((err) => {
  console.error(err);
  server.close();
  process.exit(1);
});
