import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  weapons,
  hasReviewedWeaponRole,
  DATA_VERSION,
  COMPATIBLE_CLIENT_VERSION,
} from '../lib/weapon-catalog.ts';
import { salmonWeapons } from '../lib/salmon-run.ts';

const battle = weapons
  .filter((w) => !hasReviewedWeaponRole(w))
  .map((w) => ({
    id: w.id,
    mode: 'battle',
    name: w.name,
    family: w.family,
    hint: w.sub.name + ' · ' + w.special,
  }));
const salmon = salmonWeapons
  .filter((w) => w.profileSource === 'family-default')
  .map((w) => ({
    id: w.id,
    mode: 'salmon',
    name: w.name,
    family: w.family,
    hint: '武器族默认 · ' + w.tags.join(' / '),
  }));
const entries = [...battle, ...salmon];
if (new Set(entries.map((e) => e.id)).size !== entries.length)
  throw new Error('待复核清单中存在重复 ID');
const read = (name: string) =>
  readFileSync(new URL(name, import.meta.url), 'utf8');
const plan = read('../docs/ROADMAP.md');
const groups: { title: string; items: string[] }[] = [];
for (const line of plan.split(/\r?\n/)) {
  if (line.startsWith('## ')) groups.push({ title: line.slice(3), items: [] });
  if (line.startsWith('- [ ] ')) {
    const group = groups.at(-1);
    if (!group) throw new Error('未分组的路线图条目');
    group.items.push(line.slice(6).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'));
  }
}
const dataset = JSON.stringify({
  data: DATA_VERSION,
  client: COMPATIBLE_CLIENT_VERSION,
  entries,
  groups: groups.filter((g) => g.items.length),
}).replaceAll('<', '\\u003c');
const html = read('./review-queue.html')
  .replace('<!-- dataset -->', () => dataset)
  .replace('/* review model */', () => read('../lib/review-notes.mjs'));
mkdirSync(new URL('../outputs/', import.meta.url), { recursive: true });
writeFileSync(new URL('../outputs/INKLAB-Review.html', import.meta.url), html);
console.log(
  'outputs/INKLAB-Review.html · 对战 ' +
    battle.length +
    ' · 鲑鱼跑 ' +
    salmon.length,
);
