// Captures real product footage for the demo video from the local site (npm run dev → http://localhost:5173).
// Walks the first-run flow like a new user would and saves:
//   public/shots/<name>.jpg      stills (1440×900 CSS px at 2× → 2880×1800)
//   public/room/<n>.jpg + room.json  a screencast of the interview room (frames with timestamps)
// Uses the installed Chrome (playwright-core, no browser download) with a fake camera; the gaze signals are
// forced through the tracker's test hook (window.__prep.tracker.setOverride), since a headless browser has no face.
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.PREP_URL || 'http://localhost:5173';
const SHOTS = join(ROOT, 'public', 'shots');
const ROOM = join(ROOT, 'public', 'room');
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));

const NAME = process.env.DEMO_NAME || 'Alex';
const INTERVIEW_DATE = process.env.DEMO_DATE || '2027-01-12';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[capture]', ...a);

for (const d of [SHOTS, ROOM]) {
  rmSync(d, { recursive: true, force: true });
  mkdirSync(d, { recursive: true });
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: process.env.HEADED ? false : true,
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--ignore-gpu-blocklist',
    '--enable-gpu-rasterization',
    '--use-angle=default',
  ],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  locale: 'en-US',
  permissions: ['camera', 'microphone'],
});
// English UI, test mode off (no wipe on reload), from a clean slate.
await context.addInitScript(() => {
  if (!sessionStorage.getItem('demo:init')) {
    sessionStorage.setItem('demo:init', '1');
  }
  try {
    localStorage.setItem('prep:lang', 'en');
    localStorage.setItem('prep:testMode', 'off');
  } catch {}
});
const page = await context.newPage();
page.on('pageerror', (e) => log('pageerror:', e.message));

async function shot(name, opts = {}) {
  await sleep(opts.wait ?? 500);
  await page.screenshot({ path: join(SHOTS, `${name}.jpg`), type: 'jpeg', quality: 92, fullPage: !!opts.full });
  log('shot', name);
}
const click = async (loc) => {
  await loc.waitFor({ state: 'visible', timeout: 15000 });
  await loc.click();
};
const byText = (re) => page.getByRole('button', { name: re }).first();
// Document-space boxes (CSS px) of elements, keyed by name, for highlights in the video.
const boxes = {};
async function boxOf(name, text, levels = 2) {
  boxes[name] = await page.evaluate(
    ({ text, levels }) => {
      const all = [...document.querySelectorAll('h1,h2,h3,h4,p,span,div,button,a')];
      let el = all.find((e) => e.childElementCount === 0 && e.textContent.trim().startsWith(text));
      if (!el) return null;
      for (let i = 0; i < levels && el.parentElement; i++) el = el.parentElement;
      const r = el.getBoundingClientRect();
      return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height };
    },
    { text, levels },
  );
  log('box', name, JSON.stringify(boxes[name]));
}

/* ---------- onboarding ---------- */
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
  if (i < 2) await shot(`ob-intro-${i + 2}`);
}
await shot('ob-q-purpose');
await click(page.locator('[data-opt="job"]'));
await page.locator('#name-input').waitFor();
await page.locator('#name-input').fill(NAME);
await shot('ob-q-name');
await click(page.locator('#btn-name'));
await click(page.locator('[data-opt="en"]'));
await page.locator('[data-opt="marketing"]').waitFor();
await shot('ob-q-field');
await click(page.locator('[data-opt="marketing"]'));
await page.locator('#btn-enter').waitFor();
await shot('ob-ready', { wait: 800 });
await click(page.locator('#btn-enter'));

/* ---------- interview room ---------- */
await page.waitForURL(/room/);
await page.waitForFunction(() => document.querySelector('.spot-card'), null, { timeout: 30000 });
await shot('room-tour-1', { wait: 1500 });
await click(page.locator('[data-spot="next"]'));
await shot('room-tour-question', { wait: 700 });
await click(page.getByText('Skip tour').first());

// Camera: permission is granted up front, so the room may turn the camera on by itself; otherwise press the button.
const camBtn = page.locator('#btn-enable-cam');
if (await camBtn.isVisible().catch(() => false)) {
  await shot('room-camera-card');
  await camBtn.click();
}
await page.waitForFunction(() => window.__prep?.tracker, null, { timeout: 30000 });
const setGaze = (o) =>
  page.evaluate((o) => window.__prep.tracker.setOverride({ face: true, simulated: false, handsVisible: true, speaking: true, ...o }), o);
