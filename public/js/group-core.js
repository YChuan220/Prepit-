// Group interviews: the other candidates, who speaks when, and when the pushy one cuts in.
// Pure functions (no DOM, no audio) so they run under `node --test`.
//
// Three other candidates sit with you, facing three interviewers:
//   bold   — pushes in: often goes first, cuts in when you hesitate or pause too long
//   steady — middle of the road: a tidy, ordinary answer
//   slow   — takes a moment, speaks slowly, and impresses the interviewers

export const CANDIDATES = [
  { id: 'bold', name: { en: 'Jordan', zh: '俊宇' }, rate: 1.16, pitch: 1.0, answerSec: 16 },
  { id: 'steady', name: { en: 'Mia', zh: '思妤' }, rate: 1.0, pitch: 1.12, answerSec: 14 },
  { id: 'slow', name: { en: 'Sam', zh: '家豪' }, rate: 0.84, pitch: 0.92, answerSec: 20 },
];
export const candidateById = (id) => CANDIDATES.find((c) => c.id === id) || null;

/** Small deterministic random in [0, 1) from integers. */
function rand(seed, n) {
  // mulberry32 on a mix of the two inputs
  let t = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(n + 1, 0x85ebca6b)) >>> 0;
  t = (t + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Who answers question qi, in order: 'you' plus the three candidate ids.
 * The bold one goes first about two times in three; on the first question you are never first
 * or last (you hear how it works, and still get a turn); your place moves between questions.
 */
export function turnOrder(qi, seed = 1) {
  const others = ['steady', 'slow'];
  if (rand(seed, qi * 3 + 1) < 0.5) others.reverse();
  const boldFirst = rand(seed, qi * 3 + 2) < 0.67;
  // Without you: the bold one leads, or comes second or third.
  const rest = boldFirst ? ['bold', ...others] : [others[0], 'bold', others[1]];
  if (!boldFirst && rand(seed, qi * 3 + 4) < 0.5) rest.splice(1, 2, others[1], 'bold');
  // Your place: after the bold one when they lead; anywhere otherwise; never first or last on question one.
  const slots = qi === 0 ? [1, 2] : boldFirst ? [1, 2, 3] : [0, 1, 2, 3];
  const slot = slots[Math.floor(rand(seed, qi * 3 + 3) * slots.length)];
  rest.splice(slot, 0, 'you');
  return rest;
}

const LINES = {
  bold: [
    { en: "I'll go first. At my internship I ran our launch posts and pushed sign-ups up 40 percent in a month. I like owning the numbers.", zh: '我先來。我實習時負責新品上市的貼文，一個月內把註冊數拉高四成。我喜歡對數字負責。' },
    { en: 'Quick point: I led a five-person team for a campus campaign. I set the targets, split the work and we beat the goal.', zh: '我很快講一下：我帶過五個人的校園活動，目標是我訂的、工作是我分的，最後超標達成。' },
    { en: 'For me it is simple: test fast, look at the data, cut what does not work. That is how I ran our club page.', zh: '對我來說很簡單：快速測試、看數據、沒用的就砍掉。我經營社團粉專就是這樣做的。' },
    { en: 'I have done this before. I pitched a brand partnership to a sponsor and closed it in two meetings.', zh: '這個我做過。我曾經去跟贊助商提品牌合作，兩次會議就談成了。' },
  ],
  steady: [
    { en: 'I worked on social media for a student festival. I planned the posting calendar and kept the tone consistent.', zh: '我在學生活動做過社群，負責排發文行事曆，維持一致的語氣。' },
    { en: 'In my last group project I handled the research part, then helped put the slides together.', zh: '上一個小組專題我負責研究的部分，之後也幫忙整理簡報。' },
    { en: 'I would start by understanding the customer, then choose two or three channels and measure them.', zh: '我會先了解顧客，再選兩到三個管道，然後追蹤成效。' },
    { en: 'I am organised and I meet deadlines. Teammates usually ask me to keep track of the plan.', zh: '我做事有條理、會準時交件，組員通常會請我追進度。' },
  ],
  slow: [
    { en: "Hmm... let me think. At a night market stall I noticed students only stopped when we asked them a question. So we changed the sign into a question, and sales doubled.", zh: '嗯……我想一下。我在夜市幫忙擺攤時發現，學生只有在被問問題時才會停下來。所以我們把招牌改成一個問題，業績翻了一倍。' },
    { en: 'I think... the best campaigns start from one real conversation. I interviewed ten users before writing a single post, and that changed everything we said.', zh: '我覺得……好的活動是從一段真實的對話開始的。我在寫第一篇貼文前先訪談了十位使用者，結果整個說法都改了。' },
    { en: "Well... I failed once. Our first event had six people. I asked each of them why they came, and the next one had a hundred and twenty.", zh: '嗯……我失敗過。我們第一場活動只來了六個人。我一個一個問他們為什麼會來，下一場來了一百二十人。' },
    { en: "Let me see... I would rather show it than say it. I made a small test page last week, and I can tell you what the numbers taught me.", zh: '我想想……與其說，不如給你看。我上週做了一個小的測試頁，可以跟你說數據教了我什麼。' },
  ],
};
export const INTERRUPT = {
  waiting: { en: 'Sorry, if nobody minds, I can jump in here.', zh: '不好意思，如果大家不介意，我先補充一下。' },
  pause: { en: 'Can I add something quickly?', zh: '我可以很快補充一點嗎？' },
};
export const HAND_BACK = { en: "Thank you. Let's come back to you.", zh: '謝謝。我們回到你身上。' };

/** The candidate's answer for question qi, in the interface language. */
export function candidateLine(id, qi, lang = 'en') {
  const list = LINES[id] || LINES.steady;
  const line = list[qi % list.length];
  return lang === 'zh' ? line.zh : line.en;
}

/**
 * Whether the bold candidate cuts in.
 * - waiting: you have not started your turn for `waitLimit` seconds
 * - pause: mid-answer silence of `pauseLimit` seconds, only when the microphone is real
 * At most once per question.
 */
export function shouldInterrupt({ step, waitingFor = 0, silentFor = 0, micReady = false, alreadyThisQuestion = false }, { waitLimit = 6, pauseLimit = 4 } = {}) {
  if (alreadyThisQuestion) return null;
  if (step === 'waiting' && waitingFor >= waitLimit) return 'waiting';
  if (step === 'answering' && micReady && silentFor >= pauseLimit) return 'pause';
  return null;
}

/** Question time to plan for when the round is a group one: the others' answers take time too. */
export const GROUP_TIME_FACTOR = 0.6;
