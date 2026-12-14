// Interview question banks: read whatever shape the team's JSON files come in, fill the missing
// parameters with the same defaults, and plan which questions fit in the interview's time.
// Pure functions; the room fetches public/data/questions/<field>.json and passes the result in.

export const FIELDS = ['finance', 'startup', 'marketing'];
/** fixed: asked every round · field: drawn from a topic pool · unexpected: off-topic curveball · reverse: the candidate asks */
export const TYPES = ['fixed', 'field', 'unexpected', 'reverse'];

/** Same defaults for every question until the team sets them per question. */
export const DEFAULTS = { difficulty: 2, answerSec: 60 };
/** Seconds around each answer: the interviewer asking, a beat to think, the reaction. */
export const OVERHEAD_SEC = 15;

const TYPE_ALIASES = {
  fixed: 'fixed', common: 'fixed', standard: 'fixed', basic: 'fixed', 必考: 'fixed', 固定: 'fixed', 常見: 'fixed',
  unexpected: 'unexpected', surprise: 'unexpected', curveball: 'unexpected', 意外: 'unexpected', 意外題: 'unexpected', 突發: 'unexpected',
  field: 'field', 專業: 'field', 行銷隨機: 'field',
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
        pool: q?.pool ?? null,
        category: q?.category && typeof q.category === 'object' ? q.category : null,
        followUp: q?.followUp && typeof q.followUp === 'object' ? q.followUp : null,
        case: q?.case && typeof q.case === 'object' ? q.case : null,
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

/* ---------- Rounds: the team's PREP_rounds format ---------- */

const ROUND_TYPE = { 固定: 'fixed', core: 'fixed', 臨場隨機: 'unexpected', unexpected: 'unexpected' };
const slug = (s) => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Merge the Chinese and English PREP_rounds files (same ids, same order rules) into one bilingual bank.
 * Pools are matched by their place in base_order, so the two files may name them differently.
 * Throws when the two files disagree, so a broken export never reaches the app.
 */
export function mergeRounds(zh, en, field = 'marketing') {
  const zr = zh?.rules;
  const er = en?.rules;
  if (!zr || !er || !Array.isArray(zh.items) || !Array.isArray(en.items)) throw new Error('rounds: missing rules or items');
  if (zr.base_order.length !== er.base_order.length) throw new Error('rounds: base_order lengths differ');
  const zhIds = new Set(zh.items.map((q) => q.id));
  const pools = {};
  const poolKey = {}; // name in either language → key
  const addPool = (zhName, enName) => {
    const key = slug(enName);
    pools[key] = { en: enName, zh: zhName };
    poolKey[zhName] = key;
    poolKey[enName] = key;
    return key;
  };
  const baseOrder = zr.base_order.map((entry, i) => {
    if (zhIds.has(entry)) {
      if (er.base_order[i] !== entry) throw new Error(`rounds: base_order differs at ${i + 1}`);
      return entry;
    }
    return { pool: addPool(entry, er.base_order[i]) };
  });
  const insertPool = addPool(zr.insert_pool, er.insert_pool);
  const enById = new Map(en.items.map((q) => [q.id, q]));
  const questions = zh.items.map((z) => {
    const e = enById.get(z.id);
    if (!e) throw new Error(`rounds: ${z.id} missing in English`);
    const type = ROUND_TYPE[z.type] || ROUND_TYPE[String(e.type).toLowerCase()] || 'field';
    const pool = type === 'fixed' ? null : poolKey[z.pool] || poolKey[e.pool];
    if (type !== 'fixed' && !pool) throw new Error(`rounds: ${z.id} has an unknown pool ${z.pool}`);
    return {
      id: z.id,
      type,
      pool,
      category: { en: e.category, zh: z.category },
      text: { en: e.question, zh: z.question },
      followUp: { en: e.follow_up || '', zh: z.follow_up || '' },
      sourceIds: z.source_ids || [],
      origin: { en: e.origin || '', zh: z.origin || '' },
      ...(z.case_prompt || e.case_prompt ? { case: { en: e.case_prompt || '', zh: z.case_prompt || '' } } : {}),
    };
  });
  if (questions.length !== en.items.length) throw new Error('rounds: item counts differ');
  const pos = zr.position_base === 0 ? zr.insert_positions.map((p) => p + 1) : zr.insert_positions;
  return {
    field,
    domain: { en: er.domain, zh: zr.domain },
    rules: {
      total: zr.total,
      baseOrder,
      insertPool,
      insertPositions: pos,
      avoidPreviousRandom: Boolean(zr.avoid_previous_round_random_ids),
      followUps: Boolean(zr.follow_up_counts),
    },
    pools,
    questions,
  };
}

/** The ordering rules of a bank file, or null for a plain list of questions. */
export function bankRules(raw) {
  return raw && raw.rules && Array.isArray(raw.rules.baseOrder) ? raw.rules : null;
}

/**
 * One round as the rules describe it: base_order in order (ids are fixed questions, pool names draw
 * one question each), then one question from the insert pool at a random position. Random questions
 * from the previous round are avoided when the pool still has others. When durationSec is given,
 * the round is cut to the questions that fit, in order (always at least one).
 */
export function planRound(bank, rules, { seed = 1, previous = [], durationSec = null } = {}) {
  const byId = new Map(bank.map((q) => [q.id, q]));
  const avoid = new Set(rules.avoidPreviousRandom ? previous : []);
  let s = (seed >>> 0) || 1;
  const rand = (n) => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) % n;
  };
  const used = new Set();
  const draw = (pool) => {
    const all = bank.filter((q) => q.pool === pool && !used.has(q.id));
    const fresh = all.filter((q) => !avoid.has(q.id));
    const from = fresh.length ? fresh : all;
    if (!from.length) return null;
    const q = from[rand(from.length)];
    used.add(q.id);
    return q;
  };
  const plan = [];
  for (const entry of rules.baseOrder) {
    const q = typeof entry === 'string' ? byId.get(entry) : draw(entry.pool);
    if (q) {
      used.add(q.id);
      plan.push(q);
    }
  }
  const extra = rules.insertPool ? draw(rules.insertPool) : null;
  if (extra) {
    const positions = (rules.insertPositions || []).filter((p) => p >= 1 && p <= plan.length + 1);
    const at = positions.length ? positions[rand(positions.length)] : plan.length + 1;
    plan.splice(at - 1, 0, extra);
  }
  const round = rules.total ? plan.slice(0, rules.total) : plan;
  if (durationSec == null) return round;
  const fit = [];
  let left = durationSec;
  for (const q of round) {
    if (fit.length && budgetOf(q) > left) break;
    fit.push(q);
    left -= budgetOf(q);
  }
  return fit;
}

/** Ids of the randomly drawn questions in a round, to avoid next time. */
export const randomIdsOf = (plan) => plan.filter((q) => q.type !== 'fixed').map((q) => q.id);

export function questionText(q, lang = 'en') {
  return (lang === 'zh' ? q?.text?.zh : q?.text?.en) || q?.text?.en || q?.text?.zh || '';
}
