// Shared by the product pages (Today, Practice, Progress): goal labels and walking into the room.
import { t, getLang } from './i18n.js';
import { defaultConfig, CUSTOM } from './data.js';
import { saveConfig, getHistory, setReturnStep } from './store.js';
import { situationById, configForSituation, promptFor } from './presets.js';
import { daysUntil } from './goals.js';
import { log } from './study.js';

export const L = (pair) => (pair ? (getLang() === 'en' ? pair.en : pair.zh) : '');

/** The practice situation a goal maps to (custom moments use the meeting room). */
export const goalSituation = (goal) => situationById(goal?.situation) || situationById(goal?.customLabel ? 'meeting' : 'classroom');

export function goalTitle(goal) {
  if (!goal) return '';
  if (goal.customLabel) return goal.customLabel;
  return L(goalSituation(goal).label);
}

/** "In 5 days", "Today", "No date yet", "Done" for a goal date. */
export function countdownText(goal) {
  const d = daysUntil(goal?.date);
  if (d == null) return t('goal_noDate');
  if (d < 0) return t('goal_past');
  if (d === 0) return t('goal_today');
  return (d === 1 ? t('goal_inDay') : t('goal_inDays')).replace('{n}', d);
}

export function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(getLang() === 'en' ? 'en-US' : 'zh-TW', { month: 'short', day: 'numeric', weekday: 'short' });
}

export function practiceLanguage(goal) {
  return goal?.language || (getLang() === 'zh' ? 'zh' : 'en');
}

/** The question shown on the room's screen, in the language the user will speak. */
export function promptText(situation, goal, index = getHistory().length) {
  const p = promptFor(situation, index);
  const lang = practiceLanguage(goal);
  return lang === 'zh' ? p.zh : lang === 'en' ? p.en : L(p);
}

/** Save the room config for a situation and walk in (or go to setup to add slides first). */
export function startRep({ situation, seconds, goal = null, origin, planned = false, toSetup = false }) {
  log('hub_start', { planned, situation: situation.id, seconds, origin });
  const lang = practiceLanguage(goal);
  saveConfig({
    ...defaultConfig,
    ...configForSituation(situation, getLang()),
    origin,
    situation: situation.id,
    goalId: goal?.id || null,
    practiceLanguage: lang,
    customLanguage: lang === CUSTOM ? goal?.customLanguage || '' : '',
    mode: toSetup ? 'full' : 'skill',
    challengeId: null,
    timeLimit: seconds,
    timeCustom: false,
    keyMessages: promptText(situation, goal),
  });
  // "Add slides first": the room is already chosen, so setup opens on the materials step.
  if (toSetup) setReturnStep(2);
  location.href = toSetup ? 'setup.html' : 'room.html';
}
