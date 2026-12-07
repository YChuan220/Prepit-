import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLlmInput, fixCandidates, keyPointsFrom, mmss, promptBlocks, LIMITS } from '../public/js/llm-input.js';
import { firstFixFrom, markersFrom } from '../public/js/insights.js';

const metrics = (over = {}) => ({
  venue: 'meeting',
  simulated: false,
  hasPose: true,
  seconds: 62,
  eyePct: 48,
  notesPct: 31,
  facePct: 97,
  gesturePct: 22,
  speakingPct: 80,
  coverage: [20, 70, 10],
  attentionEnd: 41,
  attention: [60, 55, 40, 38, 41],
  left: 0,
  total: 6,
  endedByRoom: false,
  events: [
    { type: 'silence', t: 40 },
    { type: 'reading', t: 14 },
    { type: 'phone', t: 20 },
  ],
  ...over,
});
const session = (over = {}) => ({ id: 111, situation: 'meeting', metrics: metrics(over) });

test('mmss formats seconds and survives junk', () => {
  assert.equal(mmss(75), '01:15');
  assert.equal(mmss(0), '00:00');
  assert.equal(mmss(undefined), '00:00');
  assert.equal(mmss(-3), '00:00');
});

test('no measurements means nothing for the model', () => {
  assert.equal(buildLlmInput({ session: { id: 1 } }), null);
  assert.equal(buildLlmInput({ session: { id: 1, metrics: { seconds: 0 } } }), null);
  assert.equal(buildLlmInput(), null);
});

test('only whitelisted fields reach the model: no recording, no raw signals', () => {
  const s = session({ raw: { gx: 0.123456 }, blob: 'SECRET_BLOB', frames: ['SECRET_FRAME'] });
  s.recording = 'SECRET_RECORDING';
  s.hasRecording = true;
  const out = JSON.stringify(
    buildLlmInput({ session: s, config: { speakerNotes: 'SECRET_NOTES', deck: { name: 'SECRET_DECK.pdf' } } })
  );
  for (const secret of ['SECRET_BLOB', 'SECRET_FRAME', 'SECRET_RECORDING', 'SECRET_NOTES', 'SECRET_DECK', '0.123456', 'hasRecording']) {
    assert.ok(!out.includes(secret), `leaked ${secret}`);
  }
});

test('metrics are copied by name and attention is summarised, not sent per second', () => {
  const { metrics: m } = buildLlmInput({ session: session() });
  assert.deepEqual(Object.keys(m).sort(), [
    'attention', 'audienceLeft', 'audienceTotal', 'coverageLeftMiddleRight', 'endedByRoom',
    'eyePct', 'facePct', 'gesturePct', 'notesPct', 'seconds', 'simulated', 'speakingPct',
  ]);
  assert.deepEqual(m.attention, { start: 60, min: 38, minAt: '00:03', end: 41 });
});

test('gesture is null when body tracking was off', () => {
  const input = buildLlmInput({ session: session({ hasPose: false }) });
  assert.equal(input.metrics.gesturePct, null);
});

test('moments: known types only, in time order, capped', () => {
  const input = buildLlmInput({ session: session() });
  assert.deepEqual(input.moments, [
    { type: 'reading', at: '00:14' },
    { type: 'silence', at: '00:40' },
  ]);
  const many = Array.from({ length: 20 }, (_, i) => ({ type: 'reading', t: i }));
  assert.equal(buildLlmInput({ session: session({ events: many }) }).moments.length, LIMITS.moments);
});

test('transcript lines carry timestamps, are capped, and can be turned off', () => {
  const transcript = Array.from({ length: 70 }, (_, i) => ({ t: i * 3, text: `line ${i}` }));
  const on = buildLlmInput({ session: session(), transcript });
  assert.equal(on.transcript[1], '[00:03] line 1');
  assert.equal(on.transcript.length, LIMITS.transcriptLines);
  assert.equal(on.transcriptTruncated, true);

  const off = buildLlmInput({ session: session(), transcript, hints: [{ point: 0, t: 3, score: 0.9 }], options: { allowTranscript: false } });
  assert.equal(off.transcript, null);
  assert.deepEqual(off.similarityHints, []);
  assert.ok(!JSON.stringify(off).includes('line 1'));
});

