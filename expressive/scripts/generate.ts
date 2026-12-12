import fs from 'node:fs';
import path from 'node:path';
import profileJson from '../profile.json';
import statsJson from '../src/data/stats.json';
import avatarJson from '../src/data/avatar.json';
import { DEFAULT_PALETTE } from '../src/data/defaultData';
import type { ProfileConfig, StatsData } from '../src/types';
import {
  generateHeroSvg, generateAboutSvg, generateStackSvg, generateProjectCardSvg,
  generateStatsSvg, generateStreakSvg, generateWaveSvg, generateButtonSvg,
  generateSocialPillSvg, generateShowcaseSvg, generateShowcaseEvilSvg,
  generateProjectsHeaderSvg, generateReadmeMarkdown,
} from '../src/utils/svgBuilder';

const profile = profileJson as unknown as ProfileConfig;
const stats = statsJson as unknown as StatsData & {
  streak: { currentStreakCount: number; longestStreakCount: number };
};
if (!stats.pins?.length) {
  throw new Error('stats.json has no project pins — run scripts/update_stats.py first');
}
profile.hero.avatarUrl = avatarJson.avatar;
Object.assign(profile.streak, stats.streak);

const assets = path.resolve('../assets/expressive-v2');
fs.mkdirSync(assets, { recursive: true });

// Remove cards for projects that are no longer selected (e.g. after a
// rename), so stale project cards do not linger.
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/^-+|-+$/g, '');
const keep = new Set<string>();
for (const pin of stats.pins) {
  keep.add(`project-${slug(pin.name)}-light.svg`);
  keep.add(`project-${slug(pin.name)}-dark.svg`);
}
for (const file of fs.readdirSync(assets)) {
  if (/^project-.*-(light|dark)\.svg$/.test(file) && !keep.has(file)) {
    fs.unlinkSync(path.join(assets, file));
    console.log(`Removed stale card ${file}`);
  }
}

for (const theme of ['light', 'dark'] as const) {
  const p = DEFAULT_PALETTE[theme];
  const write = (name: string, value: string) =>
    fs.writeFileSync(path.join(assets, `${name}-${theme}.svg`), value);
  write('hero', generateHeroSvg(profile, p));
  write('about', generateAboutSvg(profile, p));
  write('stack', generateStackSvg(profile, p));
  write('stats', generateStatsSvg(profile, stats, p));
  write('streak', generateStreakSvg(profile, stats, p));
  write('wave', generateWaveSvg(p, profile.motion));
  write('showcase-timesic', generateShowcaseSvg(p, profile.motion));
  write('showcase-evillimiter', generateShowcaseEvilSvg(p, profile.motion));
  write('projects-header', generateProjectsHeaderSvg(stats.pins.length, p, profile.motion));
  profile.socials.items.forEach((item, i) =>
    write(`social-${i + 1}`, generateSocialPillSvg(item.label || item.icon.replace('brand:', ''), item.icon, p, profile.motion)));
  stats.pins.forEach((pin, i) =>
    write(`project-${slug(pin.name)}`, generateProjectCardSvg(pin, i, p, profile.motion)));
  profile.buttons.items.forEach((b, i) =>
    write(`button-${i + 1}`, generateButtonSvg(b.label, b.icon, b.style, p, profile.motion)));
}
fs.writeFileSync('../README.md', generateReadmeMarkdown(profile, stats.pins));
console.log(`Generated profile README and light/dark animated SVG cards (${stats.pins.length} projects)`);
