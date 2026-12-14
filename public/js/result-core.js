// Results: scores for one interview, the content key points (illustrative until there is speech-to-text),
// stage goals, which recordings to keep, and the first-versus-latest comparison for the aha report.
// Pure functions (no DOM, no storage) so they run under `node --test`.

/** Weights, in the order the result page lists them (content first). */
export const WEIGHTS = { content: 0.4, gesture: 0.3, eye: 0.3 };

const P = (en, zh) => ({ en, zh });

/* Key points an answer should cover, by kind of question (3–5 each). Coverage is what will be
   scored once speech-to-text exists; until then the page shows them as an illustration. */
const POINTS = {
  intro: [P('Who you are, in one line', '一句話說你是誰'), P('One relevant experience', '一段相關經歷'), P('What you did in it', '你在其中做了什麼'), P('Why this role', '為什麼想做這個職位')],
  story: [P('The situation', '當時的情境'), P('Your task', '你負責的事'), P('What you did', '你採取的行動'), P('The result, with a number', '結果（最好有數字）'), P('What you learned', '學到什麼')],
  strategy: [P('The goal or audience', '目標或受眾'), P('Your approach', '你的做法'), P('Why that approach', '為什麼這樣做'), P('How you would measure it', '怎麼衡量成效')],
  unexpected: [P('A clear answer first', '先給明確的答案'), P('One reason', '一個理由'), P('A link back to the job', '連回工作或自己')],
  reverse: [P('A specific question', '具體的問題'), P('Shows you did research', '看得出你做過功課'), P('About the team or the work', '關於團隊或工作內容')],
  // Startup pitch Q&A
  pitch: [P('What you are building', '你們在做什麼'), P('Who it is for', '服務誰'), P('What changes for them', '用了之後有什麼改變'), P('One proof point', '一個佐證')],
  evidence: [P('A direct answer first', '先直接回答'), P('Evidence you observed', '已觀察到的證據'), P('A concrete number or example', '具體的數字或例子'), P('What you will test next', '下一步要驗證什麼')],
  numbers: [P('The number or model', '數字或模式'), P('The assumption behind it', '背後的假設'), P('How you calculated it', '怎麼算出來的'), P('What would change it', '什麼情況會改變它')],
};

const STORY = /habit|growth|project|portfolio|team|client|relation|partner/i;
const STRATEGY = /brand|market|campaign|channel|social|creative|paid|advert|perform|data|tool/i;

/** The kind of answer a question expects, from its type and category. */
export function answerKind(q) {
  if (!q) return 'story';
  if (q.type === 'unexpected') return 'unexpected';
  if (q.type === 'reverse') return 'reverse';
  if (/^S\d/.test(q.id || '')) {
    if (q.id === 'S01') return 'pitch';
    return /revenue|business model|finance|funding/i.test(q.category?.en || '') ? 'numbers' : 'evidence';
  }
  const cat = q.category?.en || '';
  if (/intro|motivation/i.test(cat) || q.id === 'M01') return 'intro';
  if (STRATEGY.test(cat)) return 'strategy';
  if (STORY.test(cat)) return 'story';
  return q.type === 'fixed' ? 'intro' : 'story';
}

export function keyPointsFor(q) {
  return POINTS[answerKind(q)];
}

const clamp = (x, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));

/**
 * Illustrative coverage for one answer: without a transcript, assume a fuller answer (closer to
 * the time limit, more of it spoken) covers more points. Points are ticked in order.
 */
export function illustrateCoverage(q, answer) {
  const points = keyPointsFor(q);
  if (!answer || !answer.seconds) return { points, covered: 0 };
  const limit = answer.limit || 60;
  const used = Math.min(1, answer.seconds / (limit * 0.7));
  const spoke = answer.speakingPct == null ? 1 : 0.5 + Math.min(1, answer.speakingPct / 60) * 0.5;
  const covered = Math.min(points.length, Math.round(points.length * used * spoke));
  return { points, covered };
}

/**
 * Scores for one interview. Eye contact and gestures are measured (share of answer time);
 * content is illustrative. Total uses WEIGHTS.
 */