test('key points come from keyMessages, then the script; a warm-up has a prompt instead', () => {
  assert.deepEqual(keyPointsFrom({ keyMessages: '- Led a cross-team project\n2. Conversion +18%\n\n• Why this company' }), [
    'Led a cross-team project',
    'Conversion +18%',
    'Why this company',
  ]);
  assert.deepEqual(keyPointsFrom({ script: '我帶過跨部門專案。轉換率提升 18%。我想來這裡的原因是產品。' }), [
    '我帶過跨部門專案。',
    '轉換率提升 18%。',
    '我想來這裡的原因是產品。',
  ]);
  assert.equal(keyPointsFrom({ keyMessages: Array.from({ length: 12 }, (_, i) => `p${i}`).join('\n') }).length, LIMITS.keyPoints);

  const warm = buildLlmInput({ session: session(), config: { challengeId: 'warmup', keyMessages: 'Tell me about yourself.' } });
  assert.deepEqual(warm.keyPoints, []);
  assert.equal(warm.context.prompt, 'Tell me about yourself.');
});

test('similarity hints keep the best two per point and drop out-of-range points', () => {
  const input = buildLlmInput({
    session: session(),
    config: { keyMessages: 'a\nb' },
    hints: [
      { point: 0, t: 5, score: 0.5 },
      { point: 0, t: 9, score: 0.91 },
      { point: 0, t: 12, score: 0.7 },
      { point: 1, t: 30, score: 0.333 },
      { point: 5, t: 30, score: 0.99 },
    ],
  });
  assert.deepEqual(input.similarityHints, [
    { point: 1, at: '00:09', score: 0.91 },
    { point: 1, at: '00:12', score: 0.7 },
    { point: 2, at: '00:30', score: 0.33 },
  ]);
});

test('history: last three other reps, only their summary', () => {
  const history = [
    { id: 111, eyePct: 1 },
    { id: 4, eyePct: 39, notesPct: 40, attentionEnd: 30, fix: { type: 'reading', title: 'x' }, situation: 'SECRET' },
    { id: 3, eyePct: 50 },
    { id: 2, eyePct: 55 },
    { id: 1, eyePct: 60 },
  ];
  const input = buildLlmInput({ session: session(), history });
  assert.equal(input.history.length, 3);
  assert.deepEqual(input.history[0], { eyePct: 39, notesPct: 40, attentionEnd: 30, fix: 'reading', simulated: false });
  assert.ok(!JSON.stringify(input.history).includes('SECRET'));
});

test('focus follows the first worry, and "unsure" wins', () => {
  const p = (value) => ({ answers: { worries: { value }, when: { value: 'week' } } });
  assert.equal(buildLlmInput({ session: session(), profile: p(['notes', 'ramble']) }).context.focus.id, 'notes');
  assert.equal(buildLlmInput({ session: session(), profile: p(['notes', 'unsure']) }).context.focus.id, 'unsure');
  assert.equal(buildLlmInput({ session: session() }).context.focus.id, 'unsure');
  assert.equal(buildLlmInput({ session: session(), profile: p(['notes']) }).context.targetDate, 'week');
});

test('candidates follow the same priority as firstFixFrom', () => {
  const cases = [
    metrics(),
    metrics({ endedByRoom: true, events: [{ type: 'warning', t: 10 }, { type: 'ended', t: 30 }] }),
    metrics({ notesPct: 10, left: 2, events: [{ type: 'left', t: 22 }] }),
    metrics({ notesPct: 10, eyePct: 40, events: [] }),
    metrics({ notesPct: 10, eyePct: 80, coverage: [5, 80, 15], events: [] }),
    metrics({ notesPct: 10, eyePct: 80, coverage: [30, 40, 30], events: [{ type: 'silence', t: 9 }] }),
    metrics({ notesPct: 10, eyePct: 80, coverage: [30, 40, 30], events: [] }),
    metrics({ venue: 'office', notesPct: 10, eyePct: 80, coverage: [0, 100, 0], events: [] }),
  ];
  const same = { warning: 'ended', ended: 'ended' };
  for (const m of cases) {
    const fix = firstFixFrom(m, markersFrom(m)).type;
    assert.equal(fixCandidates(m)[0], same[fix] || fix, JSON.stringify(m));
  }
});

test('candidates list every issue, so the model can weigh them', () => {
  assert.deepEqual(fixCandidates(metrics()), ['reading', 'eye', 'coverage', 'silence']);
});

test('promptBlocks wraps each part in its own tag', () => {
  const input = buildLlmInput({ session: session(), config: { keyMessages: 'a' }, transcript: [{ t: 1, text: 'hi' }] });
  const text = promptBlocks(input, ['keyPoints', 'transcript', 'candidates', 'missing']);
  assert.equal(text, '<key_points>\n["a"]\n</key_points>\n<transcript>\n[00:01] hi\n</transcript>\n<candidates>\n["reading","eye","coverage","silence"]\n</candidates>');
});
