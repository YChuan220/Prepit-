// Pure helpers for the restart code (typed anywhere to go back to the first onboarding screen).
// No DOM or storage here, so the tests can run in Node.

/** Typing any of these on any page restarts from onboarding. The second is the common slip. */
export const RESET_CODES = ['prepreset', 'prepreeset'];

/**
 * The letter a keydown stands for, or '' if it is not one.
 * With a Chinese input method on (e.g. Microsoft Bopomofo), `key` is 'Process' while composing,
 * so fall back to the physical key (`code` like 'KeyP'). Shortcuts (Ctrl / Cmd / Alt) never count.
 */
export function keyChar(e) {
  if (!e || e.ctrlKey || e.metaKey || e.altKey) return '';
  if (typeof e.key === 'string' && e.key.length === 1) return e.key.toLowerCase();
  const m = /^Key([A-Z])$/.exec(e.code || '');
  return m ? m[1].toLowerCase() : '';
}

/** Add one keypress to what has been typed so far (only the last 32 characters are kept). */
export function pushTyped(typed, ch) {
  return ch ? (typed + ch).slice(-32) : typed;
}

/** True when the last characters typed spell one of the codes (case-insensitive). */
export function endsWithCode(typed, codes = RESET_CODES) {
  const s = String(typed || '').toLowerCase();
  return (Array.isArray(codes) ? codes : [codes]).some((c) => s.endsWith(String(c).toLowerCase()));
}
