// Every practice situation the product offers, shared by onboarding and the practice hub.
// Each one maps to a 3D room (venue) and to the config the practice room reads.
import { CUSTOM } from './data.js';

const custom = (label, count, lang) => ({
  audience: CUSTOM,
  customAudience: lang === 'en' ? label.en : label.zh,
  customAudienceCount: count,
});

export const SITUATIONS = [
  // Interviews
  { id: 'recruiter', kind: 'interview', icon: 'phone', venue: 'office', scenario: 'interview', goal: 'persuade',
    label: { en: 'Screening with a recruiter', zh: '人資或招募專員初篩' }, who: { en: 'A recruiter', zh: '招募專員' }, count: 1 },
  { id: 'manager', kind: 'interview', icon: 'briefcase', venue: 'office', scenario: 'interview', goal: 'persuade',
    label: { en: 'Hiring manager', zh: '用人主管面談' }, who: { en: 'The hiring manager', zh: '用人主管' }, count: 1 },
  { id: 'panel', kind: 'interview', icon: 'users', venue: 'meeting', scenario: 'interview', goal: 'persuade',
    label: { en: 'Panel interview', zh: '多位面試官' }, who: { en: 'Interview panel', zh: '面試官' }, count: 3 },
  { id: 'group', kind: 'interview', icon: 'messages-square', venue: 'meeting', scenario: 'interview', goal: 'persuade',
    label: { en: 'Group interview', zh: '團體面試' }, who: { en: 'Interviewers and other candidates', zh: '面試官與其他應徵者' }, count: 6 },
  { id: 'admissions', kind: 'interview', icon: 'graduation-cap', venue: 'meeting', scenario: 'interview', goal: 'persuade',
    label: { en: 'Grad school or scholarship', zh: '研究所或獎學金面試' }, who: { en: 'Admissions committee', zh: '審查委員' }, count: 3 },
  // Presentations, smallest room to largest
  { id: 'office', kind: 'presentation', icon: 'briefcase', venue: 'office', scenario: 'meeting', goal: 'approval',
    label: { en: 'An office — 1 or 2 people', zh: '辦公室：1～2 人' }, who: { en: 'Your manager and a colleague', zh: '主管和同事' }, count: 2 },
  { id: 'meeting', kind: 'presentation', icon: 'users', venue: 'meeting', scenario: 'meeting', goal: 'approval',
    label: { en: 'A meeting room — about 6', zh: '會議室：約 6 人' }, who: { en: 'Your team', zh: '團隊成員' }, count: 6 },
  { id: 'classroom', kind: 'presentation', icon: 'school', venue: 'classroom', scenario: 'presentation', goal: 'explain',
    label: { en: 'A classroom — about 30', zh: '教室：約 30 人' }, preset: { audience: '30students' }, count: 30 },
  { id: 'lecture', kind: 'presentation', icon: 'graduation-cap', venue: 'lecture', scenario: 'presentation', goal: 'explain',
    label: { en: 'A lecture hall — about 100', zh: '學校講堂：約 100 人' }, who: { en: 'Lecture hall audience', zh: '講堂聽眾' }, count: 96 },
  { id: 'conference', kind: 'presentation', icon: 'mic', venue: 'conference', scenario: 'presentation', goal: 'persuade',
    label: { en: 'A conference hall — 200+', zh: '會議廳：200 人以上' }, who: { en: 'Conference audience', zh: '會議聽眾' }, count: 240 },
];

export const situationById = (id) => SITUATIONS.find((s) => s.id === id);

/** Practice-room config for a situation. `lang` is the UI language for audience labels. */
export function configForSituation(s, lang) {
  return {
    venue: s.venue,
    scenario: s.scenario,
    goal: s.goal,
    ...(s.preset || custom(s.who, s.count, lang)),
    deck: null,
  };
}

/* ---------- prompts on the room's screen ---------- */
const INTERVIEW_QUESTIONS = [
  { en: 'Tell me about yourself.', zh: '請介紹一下你自己。' },
  { en: 'Why do you want this role?', zh: '你為什麼想要這個職位？' },
  { en: 'Tell me about a time you failed. What did you learn?', zh: '說一次你失敗的經驗，你學到了什麼？' },
  { en: 'What is a weakness you are working on?', zh: '你正在改進的一個缺點是什麼？' },
  { en: 'Describe a conflict in a team and how you handled it.', zh: '說一次團隊衝突，你怎麼處理？' },
  { en: 'Where do you see yourself in three years?', zh: '你三年後想成為什麼樣的人？' },
];
const ADMISSIONS_QUESTIONS = [
  { en: 'Why this program, and why now?', zh: '為什麼選這個學程？為什麼是現在？' },
  { en: 'What research question excites you most?', zh: '你最想研究的問題是什麼？' },
  { en: 'How will this degree change what you do next?', zh: '這個學位會怎麼改變你接下來要做的事？' },
];
const PRESENTATION_PROMPTS = [
  { en: 'Give the first 60 seconds of your talk.', zh: '請講出你簡報的前 60 秒。' },
  { en: 'Explain your main point so a newcomer gets it.', zh: '把你的重點講給第一次聽的人懂。' },
  { en: 'Close your talk with one clear ask.', zh: '用一個明確的請求，收尾你的簡報。' },
];

export function promptFor(s, index = Math.floor(Math.random() * 100)) {
  const list = s.id === 'admissions' ? ADMISSIONS_QUESTIONS : s.kind === 'interview' ? INTERVIEW_QUESTIONS : PRESENTATION_PROMPTS;
  return list[index % list.length];
}

/* ---------- plan labels ---------- */
export const FOCUS = {
  notes: { en: 'Eye contact', zh: '眼神交流' },
  ramble: { en: 'Staying concise', zh: '簡潔表達' },
  blank: { en: 'Recovering from a blank', zh: '卡住時接得下去' },
  nervous: { en: 'Steady voice and pace', zh: '穩定的語氣和語速' },
  followups: { en: 'Handling follow-ups', zh: '應對追問' },
  unsure: { en: 'Find your #1 fix', zh: '找出你最該改的一件事' },
};

export const CADENCE = {
  week: { en: 'One short rep a day until the day', zh: '每天一次短練習，直到上場' },
  month: { en: 'Three reps a week', zh: '每週三次' },
  later: { en: 'Two reps a week', zh: '每週兩次' },
  unknown: { en: 'Two reps a week', zh: '每週兩次' },
};

/** Reps per week that the suggested rhythm asks for. */
export const WEEKLY_GOAL = { week: 7, month: 3, later: 2, unknown: 2 };
