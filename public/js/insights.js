// Turns what the practice room measured into review scores, timeline moments and the one thing to fix first.
// Every sentence here is about something that was measured in the session, with its timestamp.

const MOMENTS = {
  reading: {
    tone: 'critical',
    category: '看稿', categoryEn: 'Reading notes',
    title: '開始照稿念', titleEn: 'Reading from your notes',
    whatHappened: '你連續 6 秒以上低頭看筆記，同時還在說話。',
    whatHappenedEn: 'You looked down at your notes for 6+ seconds while speaking.',
    whyItMatters: '觀眾感覺你在念給自己聽，注意力開始下滑。',
    whyItMattersEn: 'The room feels you are reading to yourself, and attention starts to drop.',
    tryNextTime: '瞄一眼關鍵字就好，抬頭把整句話對著一個人說完。',
    tryNextTimeEn: 'Glance at a keyword, then look up and finish the sentence to one person.',
  },
  silence: {
    tone: 'warning',
    category: '停頓', categoryEn: 'Pauses',
    title: '停頓太久', titleEn: 'A long silence',
    whatHappened: '有 7 秒以上沒有出聲。',
    whatHappenedEn: 'There were 7+ seconds without speaking.',
    whyItMatters: '短暫停頓有力量，太長的沉默會讓人以為你卡住了。',
    whyItMattersEn: 'Short pauses add weight; long silence reads as being stuck.',
    tryNextTime: '卡住時先說出你正在想的方向，例如「這個問題我分兩點講」。',
    tryNextTimeEn: 'When stuck, say where you are going: "Let me answer that in two parts."',
  },
  left: {
    tone: 'critical',
    category: '觀眾流失', categoryEn: 'Lost audience',
    title: '有人離開', titleEn: 'Someone walked out',
    whatHappened: '一位觀眾失去興趣，起身離開。',
    whatHappenedEn: 'A listener lost interest and walked out.',
    whyItMatters: '離開前通常有一段時間你沒有看向他們那一區，或一直在看稿。',
    whyItMattersEn: 'Before leaving, they usually went a while without your eyes on their part of the room, or you were reading.',
    tryNextTime: '每講完一個重點，換一區的人看。',
    tryNextTimeEn: 'After each point, move your eyes to a different part of the room.',
  },
  warning: {
    tone: 'warning',
    category: '對方耐心', categoryEn: 'Their patience',
    title: '對方開始不耐煩', titleEn: 'They started losing patience',
    whatHappened: '對方的表情和姿勢開始變得不耐煩。',
    whatHappenedEn: 'Their face and posture showed they were losing patience.',
    whyItMatters: '小場合裡對方只看你一個人，看稿或繞圈子特別明顯。',
    whyItMattersEn: 'In a small room they only watch you, so reading or circling is very visible.',
    tryNextTime: '先講結論，再補一個例子。',
    tryNextTimeEn: 'Lead with your point, then back it with one example.',
  },
  ended: {
    tone: 'critical',
    category: '對話結束', categoryEn: 'Conversation ended',
    title: '對方結束了對話', titleEn: 'They ended the conversation',
    whatHappened: '對方的耐心用完，提前結束了這次談話。',
    whatHappenedEn: 'They ran out of patience and ended the conversation early.',
    whyItMatters: '真實的面試或會議也會這樣：沒有人會等你念完。',
    whyItMattersEn: 'Real interviews and meetings do this too: nobody waits for you to finish reading.',
    tryNextTime: '從頭再試一次，前 20 秒都看著對方。',
    tryNextTimeEn: 'Try again and keep your eyes on them for the first 20 seconds.',
  },
  confused: {
    tone: 'warning',
    category: '清晰度', categoryEn: 'Clarity',
    title: '有人聽不懂', titleEn: 'Someone got lost',
    whatHappened: '你連續說了很久沒有停頓，有觀眾開始困惑。',
    whatHappenedEn: 'You spoke for a long stretch without a pause, and someone looked lost.',
    whyItMatters: '沒有停頓，觀眾就沒有時間消化。',
    whyItMattersEn: 'Without pauses, the room has no time to take it in.',
    tryNextTime: '每個重點結束後，停一拍再往下講。',
    tryNextTimeEn: 'End each point with a beat of silence before moving on.',
  },
  eye_good: {
    tone: 'positive',
    category: '眼神', categoryEn: 'Eye contact',
    title: '穩穩抓住全場', titleEn: 'You held the room',
    whatHappened: '你連續 12 秒看著觀眾說話。',
    whatHappenedEn: 'You spoke to the room for 12 seconds straight.',
    whyItMatters: '這段時間觀眾的專注度上升了。',
    whyItMattersEn: 'Attention went up during this stretch.',
    tryNextTime: '把這段的感覺帶到開場。',
    tryNextTimeEn: 'Bring this feeling into your opening.',
  },
  question: {
    tone: 'positive',
    category: '互動', categoryEn: 'Interaction',
    title: '有人舉手提問', titleEn: 'A hand went up',
    whatHappened: '有觀眾對你的內容提出問題。',
    whatHappenedEn: 'Someone asked about your content.',
    whyItMatters: '有人提問代表他們在聽。',
    whyItMattersEn: 'Questions mean people are listening.',
    tryNextTime: '先複述問題，再簡短回答，最後接回主線。',
    tryNextTimeEn: 'Repeat the question, answer briefly, then bridge back.',
  },
};