await setGaze({ eyeOn: true, down: false, gesture: 0.55, gazeX: 0, headX: 0, headY: 0 });
// With a real camera the room asks for a 4-point calibration first; skip it (the fake camera has no face).
await page.locator('#btn-calib-skip, #btn-start').first().waitFor({ timeout: 30000 });
if (await page.locator('#btn-calib-skip').isVisible().catch(() => false)) {
  await shot('room-calibrate');
  await page.locator('#btn-calib-skip').click();
}
await page.locator('#btn-start').waitFor({ timeout: 30000 });
await page.waitForFunction(() => !document.querySelector('#btn-start')?.disabled, null, { timeout: 30000 });
await shot('room-start-card', { wait: 600 });

// Screencast the live interview.
const cdp = await context.newCDPSession(page);
const frames = [];
let t0 = 0;
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const ts = metadata.timestamp * 1000;
  if (!t0) t0 = ts;
  const n = frames.length;
  writeFileSync(join(ROOM, `${String(n).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'));
  frames.push({ n, t: Math.round(ts - t0) });
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
const marks = {};
const mark = (k) => (marks[k] = frames.length ? frames[frames.length - 1].t : 0);
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1200, everyNthFrame: 1 });
await sleep(400);
mark('start');
await click(page.locator('#btn-start'));
await setGaze({ eyeOn: true, down: false, gesture: 0.55, gazeX: 0, headX: 0, headY: 0 });
// Question is shown as text; wait until the answer button is live.
await page.waitForFunction(() => window.__prep?.state?.step === 'waiting', null, { timeout: 30000 });
mark('waiting');
await sleep(1600);
await shot('room-question', { wait: 0 });
mark('answer');
await click(page.locator('#btn-answer'));
// First seconds: eyes on the notes (the interviewer cools), then eye contact and gestures (warms up, nods).
await setGaze({ eyeOn: false, down: true, gesture: 0.05 });
await sleep(3500);
await shot('room-eyes-down', { wait: 0 });
mark('eyesOn');
await setGaze({ eyeOn: true, down: false, gesture: 0.6 });
await sleep(7000);
await shot('room-eyes-on', { wait: 0 });
mark('end');
await cdp.send('Page.stopScreencast');
log('room frames:', frames.length, 'over', frames.at(-1)?.t, 'ms');
writeFileSync(join(ROOM, 'room.json'), JSON.stringify({ frames, marks }, null, 1));

// Finish the answer; a one-question interview then ends on its own.
if (await page.evaluate(() => window.__prep.state.step === 'answering')) await click(page.locator('#btn-answer'));
await page.waitForURL(/review/, { timeout: 60000 });

/* ---------- first result ---------- */
await page.locator('[data-first="result"]').waitFor({ timeout: 30000 });
await shot('result-congrats', { wait: 1200 });
await click(page.locator('[data-first="result"]'));
await shot('result-first', { wait: 2200 });
await shot('result-first-full', { full: true, wait: 200 });
await boxOf('result.fix', 'Fix this one first', 3);
await boxOf('result.score', 'Overall', 3);
await click(byText(/Prep It/i));

/* ---------- practice intro tour → plan ---------- */
await page.waitForURL(/practice/);
await page.locator('.spot-card').waitFor();
await shot('intro-practice', { wait: 900 });
for (const n of ['plan', 'profile', 'make-plan']) {
  await click(page.locator('[data-spot="next"]'));
  await shot(`intro-${n}`, { wait: 700 });
}
await click(page.locator('.spot-card .btn-primary').last());
await page.waitForURL(/plan/);
await shot('plan-form', { wait: 900 });
await page.locator('input[type="date"]').first().fill(INTERVIEW_DATE);
await shot('plan-form-date');
await click(page.locator('form button[type="submit"]').first());

/* ---------- practice home ---------- */
await page.waitForURL(/practice/);
await page.locator('.spot-card').waitFor({ timeout: 15000 }).catch(() => {});
await shot('practice-welcome', { wait: 900 });
const skip = page.getByText('Skip tour').first();
if (await skip.isVisible().catch(() => false)) await skip.click();
await shot('practice-home', { wait: 800 });
await shot('practice-home-full', { full: true, wait: 200 });

await page.goto(`${BASE}/plan`);
await shot('plan-overview', { wait: 1200 });
await shot('plan-overview-full', { full: true, wait: 200 });
await page.goto(`${BASE}/profile`);
await shot('profile', { wait: 1000 });

writeFileSync(join(SHOTS, 'boxes.json'), JSON.stringify(boxes, null, 1));
await browser.close();
log('done →', SHOTS);