export function scoreSession(metrics) {
  const answers = metrics?.questions || [];
  const asked = metrics?.asked || [];
  const byId = new Map(asked.map((q) => [q.id, q]));
  const per = answers.map((a) => {
    const q = byId.get(a.id) || { id: a.id, type: a.type };
    const c = illustrateCoverage(q, a);
    return { id: a.id, q, answer: a, ...c, content: Math.round((c.covered / c.points.length) * 100) };
  });
  const content = per.length ? Math.round(per.reduce((s, x) => s + x.content, 0) / per.length) : 0;
  const eye = clamp(Math.round(metrics?.eyePct ?? 0));
  const gesture = clamp(Math.round(metrics?.gesturePct ?? 0));
  const total = Math.round(content * WEIGHTS.content + gesture * WEIGHTS.gesture + eye * WEIGHTS.eye);
  return { total, content, gesture, eye, answers: per };
}

/** The first practice (right after onboarding) is too short for the illustrative content score:
 *  it shows only the two measured skills, weighted equally. */
export const FIRST_RUN_WEIGHTS = { gesture: 0.5, eye: 0.5 };
export function firstRunScores(scores) {
  const gesture = clamp(Math.round(scores?.gesture ?? 0));
  const eye = clamp(Math.round(scores?.eye ?? 0));
  return { total: Math.round(gesture * FIRST_RUN_WEIGHTS.gesture + eye * FIRST_RUN_WEIGHTS.eye), gesture, eye };
}

/** The measured skill to work on next (content is illustrative, so it is never picked). */
export function weakest(scores) {
  return scores.gesture < scores.eye ? 'gesture' : 'eye';
}

/* Goal stages: each stage of the plan has a target. */
export const STAGE_GOALS = {
  1: { eye: 50 },
  2: { eye: 60, gesture: 30 },
  3: { total: 70 },
};

/** Each target with what was reached and whether it is met; met overall when every target is. */
export function goalStatus(stage, scores) {
  const goal = STAGE_GOALS[stage] || STAGE_GOALS[1];
  const items = Object.entries(goal).map(([key, target]) => ({ key, target, value: scores?.[key] ?? 0, met: (scores?.[key] ?? 0) >= target }));
  return { stage: STAGE_GOALS[stage] ? stage : 1, items, met: items.every((i) => i.met) };
}

/**
 * Recordings to keep: the first one and the latest `latest` ones. Ids are timestamps.
 * Returns { keep, drop }.
 */
export function keepRecordings(ids, latest = 3) {
  const sorted = [...new Set(ids.map(Number))].sort((a, b) => a - b);
  if (sorted.length <= latest + 1) return { keep: sorted, drop: [] };
  const keep = [sorted[0], ...sorted.slice(-latest)];
  return { keep, drop: sorted.filter((id) => !keep.includes(id)) };
}

/** History, newest first, trimmed to `max` but never losing the first session (the aha baseline). */
export function trimHistory(list, max = 30) {
  if (list.length <= max) return list;
  return [...list.slice(0, max - 1), list[list.length - 1]];
}

/**
 * The aha comparison: the first measured interview against the latest one.
 * history is newest first. Returns null until there are two measured interviews.
 */
export function compareFirstLatest(history) {
  const measured = history.filter((h) => h.metrics && (h.metrics.questions || []).length);
  if (measured.length < 2) return null;
  const latest = measured[0];
  const first = measured[measured.length - 1];
  const a = scoreSession(first.metrics);
  const b = scoreSession(latest.metrics);
  const delta = {};
  for (const k of ['total', 'content', 'gesture', 'eye']) delta[k] = b[k] - a[k];
  // The headline: the measured skill that improved most (or changed least badly).
  const best = delta.gesture > delta.eye ? 'gesture' : 'eye';
  return { first, latest, before: a, after: b, delta, best, sessions: measured.length };
}

/** Total scores over time, oldest first, for the plan's score chart. */
export function scoreTrend(history) {
  return history
    .filter((h) => h.metrics && (h.metrics.questions || []).length)
    .map((h) => ({ at: h.at, ...scoreSession(h.metrics) }))
    .reverse()
    .map(({ at, total, content, gesture, eye }) => ({ at, total, content, gesture, eye }));
}