const SKIP = new Set(['phone']);

export function hasMetrics(session) {
  return Boolean(session?.metrics && session.metrics.seconds > 0);
}

/** Five scores, in the same shape the review already renders. */
export function scoresFrom(m) {
  const coverageScore = Math.round(Math.min(...m.coverage) >= 15 ? 100 : 40 + Math.min(...m.coverage) * 4);
  const rows = [
    { category: '看著觀眾', categoryEn: 'Eye contact', score: m.eyePct },
    { category: '沒有照稿念', categoryEn: 'Off your notes', score: Math.max(0, 100 - m.notesPct) },
    { category: '照顧到全場', categoryEn: 'Room coverage', score: m.venue === 'office' ? m.eyePct : coverageScore },
    { category: '手勢', categoryEn: 'Gestures', score: m.hasPose || m.simulated ? Math.min(100, Math.round(m.gesturePct * 1.4)) : null },
    { category: '結束時的專注度', categoryEn: 'Attention at the end', score: m.attentionEnd },
  ];
  return rows.map((r, i) => ({ ...r, id: i }));
}

/** Timeline moments from the session's events (a few of each kind, in time order). */
export function markersFrom(m) {
  const seen = {};
  return m.events
    .filter((e) => MOMENTS[e.type] && !SKIP.has(e.type))
    .filter((e) => (seen[e.type] = (seen[e.type] || 0) + 1) <= 3)
    .sort((a, b) => a.t - b.t)
    .map((e, i) => ({ ...MOMENTS[e.type], id: `e${i}`, timestamp: Math.max(0, e.t), type: e.type }));
}

/** The single most important thing to fix, as a marker. */
export function firstFixFrom(m, markers) {
  const find = (type) => markers.find((x) => x.type === type);
  let pick = null;
  if (m.endedByRoom) pick = find('warning') || find('ended');
  if (!pick && m.notesPct >= 25) pick = find('reading') || { ...MOMENTS.reading, timestamp: 0, type: 'reading' };
  if (!pick && m.left > 0) pick = find('left');
  if (!pick && m.eyePct < 55) pick = { ...MOMENTS.reading, ...EYE_LOW, timestamp: 0, type: 'eye' };
  if (!pick && m.venue !== 'office' && Math.min(...m.coverage) < 12) {
    const side = m.coverage.indexOf(Math.min(...m.coverage));
    pick = { ...COVER[side], timestamp: 0, type: 'coverage' };
  }
  if (!pick) pick = find('silence') || find('confused');
  if (!pick) pick = { ...MOMENTS.eye_good, ...KEEP, timestamp: find('eye_good')?.timestamp ?? 0, type: 'keep' };
  return pick;
}

const EYE_LOW = {
  category: '眼神', categoryEn: 'Eye contact',
  title: '看著觀眾的時間太少', titleEn: 'Not enough time on the room',
  whatHappened: '你大約一半以上的時間，視線不在觀眾身上。',
  whatHappenedEn: 'For about half the time or more, your eyes were not on the room.',
  tryNextTime: '一句話開始和結束時，都要看著某個人。',
  tryNextTimeEn: 'Start and finish every sentence looking at someone.',
};
const COVER = [
  { category: '照顧全場', categoryEn: 'Room coverage', title: '左邊的人被忽略了', titleEn: 'The left side was left out', whatHappened: '你幾乎沒有看向左邊的觀眾。', whatHappenedEn: 'You barely looked at the left side of the room.', tryNextTime: '每個重點換一區看：左、中、右。', tryNextTimeEn: 'Move your eyes each point: left, middle, right.', tone: 'warning' },
  { category: '照顧全場', categoryEn: 'Room coverage', title: '中間的人被忽略了', titleEn: 'The middle was left out', whatHappened: '你幾乎沒有看向中間的觀眾。', whatHappenedEn: 'You barely looked at the middle of the room.', tryNextTime: '每個重點換一區看：左、中、右。', tryNextTimeEn: 'Move your eyes each point: left, middle, right.', tone: 'warning' },
  { category: '照顧全場', categoryEn: 'Room coverage', title: '右邊的人被忽略了', titleEn: 'The right side was left out', whatHappened: '你幾乎沒有看向右邊的觀眾。', whatHappenedEn: 'You barely looked at the right side of the room.', tryNextTime: '每個重點換一區看：左、中、右。', tryNextTimeEn: 'Move your eyes each point: left, middle, right.', tone: 'warning' },
];
const KEEP = {
  category: '保持', categoryEn: 'Keep it',
  title: '沒有明顯的問題', titleEn: 'Nothing big to fix',
  whatHappened: '你大多數時間都看著觀眾，也沒有照稿念。',
  whatHappenedEn: 'You kept your eyes on the room and stayed off your notes.',
  tryNextTime: '換一個更大的場地，或把時間拉長再練一次。',
  tryNextTimeEn: 'Try a bigger room or a longer run next.',
};
