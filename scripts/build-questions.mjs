// Merge the team's Chinese and English PREP_rounds exports into one bilingual bank the app reads.
// Usage: npm run questions   (reads data/questions/<field>.zh.json + <field>.en.json)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { mergeRounds } from '../public/js/questions.js';

const src = new URL('../data/questions/', import.meta.url);
const out = new URL('../public/data/questions/', import.meta.url);
const fields = [...new Set(readdirSync(src).map((f) => f.match(/^(\w+)\.(zh|en)\.json$/)?.[1]).filter(Boolean))];
for (const field of fields) {
  const read = (lang) => JSON.parse(readFileSync(new URL(`${field}.${lang}.json`, src), 'utf8'));
  const bank = mergeRounds(read('zh'), read('en'), field);
  writeFileSync(new URL(`${field}.json`, out), JSON.stringify(bank, null, 2) + '\n');
  console.log(`${field}: ${bank.questions.length} questions, ${Object.keys(bank.pools).length} pools`);
}
