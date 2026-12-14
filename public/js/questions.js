// Interview question banks: read whatever shape the team's JSON files come in, fill the missing
// parameters with the same defaults, and plan which questions fit in the interview's time.
// Pure functions; the room fetches public/data/questions/<field>.json and passes the result in.

export const FIELDS = ['finance', 'startup', 'marketing'];
export const TYPES = ['fixed', 'unexpected', 'reverse'];

/** Same defaults for every question until the team sets them per question. */
export const DEFAULTS = { difficulty: 2, answerSec: 75 };
/** Seconds around each answer: the interviewer asking, a beat to think, the reaction. */
export const OVERHEAD_SEC = 15;

const TYPE_ALIASES = {
  fixed: 'fixed', common: 'fixed', standard: 'fixed', basic: 'fixed', 必考: 'fixed', 固定: 'fixed', 常見: 'fixed',
  unexpected: 'unexpected', surprise: 'unexpected', curveball: 'unexpected', 意外: 'unexpected', 意外題: 'unexpected', 突發: 'unexpected',
  reverse: 'reverse', ask: 'reverse', 'reverse-question': 'reverse', 反問: 'reverse', 反問題: 'reverse',
};

function textOf(raw) {
  const v = raw.text ?? raw.question ?? raw.q ?? raw.題目 ?? raw.title ?? raw;
  if (typeof v === 'string') return { en: v.trim(), zh: v.trim() };
  if (v && typeof v === 'object') {
    const en = String(v.en ?? v.EN ?? v.english ?? v.zh ?? '').trim();
    const zh = String(v.zh ?? v['zh-TW'] ?? v.chinese ?? v.en ?? '').trim();
    return { en: en || zh, zh: zh || en };
  }
  return { en: '', zh: '' };
}

function typeOf(raw, fallback) {
  const key = String(raw?.type ?? raw?.category ?? raw?.類型 ?? '').trim().toLowerCase();
  return TYPE_ALIASES[key] || TYPE_ALIASES[raw?.type] || fallback;
}

/**
 * Normalise one field's bank. Accepts { questions: [...] }, a bare array, or { fixed: [], unexpected: [], reverse: [] }.
 * Each question may be a plain string or an object. Unknown fields are ignored.
 */
export function normalizeBank(raw, field = 'startup') {
  let items = [];
  if (Array.isArray(raw)) items = raw.map((q) => [q, 'fixed']);
  else if (Array.isArray(raw?.questions)) items = raw.questions.map((q) => [q, 'fixed']);
  else if (raw && typeof raw === 'object') {
    for (const [k, list] of Object.entries(raw)) {
      const type = TYPE_ALIASES[k.toLowerCase?.() ?? k] || TYPE_ALIASES[k];
      if (type && Array.isArray(list)) items.push(...list.map((q) => [q, type]));
    }
  }
  return items
    .map(([q, fallbackType], i) => {
      const text = textOf(q);
      const type = typeOf(q, fallbackType);
      const open = type === 'reverse' ? true : Boolean(q?.open);
      const answerSec = open ? null : Number(q?.answerSec ?? q?.seconds) || DEFAULTS.answerSec;
      return {
        id: String(q?.id ?? `${field}-${i + 1}`),
        field,
        type,
        text,
        difficulty: Number(q?.difficulty) || DEFAULTS.difficulty,
        answerSec,
        open,
        keyPoints: Array.isArray(q?.keyPoints) ? q.keyPoints.map(String) : [],
        reference: typeof q?.reference === 'string' ? q.reference : '',
      };
    })
    .filter((q) => q.text.en || q.text.zh);
}

/** Deterministic shuffle so the same seed gives the same interview (tests, retries). */
function shuffled(list, seed) {
  const a = [...list];
  let s = (seed >>> 0) || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    const j = (s >>> 0) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const budgetOf = (q) => (q.answerSec ?? 60) + OVERHEAD_SEC;

/**
 * Which questions fit in the interview, in the order they are asked:
 * the first fixed question (the warm-up), then fixed and unexpected mixed, and the reverse question
 * last when there are at least three minutes. Always at least one question.
 */
export function planInterview(bank, { durationSec = 60, seed = 1 } = {}) {
  const fixed = bank.filter((q) => q.type === 'fixed');
  const unexpected = shuffled(bank.filter((q) => q.type === 'unexpected'), seed);
  const reverse = bank.filter((q) => q.type === 'reverse');
  const opener = fixed[0] || unexpected[0] || bank[0];
  if (!opener) return [];

  const wantsReverse = durationSec >= 180 && reverse.length > 0;
  let left = durationSec - budgetOf(opener) - (wantsReverse ? budgetOf(reverse[0]) : 0);
  const plan = [opener];
  // Alternate the rest so an unexpected question lands after every fixed one.
  const rest = [];
  const restFixed = fixed.filter((q) => q !== opener);
  const restUnexpected = unexpected.filter((q) => q !== opener);
  while (restFixed.length || restUnexpected.length) {
    if (restUnexpected.length) rest.push(restUnexpected.shift());
    if (restFixed.length) rest.push(restFixed.shift());
  }
  for (const q of rest) {
    if (budgetOf(q) > left) continue;
    plan.push(q);
    left -= budgetOf(q);
  }
  if (wantsReverse) plan.push(reverse[0]);
  return plan;
}

export function questionText(q, lang = 'en') {
  return (lang === 'zh' ? q?.text?.zh : q?.text?.en) || q?.text?.en || q?.text?.zh || '';
}
