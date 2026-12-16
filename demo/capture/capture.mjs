// Captures real product footage for the demo video from the local site (npm run dev → http://localhost:5173).
// Walks the product like a new user would and saves:
//   public/shots/<name>.jpg              stills (1440×900 CSS px at 2× → 2880×1800)
//   public/rec/<name>/<n>.jpg + rec.json screencasts (frames with timestamps, marks, and the clicks made)
// Uses the installed Chrome (playwright-core, no browser download) with a fake camera; gaze and gestures are
// forced through the tracker's test hook (window.__prep.tracker.setOverride), since a headless browser has no face.
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.PREP_URL || 'http://localhost:5173';
const SHOTS = join(ROOT, 'public', 'shots');
const RECS = join(ROOT, 'public', 'rec');
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));

const NAME = process.env.DEMO_NAME || 'Alex';
const FAR_DATE = process.env.DEMO_DATE || '2027-01-12';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);
const isoIn = (days) => {
  const d = new Date(Date.now() + days * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

for (const d of [SHOTS, RECS, join(ROOT, 'public', 'room')]) rmSync(d, { recursive: true, force: true });
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: !process.env.HEADED,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  locale: 'en-US',
  permissions: ['camera', 'microphone'],
});
// English UI, test mode off (no wipe on reload).
await context.addInitScript(() => {
  try {
    localStorage.setItem('prep:lang', 'en');
    localStorage.setItem('prep:testMode', 'off');
  } catch {}
});
const page = await context.newPage();
page.on('pageerror', (e) => log('pageerror:', e.message));
const cdp = await context.newCDPSession(page);

async function shot(name, opts = {}) {
  await sleep(opts.wait ?? 500);
  await page.screenshot({ path: join(SHOTS, `${name}.jpg`), type: 'jpeg', quality: 92, fullPage: !!opts.full });
  log('shot', name);
}
const boxes = {};
const sizes = {};
/** Page box (CSS px, document coordinates) of the bordered card that holds `text`. */
async function boxOf(name, text) {
  const b = await page.evaluate((text) => {
    const all = [...document.querySelectorAll('body *')].filter((el) => el.children.length < 40 && el.textContent.includes(text));
    let el = all[all.length - 1];
    while (el && el !== document.body && parseFloat(getComputedStyle(el).borderTopWidth) < 2) el = el.parentElement;
    if (!el || el === document.body) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x + scrollX), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  }, text);
  if (b) boxes[name] = b;
  log('box', name, JSON.stringify(b));
}
async function click(loc) {
  await loc.waitFor({ state: 'visible', timeout: 20000 });
  await loc.click();
}

