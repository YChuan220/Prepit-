import test from 'node:test';
import assert from 'node:assert/strict';
import { fitFov, sheetDock, sheetClearance } from '../public/js/view-core.js';

test('landscape keeps the base field of view', () => {
  assert.equal(fitFov({ fov: 40, aspect: 16 / 9 }), 40);
  assert.equal(fitFov({ fov: 52, hfov: 62, aspect: 16 / 9 }), 52);
});

test('an upright phone widens one-on-one by 35% and fits a whole panel across', () => {
  const aspect = 390 / 664;
  assert.equal(fitFov({ fov: 40, aspect }), 54);
  const v = fitFov({ fov: 52, hfov: 62, aspect });
  // The horizontal view it gives back is the 62 degrees asked for.
  const across = (2 * Math.atan(Math.tan((v * Math.PI) / 360) * aspect) * 180) / Math.PI;
  assert.ok(Math.abs(across - 62) < 0.01, `across ${across}`);
  assert.ok(v > 70 && v <= 100);
});

test('a very tall screen is capped at 100 degrees', () => {
  assert.equal(fitFov({ fov: 56, hfov: 64, aspect: 0.3 }), 100);
});

test('the phone tour sheet docks away from its target', () => {
  assert.equal(sheetDock(null, 664), 'bottom');
  assert.equal(sheetDock({ top: 10, height: 80 }, 664), 'bottom'); // the status row at the top
  assert.equal(sheetDock({ top: 540, height: 84 }, 664), 'top'); // the answer button
  assert.equal(sheetDock({ top: 390, height: 140 }, 664), 'top'); // the question caption
});

test('sheetClearance moves the page so a docked sheet clears a tall target', () => {
  const vh = 664;
  // Already clear: no scroll.
  assert.equal(sheetClearance({ top: 100, bottom: 300 }, { viewportHeight: vh, sheetHeight: 200, dock: 'bottom' }), 0);
  // The free-practice card (330px tall) reaches 40px under a bottom sheet: scroll down 40 + gap.
  assert.equal(sheetClearance({ top: 167, bottom: 497 }, { viewportHeight: vh, sheetHeight: 180, dock: 'bottom' }), 41);
  // Never scrolls the target's top under the sticky top bar: capped.
  assert.equal(sheetClearance({ top: 90, bottom: 600 }, { viewportHeight: vh, sheetHeight: 200, dock: 'bottom', topInset: 64 }), 10);
  // Top sheet over a target: scroll up (negative), capped so the target's bottom stays on screen.
  assert.equal(sheetClearance({ top: 150, bottom: 400 }, { viewportHeight: vh, sheetHeight: 180, dock: 'top' }), -58);
  assert.equal(sheetClearance(null, { viewportHeight: vh, sheetHeight: 180, dock: 'top' }), 0);
});
