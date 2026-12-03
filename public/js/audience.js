// How the room feels about you, second by second.
// Each listener has an interest level that rises with eye contact (especially when you look their way),
// steady speech and natural gestures, and falls when you read your notes, go silent or ramble.
// Small rooms (office, meeting room) end the conversation when they lose patience;
// larger rooms lose people one at a time.
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export const MOOD_ORDER = ['engaged', 'neutral', 'confused', 'bored', 'phone', 'annoyed'];

export function createAudience({ stage, small, seed = 11, onEvent = () => {} }) {
  const r = rng(seed);
  const people = stage.people.map((p) => ({
    i: p.i,
    viewX: p.viewX,
    dist: p.dist,
    interest: 0.58 + r() * 0.2,
    patience: 0.75 + r() * 0.5,
    mood: 'neutral',
    lowFor: 0,
    confusedFor: 0,
    lastNod: -10,
    lastSeen: 0,
    present: true,
  }));
  const total = people.length;
  let left = 0;
  let lastLeave = -10;
  let warned = false;
  let ended = false;
  let readingStreak = 0;
  let silence = 0;
  let talkStreak = 0;
  let elapsed = 0;

  stage.onLeft(() => {});

  function moodFor(p) {
    if (p.confusedFor > 0) return 'confused';
    if (p.interest > 0.72) return 'engaged';
    if (p.interest > 0.47) return 'neutral';
    if (p.interest > 0.31) return 'bored';
    return small ? 'annoyed' : 'phone';
  }

  /**
   * Advance the room by dt seconds given the presenter's live signals.
   * @returns {{avg:number, present:number, total:number, left:number}}
   */
  function tick(dt, s) {
    if (ended) return stats();
    elapsed += dt;
    readingStreak = s.down && s.face ? readingStreak + dt : 0;
    silence = s.speaking ? 0 : silence + dt;
    talkStreak = s.speaking || silence < 1.2 ? talkStreak + dt : 0;
    const settle = elapsed < 6 ? 0.4 : 1; // people give you a moment to start

    // Rambling without a breath: some people get lost.
    if (talkStreak > 40 && r() < dt * 0.25) {
      const p = people[Math.floor(r() * total)];
      if (p.present) {
        p.confusedFor = 4;
        onEvent({ type: 'confused', t: elapsed });
      }
    }

    // One-on-one, every lapse is noticed: small rooms are less forgiving.
    const strict = small ? 1.25 : 1;
    for (const p of people) {
      if (!p.present) continue;
      const pat = p.patience * strict;
      let d = -0.004 * p.patience;
      if (s.speaking) d += 0.004;
      if (s.eyeOn) {
        d += 0.006;
        const lookedAt = small || Math.abs(s.gazeX - p.viewX) < 0.38;
        if (lookedAt) {
          d += 0.028;
          p.lastSeen = elapsed;
        }
      }
      // In bigger rooms, people you never look at slowly drift off.
      if (!small && s.eyeOn && elapsed - p.lastSeen > 15) d -= 0.02 * p.patience;
      if (s.down) d -= (s.speaking ? 0.016 : 0.01) * pat;
      if (readingStreak > 8) d -= 0.008 * pat;
      if (!s.face) d -= 0.012 * strict;
      if (silence > 6) d -= 0.018 * pat;
      if (s.gesture > 0.1 && s.gesture < 0.75) d += 0.005;
      if (s.gesture > 0.88) d -= 0.006;
      const before = p.interest;
      p.interest = Math.max(0, Math.min(1, p.interest + d * dt * settle));
      if (p.confusedFor > 0) p.confusedFor -= dt;

      // Visible approval: a nod when someone warms up to you.
      if (p.interest > 0.7 && (before <= 0.7 || r() < dt * 0.06) && elapsed - p.lastNod > 6) {
        p.lastNod = elapsed;
        stage.nod(p.i);
      }
      // Bored neighbours occasionally whisper to each other.
      if (p.interest < 0.4 && !small && r() < dt * 0.03) stage.whisper(p.i);

      const mood = moodFor(p);
      if (mood !== p.mood) {
        if (mood === 'phone') onEvent({ type: 'phone', t: elapsed, i: p.i });
        p.mood = mood;
        stage.setMood(p.i, mood);
      }

      p.lowFor = p.interest < 0.17 ? p.lowFor + dt : 0;
      if (!small && p.lowFor > 4 && left < total * 0.45 && elapsed - lastLeave > 5) {
        if (stage.leave(p.i)) {
          p.present = false;
          left += 1;
          lastLeave = elapsed;
          onEvent({ type: 'left', t: elapsed, i: p.i, left, total });
        }
      }
    }

    if (small) {
      const a = average();
      if (a < 0.33 && !warned) {
        warned = true;
        onEvent({ type: 'warning', t: elapsed });
      }
      if (a > 0.45) warned = false;
      if (a < 0.2) {
        ended = true;
        stage.stand(people[0].i);
        onEvent({ type: 'ended', t: elapsed });
      }
    }
    return stats();
  }

  function average() {
    const here = people.filter((p) => p.present);
    return here.length ? here.reduce((s, p) => s + p.interest, 0) / here.length : 0;
  }

  function stats() {
    const present = people.filter((p) => p.present).length;
    const moods = {};
    people.forEach((p) => p.present && (moods[p.mood] = (moods[p.mood] || 0) + 1));
    return { avg: average(), present, total, left, moods, ended };
  }

  return {
    tick,
    stats,
    /** Someone raises a hand: prefer an engaged person near the front. */
    raiseHand() {
      const p = [...people].filter((x) => x.present).sort((a, b) => b.interest - a.interest || a.dist - b.dist)[0];
      if (p) stage.raiseHand(p.i, 6);
      return p?.i;
    },
  };
}