/* ---------- screencast recorder ---------- */
let rec = null;
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  if (!rec) return;
  const ts = metadata.timestamp * 1000;
  const n = rec.frames.length;
  writeFileSync(join(rec.dir, `${String(n).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'));
  rec.frames.push({ n, t: Math.round(ts - rec.t0) });
});
async function startRec(name) {
  const dir = join(RECS, name);
  mkdirSync(dir, { recursive: true });
  rec = { name, dir, frames: [], marks: {}, clicks: [], t0: Date.now() };
  // Screencast timestamps are wall-clock seconds, so frames, marks and clicks share one clock.
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 1920, maxHeight: 1200, everyNthFrame: 1 });
  await sleep(300);
  log('rec start', name);
}
const now = () => Date.now() - rec.t0;
const mark = (k) => rec && (rec.marks[k] = now());
/** Click and remember where (CSS px) and when, so the video can draw a cursor doing it. */
async function recClick(loc, label) {
  await loc.waitFor({ state: 'visible', timeout: 20000 });
  const b = await loc.boundingBox();
  if (rec && b) rec.clicks.push({ t: now(), x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), label });
  await loc.click();
}
async function stopRec() {
  await cdp.send('Page.stopScreencast');
  const { name, dir, frames, marks, clicks } = rec;
  marks.end = now();
  writeFileSync(join(dir, 'rec.json'), JSON.stringify({ frames, marks, clicks }, null, 1));
  log('rec stop', name, frames.length, 'frames,', marks.end, 'ms');
  rec = null;
}

/* ---------- interview room ---------- */
const setGaze = (o) =>
  page.evaluate(
    (o) => window.__prep?.tracker?.setOverride({ face: true, simulated: false, handsVisible: true, speaking: true, gazeX: 0, headX: 0, headY: 0, ...o }),
    o,
  );
const EYES_ON = { eyeOn: true, down: false, gesture: 0.6 };
const EYES_DOWN = { eyeOn: false, down: true, gesture: 0.05 };
const step = () => page.evaluate(() => window.__prep?.state?.step);

/** Camera on (fake), calibration skipped, start card shown. */
async function enterRoom(prefix) {
  await page.waitForURL(/room/);
  const camBtn = page.locator('#btn-enable-cam');
  await page.locator('#btn-enable-cam, #btn-calib-skip, #btn-start').first().waitFor({ timeout: 30000 });
  // With permission already granted the room turns the camera on by itself; press the button only if it stays.
  await sleep(1500);
  if (await camBtn.isVisible().catch(() => false)) {
    await shot(`${prefix}-camera-card`);
    await camBtn.click({ timeout: 3000 }).catch(() => {});
  }
  await page.waitForFunction(() => window.__prep?.tracker, null, { timeout: 30000 });
  await page.locator('#btn-calib-skip, #btn-start').first().waitFor({ timeout: 30000 });
  if (await page.locator('#btn-calib-skip').isVisible().catch(() => false)) {
    await shot(`${prefix}-calibrate`);
    await page.locator('#btn-calib-skip').click();
  }
  await page.waitForFunction(() => document.querySelector('#btn-start') && !document.querySelector('#btn-start').disabled, null, { timeout: 30000 });
  await setGaze(EYES_ON);
  await shot(`${prefix}-start-card`, { wait: 600 });
}

/** Answers every turn with eye contact; in a group, hesitates on the first turn so someone cuts in. */
async function playSession({ ms, hesitateFirst = false, answerMs = 8000 }) {
  const until = Date.now() + ms;
  let turns = 0;
  while (Date.now() < until && /room/.test(page.url())) {
    const s = await step().catch(() => null);
    if (s === 'waiting') {
      if (hesitateFirst && turns === 0) {
        mark('hesitate');
        turns++;
        await setGaze({ ...EYES_ON, speaking: false });
        await sleep(8000);
        continue;
      }
      await sleep(900);
      if ((await step().catch(() => null)) !== 'waiting') continue;
      mark(`answer${turns}`);
      await recClick(page.locator('#btn-answer'), 'answer');
      await setGaze(EYES_ON);
      await sleep(answerMs);
      if ((await step().catch(() => null)) === 'answering') await recClick(page.locator('#btn-answer'), 'finish');
      turns++;
    }
    await sleep(250);
  }
}

/* ---------- 1. onboarding ---------- */
await page.goto(`${BASE}/onboarding`);
await page.evaluate(() => {
  Object.keys(localStorage)
    .filter((k) => k.startsWith('prep:') && k !== 'prep:lang' && k !== 'prep:testMode')
    .forEach((k) => localStorage.removeItem(k));
});
await page.goto(`${BASE}/onboarding`);
await shot('ob-intro-1', { wait: 900 });
for (let i = 0; i < 3; i++) {
  await click(page.locator('#btn-next'));
  await sleep(450);
}
await click(page.locator('[data-opt="job"]'));
await page.locator('#name-input').fill(NAME);
await click(page.locator('#btn-name'));
await click(page.locator('[data-opt="en"]'));
await click(page.locator('[data-opt="marketing"]'));
await page.locator('#btn-enter').waitFor();
await shot('ob-ready', { wait: 800 });
await click(page.locator('#btn-enter'));

/* ---------- 2. first interview: one-on-one ---------- */
await page.waitForURL(/room/);
await page.waitForFunction(() => document.querySelector('.spot-card'), null, { timeout: 30000 });
await click(page.getByText('Skip tour').first());
await enterRoom('room');
await startRec('oneonone');
await recClick(page.locator('#btn-start'), 'start');
await setGaze(EYES_ON);
await page.waitForFunction(() => window.__prep?.state?.step === 'waiting', null, { timeout: 30000 });
mark('waiting');
await sleep(1600);
mark('answer');
await recClick(page.locator('#btn-answer'), 'answer');
await setGaze(EYES_DOWN);
await sleep(4000);
await shot('room-eyes-down', { wait: 0 });
mark('eyesOn');
await setGaze(EYES_ON);
await sleep(7500);
await shot('room-eyes-on', { wait: 0 });
await stopRec();
if ((await step()) === 'answering') await click(page.locator('#btn-answer'));
await page.waitForURL(/review/, { timeout: 60000 });

/* ---------- 3. first result → intro tour → plan form ---------- */
await click(page.locator('[data-first="result"]'));
await shot('result-first', { wait: 2200 });
await click(page.getByRole('button', { name: /Prep It/i }).first());
await page.waitForURL(/practice/);
await page.locator('.spot-card').waitFor();
for (let i = 0; i < 3; i++) {
  await click(page.locator('[data-spot="next"]'));
  await sleep(500);
}
await click(page.locator('.spot-card .btn-primary').last());
await page.waitForURL(/plan/);
await shot('plan-form', { wait: 900 });
await startRec('planform');
await recClick(page.locator('input[type="date"]').first(), 'date');
await page.locator('input[type="date"]').first().fill(FAR_DATE);
await sleep(900);
await shot('plan-form-date', { wait: 0 });
await recClick(page.locator('form button[type="submit"]').first(), 'save');
await page.waitForURL(/practice/);
await sleep(1500);
await stopRec();

/* ---------- 4. practice home ---------- */
await page.locator('.spot-card').waitFor({ timeout: 15000 }).catch(() => {});
await shot('practice-welcome', { wait: 900 });
const skip = page.getByText('Skip tour').first();
if (await skip.isVisible().catch(() => false)) await skip.click();
await shot('practice-home', { wait: 800 });
await shot('practice-home-full', { full: true, wait: 200 });
sizes['practice-home-full'] = await page.evaluate(() => [document.documentElement.scrollWidth * 2, document.documentElement.scrollHeight * 2]);
await page.goto(`${BASE}/plan`);
await shot('plan-overview', { wait: 1200 });

/* ---------- 5. free practice: group, then panel ---------- */
async function freePractice(format) {
  await page.goto(`${BASE}/practice`);
  // The home's card row (12/16): free practice is the second card; on a wide screen its choices sit on the card.
  await page.locator('#free-inline').waitFor({ state: 'attached' });
  await page.locator('#free').scrollIntoViewIfNeeded();
  await page.locator('[data-card="free"]').click().catch(() => {});
  await sleep(600);
  await page.locator(`#free-inline label:has(input[name="format"][value="${format}"])`).click();
  await page.locator('#free-inline label:has(input[name="min"][value="1"])').click();
  await page.locator('#free [data-free="start"]').click();
  await enterRoom(format);
}

await freePractice('group');
await startRec('group');
await recClick(page.locator('#btn-start'), 'start');
await playSession({ ms: 34000, hesitateFirst: true });
await shot('group-live', { wait: 0 });
await stopRec();
await click(page.locator('#btn-leave'));
await click(page.locator('#btn-leave-go'));
await page.waitForURL(/practice|review/, { timeout: 30000 });

await freePractice('panel');
await startRec('panel');
await recClick(page.locator('#btn-start'), 'start');
await playSession({ ms: 26000 });
await shot('panel-live', { wait: 0 });
await stopRec();
await playSession({ ms: 70000 }); // let the session run out, so it is saved and scored
await page.waitForURL(/review/, { timeout: 90000 });
await shot('review-top', { wait: 2500 });
await shot('review-full', { full: true, wait: 300 });
sizes['review-full'] = await page.evaluate(() => [document.documentElement.scrollWidth * 2, document.documentElement.scrollHeight * 2]);
await boxOf('scores', 'Overall');
await boxOf('work', 'Work on');

/* ---------- 6. days before the interview: daily tasks and the prep list ---------- */
await page.goto(`${BASE}/plan?edit=1`);
await page.locator('input[type="date"]').first().waitFor();
await page.locator('input[type="date"]').first().fill(isoIn(3));
await click(page.locator('form button[type="submit"]').first());
await page.waitForURL((u) => !u.search.includes('edit'), { timeout: 15000 });
await page.waitForLoadState('load');
await sleep(800);
// Demo state: Alex has checked in on each of the last four days, but not yet today.
await page.evaluate((days) => localStorage.setItem('prep:checkins', JSON.stringify(days)), [4, 3, 2, 1].map((n) => isoIn(-n)));
await page.goto(`${BASE}/practice`);
const skipTour = page.getByText('Skip tour').first();
if (await skipTour.isVisible().catch(() => false)) await skipTour.click();
await page.locator('[data-task="checkin"]').waitFor();
await shot('daily-before', { wait: 800 });
await startRec('daily');
await sleep(700);
await recClick(page.locator('[data-task="checkin"]'), 'checkin');
await sleep(1800);
await stopRec();
await shot('daily-after', { wait: 300 });

await page.goto(`${BASE}/plan`);
await page.locator('input[name="prep"]').first().waitFor({ state: 'attached' });
await shot('plan-eve', { wait: 900 });
await startRec('prep');
await sleep(600);
const items = page.locator('label:has(input[name="prep"])');
const count = await items.count();
for (let i = 0; i < count; i++) {
  await recClick(items.nth(i), `prep${i}`);
  await sleep(750);
}
await sleep(800);
await stopRec();
await shot('plan-eve-done', { wait: 200 });

await page.goto(`${BASE}/aha`);
await shot('aha', { wait: 1500 });

writeFileSync(join(SHOTS, 'boxes.json'), JSON.stringify(boxes, null, 1));
writeFileSync(join(SHOTS, 'sizes.json'), JSON.stringify(sizes, null, 1));
await browser.close();
log('done');
