import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RESET_CODES, keyChar, pushTyped, endsWithCode } from '../public/js/reset-core.js';

const typeAll = (keys) => keys.reduce((t, e) => pushTyped(t, keyChar(e)), '');

test('typing the code spells it, in either case and either spelling', () => {
  const plain = [...'xxPrepReset'].map((key) => ({ key }));
  assert.equal(endsWithCode(typeAll(plain)), true);
  assert.equal(endsWithCode(typeAll([...'prepreeset'].map((key) => ({ key })))), true);
  assert.equal(endsWithCode('prepres'), false);
  assert.equal(endsWithCode('prepresetx'), false);
  assert.deepEqual(RESET_CODES, ['prepreset', 'prepreeset']);
});

test('a Chinese input method still counts, through the physical key', () => {
  // Microsoft Bopomofo while composing: key is "Process", code is the physical key.
  const ime = [...'PREPRESET'].map((c) => ({ key: 'Process', code: `Key${c}`, isComposing: true }));
  assert.equal(endsWithCode(typeAll(ime)), true);
});

test('shortcuts and non-letter keys never count', () => {
  assert.equal(keyChar({ key: 'p', ctrlKey: true }), '');
  assert.equal(keyChar({ key: 'Shift', code: 'ShiftLeft' }), '');
  assert.equal(keyChar({ key: 'Enter', code: 'Enter' }), '');
  assert.equal(keyChar({ key: 'Process', code: 'Digit1' }), '');
  assert.equal(pushTyped('abc', ''), 'abc');
  assert.equal(pushTyped('a'.repeat(40), 'b').length, 32);
});
