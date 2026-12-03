// The five practice rooms, from smallest to largest.
// `small` rooms end the conversation when the listener loses patience; larger rooms lose people one by one.
import { CUSTOM } from './data.js';

export const VENUES = [
  {
    id: 'office',
    icon: 'briefcase',
    small: true,
    label: { en: 'Office', zh: '辦公室' },
    size: { en: '1–2 people across a desk', zh: '1–2 人，隔著辦公桌' },
  },
  {
    id: 'meeting',
    icon: 'users',
    small: true,
    label: { en: 'Meeting room', zh: '會議室' },
    size: { en: 'About 6 people around a table', zh: '約 6 人圍著會議桌' },
  },
  {
    id: 'classroom',
    icon: 'school',
    small: false,
    label: { en: 'Classroom', zh: '教室' },
    size: { en: 'About 30 people', zh: '約 30 人' },
  },
  {
    id: 'lecture',
    icon: 'graduation-cap',
    small: false,
    label: { en: 'Lecture hall', zh: '學校講堂' },
    size: { en: 'About 100 people, tiered seats', zh: '約 100 人，階梯座位' },
  },
  {
    id: 'conference',
    icon: 'mic',
    small: false,
    label: { en: 'Conference hall', zh: '會議廳' },
    size: { en: '200+ people, you are on stage', zh: '200 人以上，你站在舞台上' },
  },
];

export const venueById = (id) => VENUES.find((v) => v.id === id) || VENUES[2];

/** The room for a config: chosen explicitly (onboarding), otherwise derived from the audience size. */
export function venueFor(config, count) {
  if (config.venue && VENUES.some((v) => v.id === config.venue)) return venueById(config.venue);
  const n = count ?? (config.audience === CUSTOM ? Number(config.customAudienceCount) || 5 : 0);
  if (n <= 2) return venueById('office');
  if (n <= 10) return venueById('meeting');
  if (n <= 40) return venueById('classroom');
  if (n <= 150) return venueById('lecture');
  return venueById('conference');
}
