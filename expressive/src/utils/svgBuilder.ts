import { PaletteTheme, ProfileConfig, StatsData, PinnedRepo } from '../types';
import { generateShapePath } from './shapes';
import { mix, hexToRgb } from './colorUtils';
import { ICONS } from '../data/defaultData';
import metricsJson from '../data/metrics.json';
import fontJson from '../data/font.json';

// Plus Jakarta Sans (variable, subset to Latin + punctuation, ~13 KB
// woff2) embedded as a data URI: GitHub serves these SVGs as images, so
// external font files would never load. Embedding makes the typography
// identical on every device instead of falling back to system fonts.
// License: expressive/LICENSE-PlusJakartaSans.txt (SIL OFL 1.1).
const FONT_B64 = (fontJson as { woff2: string }).woff2;

const METRICS = metricsJson as Record<string, Record<string, number>>;
const W = 840;

const ICON_RULES: [string[], string][] = [
  [[' zip', 'archive', '7-zip', ' rar '], 'folder_zip'],
  [['music', 'audio', 'spotify', 'player', 'sound', 'timesic'], 'music_note'],
  [['quran', 'islamic', 'alquran'], 'book_2'],
  [['dictat', 'speech', 'voice', 'whisper'], 'mic'],
  [['tracker', 'screen time', 'activity', 'monitor', 'stats', 'bandwidth', 'network'], 'monitoring'],
  [['discord'], 'brand:discord'],
  [['whatsapp', 'whatsbibz'], 'brand:whatsapp'],
  [['telegram', 'telebibz'], 'brand:telegram'],
  [['game', 'minecraft', 'mod '], 'sports_esports'],
  [['site', 'website', 'web ', 'landing', 'portfolio'], 'language'],
  [['launcher', 'installer'], 'deployed_code'],
  [['theme', 'design', 'ui kit', 'palette'], 'palette'],
  [['terminal', 'cli', 'shell', 'dotfiles', 'hyprland'], 'terminal'],
  [['ai agent', 'automation', 'otomasi'], 'bolt'],
  [['sql', 'injection', 'security'], 'terminal'],
];

const LANG_ICONS: Record<string, string> = {
  Rust: 'brand:rust',
  Python: 'brand:python',
  TypeScript: 'brand:typescript',
  JavaScript: 'code',
  Kotlin: 'code',
  Dart: 'code',
  Go: 'terminal',
  'C#': 'desktop_windows',
  Java: 'brand:openjdk',
};

// Per-project accent + motif, so every card has its own character
// instead of six copies of the same template in different words.
// Hues stay brand-true (WhatsApp green, Telegram blue, ...) but are
// desaturated so six cards side by side read as one set, not a circus.
const PROJECT_STYLE: Record<string, { light: string; dark: string; motif: string }> = {
  timesic: { light: '#17736e', dark: '#63b3a8', motif: 'vinyl' },
  evillimiter: { light: '#b23a2c', dark: '#dd7358', motif: 'radar' },
  whatsbibz: { light: '#1e7a43', dark: '#5da873', motif: 'chat' },
  telebibz: { light: '#1f7aa8', dark: '#5d9ec4', motif: 'plane' },
  'sqlmap-hybird': { light: '#b45a1e', dark: '#d08a4e', motif: 'shield' },
  'bibz-islamic-app': { light: '#2e7d46', dark: '#7fae7a', motif: 'crescent' },
};

function isDark(p: PaletteTheme): boolean {
  const [r, g, b] = hexToRgb(p.surface);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.5;
}

function accentFor(pin: PinnedRepo, index: number, p: PaletteTheme): { color: string; motif: string } {
  const style = PROJECT_STYLE[pin.name.toLowerCase()];
  if (style) return { color: isDark(p) ? style.dark : style.light, motif: style.motif };
  const cycle = [p.primary, p.secondary, p.tertiary];
  return { color: cycle[index % cycle.length], motif: 'shapes' };
}

export function textWidth(s: string, size: number, weight = 400): number {
  const weights = [400, 500, 600, 700];
  const closest = weights.reduce((prev, curr) =>
    Math.abs(curr - weight) < Math.abs(prev - weight) ? curr : prev
  );
  const table = METRICS[String(closest)] || {};
  let total = 0;
  for (const c of s) total += table[c] ?? 0.55;
  return total * size;
}

export function wrapText(s: string, size: number, maxWidth: number, weight = 400, maxLines = 2): string[] {
  const words = s.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const trial = cur ? `${cur} ${word}` : word;
    if (textWidth(trial, size, weight) <= maxWidth) {
      cur = trial;
    } else {
      if (cur) lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const trimmed = lines.slice(0, maxLines);
    while (trimmed.length && textWidth(trimmed[trimmed.length - 1] + '…', size, weight) > maxWidth) {
      const parts = trimmed[trimmed.length - 1].split(' ');
      if (parts.length <= 1) break;
      parts.pop();
      trimmed[trimmed.length - 1] = parts.join(' ');
    }
    trimmed[trimmed.length - 1] += '…';
    return trimmed;
  }
  return lines;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

export function renderIcon(name: string, x: number, y: number, size: number, fill: string): string {
  if (name.startsWith('brand:')) {
    const d = ICONS.brand[name.slice(6)] || ICONS.brand.react || '';
    const s = size / 24;
    return `<path d="${d}" fill="${fill}" fill-rule="evenodd" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(4)})"/>`;
  }
  const sym = ICONS.symbol[name] || ICONS.symbol.code;
  if (!sym) return '';
  const [vx, vy, vw] = sym.vb.split(' ').map(Number);
  const s = size / vw;
  return `<path d="${sym.d}" fill="${fill}" transform="translate(${(x - vx * s).toFixed(1)} ${(y - vy * s).toFixed(1)}) scale(${s.toFixed(4)})"/>`;
}

export function renderText(
  x: number, y: number, s: string, size: number, fill: string,
  weight = 400, cls = '', delay: number | null = null, anchor = 'start', extra = ''
): string {
  let style = `font-size:${size}px;font-weight:${weight};`;
  if (delay !== null) style += `animation-delay:${delay.toFixed(2)}s;`;
  const c = cls ? ` class="${cls}"` : '';
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${fill}" text-anchor="${anchor}" style="${style}"${c}${extra}>${escapeHtml(s)}</text>`;
}

function mono(x: number, y: number, s: string, size: number, fill: string, cls = '', delay: number | null = null, anchor = 'start', spacing = 2.2): string {
  return renderText(x, y, s, size, fill, 600, `mono ${cls}`.trim(), delay, anchor, ` letter-spacing="${spacing}"`);
}

export function wrapSvg(w: number, h: number, body: string, title: string, motion = true): string {
  const motionCss = motion ? `
.rise{animation:rise .85s cubic-bezier(.16,1,.3,1) both}
.pop{transform-box:fill-box;transform-origin:center;animation:pop .65s cubic-bezier(.34,1.4,.64,1) both}
.fade{animation:fade 1s ease both}
.spin{transform-box:fill-box;transform-origin:center;animation:spin 36s linear infinite}
.spin-vinyl{transform-box:fill-box;transform-origin:center;animation:spin 14s linear infinite}
.spin-rev{transform-box:fill-box;transform-origin:center;animation:spin 26s linear infinite reverse}
.floaty{animation:floaty 5.5s ease-in-out infinite alternate}
.floaty2{animation:floaty 7s ease-in-out -2s infinite alternate}
.grow{transform-box:fill-box;transform-origin:left center;animation:grow 1.15s cubic-bezier(.16,1,.3,1) both}
.eq{transform-box:fill-box;transform-origin:50% 100%;animation:eq 1.1s ease-in-out infinite alternate}
.dash{animation:dash 2.6s linear infinite}
.marquee{animation:marquee var(--dur,22s) linear infinite}
.pulse-dot{transform-box:fill-box;transform-origin:center;animation:pulsedot 2.2s ease-out infinite}
.ring-pulse{transform-box:fill-box;transform-origin:center;animation:ringpulse 2.8s ease-out infinite}
.typing{animation:typing 1.4s ease-in-out infinite}
.travel{animation:travel 7s cubic-bezier(.45,0,.55,1) infinite}
.sweep{transform-box:view-box;animation:spin 7s linear infinite}
.orbit{transform-box:view-box;animation:spin 11s linear infinite}
.progress{transform-box:fill-box;transform-origin:left center;animation:progress 9s ease-in-out infinite alternate}
@keyframes rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@keyframes pop{from{opacity:0;transform:scale(.55)}to{opacity:1;transform:scale(1)}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes floaty{from{transform:translateY(-3px)}to{transform:translateY(3px)}}
@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes eq{from{transform:scaleY(.25)}to{transform:scaleY(1)}}
@keyframes dash{to{stroke-dashoffset:-28}}
@keyframes marquee{to{transform:translateX(var(--shift,-400px))}}
@keyframes pulsedot{0%{opacity:.9;transform:scale(1)}70%{opacity:0;transform:scale(2.6)}100%{opacity:0;transform:scale(2.6)}}
@keyframes ringpulse{0%{opacity:.55;transform:scale(.82)}100%{opacity:0;transform:scale(1.25)}}
@keyframes typing{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-4px)}}
@keyframes travel{0%{transform:translateX(0);opacity:0}12%{opacity:1}88%{opacity:1}100%{transform:translateX(760px);opacity:0}}
@keyframes progress{from{transform:scaleX(.18)}to{transform:scaleX(.86)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
` : `*{animation:none!important}`;
  const css = `
@font-face{font-family:'Plus Jakarta Sans';src:url(data:font/woff2;base64,${FONT_B64}) format('woff2');font-weight:200 800;font-style:normal}
text{font-family:'Plus Jakarta Sans','Segoe UI',system-ui,sans-serif}
.mono{font-family:ui-monospace,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace}
${motionCss}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeHtml(title)}"><title>${escapeHtml(title)}</title><style>${css}</style>${body}</svg>`;
}

function cardBase(w: number, h: number, p: PaletteTheme, fill?: string): string {
  return `<rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="18" fill="${fill || p.surfaceContainerLow}" stroke="${p.outlineVariant}" stroke-width="1.5"/>`;
}

function dotGrid(id: string, color: string, opacity: number): string {
  return `<pattern id="${id}" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="2" fill="${color}" opacity="${opacity}"/></pattern>`;
}

// Plain editorial header: title, hairline under it, small accent tick.
// No numbered eyebrow ("01 — TENTANG") — that is template furniture.
function sectionHeader(_num: string, _eyebrow: string, title: string, p: PaletteTheme, accent: string): string {
  const parts: string[] = [];
  parts.push(renderText(44, 66, title, 25, p.onSurface, 750, 'rise', 0.05, 'start', ' letter-spacing="-.3"'));
  parts.push(`<rect class="grow" style="animation-delay:.2s" x="44" y="84" width="${W - 88}" height="1.5" fill="${p.outlineVariant}"/>`);
  parts.push(`<rect class="grow" style="animation-delay:.2s" x="44" y="83.25" width="44" height="3" rx="1.5" fill="${accent}"/>`);
  return parts.join('');
}

export function renderChip(
  x: number, y: number, label: string, p: PaletteTheme, ic?: string,
  delay = 0, h = 36, size = 15, style = 'outlined'
): { element: string; width: number } {
  const pad = 14;
  const iw = ic ? 18 : 0;
  const gap = ic ? 8 : 0;
  const w = pad * 2 + iw + gap + textWidth(label, size, 500);
  let bg: string; let fg: string; let iconFill = p.primary;
  if (style === 'tonal') {
    bg = `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="10" fill="${p.secondaryContainer}"/>`;
    fg = p.onSecondaryContainer; iconFill = p.secondary;
  } else if (style === 'filled') {
    bg = `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="10" fill="${p.primary}"/>`;
    fg = p.onPrimary; iconFill = p.onPrimary;
  } else {
    bg = `<rect x="${(x + .75).toFixed(1)}" y="${(y + .75).toFixed(1)}" width="${(w - 1.5).toFixed(1)}" height="${h - 1.5}" rx="10" fill="none" stroke="${p.outlineVariant}" stroke-width="1.5"/>`;
    fg = p.onSurfaceVariant;
  }
  const parts = [bg];
  if (ic) parts.push(renderIcon(ic, x + pad, y + (h - 18) / 2, 18, iconFill));
  parts.push(renderText(x + pad + iw + gap, y + h / 2 + size * 0.36, label, size, fg, 550));
  return { element: `<g class="pop" style="animation-delay:${delay.toFixed(2)}s">${parts.join('')}</g>`, width: w };
}

function eqBars(x: number, baseY: number, color: string, count = 5, maxH = 26, bw = 5, gap = 4): string {
  const heights = [0.55, 1, 0.4, 0.85, 0.65, 0.95, 0.5];
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const h = Math.round(maxH * heights[i % heights.length]);
    parts.push(`<rect class="eq" style="animation-delay:${(i * 0.13).toFixed(2)}s;animation-duration:${(0.85 + (i % 3) * 0.22).toFixed(2)}s" x="${x + i * (bw + gap)}" y="${baseY - h}" width="${bw}" height="${h}" rx="${bw / 2}" fill="${color}"/>`);
  }
  return parts.join('');
}

// 1. Hero. One accent, solid type, avatar in a plain arch frame.
// No marquee, rotating sticker, orbit rings, or sparkle — the name and
// the photo are the visual.
export function generateHeroSvg(profile: ProfileConfig, p: PaletteTheme): string {
  const h = 330;
  const b: string[] = [];
  b.push(`<defs><clipPath id="card"><rect width="${W}" height="${h}" rx="18"/></clipPath>` +
    `<clipPath id="ava"><path d="M618 276 V140 A85 85 0 0 1 788 140 V276 Z"/></clipPath></defs>`);
  b.push(cardBase(W, h, p, p.surfaceContainerLow));
  b.push('<g clip-path="url(#card)">');

  // avatar in an arch, offset frame behind it
  b.push(`<path d="M606 276 V140 A97 97 0 0 1 800 140 V276 Z" fill="${p.surfaceContainer}"/>`);
  const avatarUrl = profile.hero.avatarUrl || `https://github.com/${profile.login}.png?size=400`;
  b.push(`<g class="fade"><image href="${avatarUrl}" x="618" y="55" width="170" height="221" clip-path="url(#ava)" preserveAspectRatio="xMidYMid slice"/></g>`);
  b.push(`<path d="M618 276 V140 A85 85 0 0 1 788 140 V276" fill="none" stroke="${p.onSurface}" stroke-width="2"/>`);

  // text block
  const x = 44;
  b.push(`<circle cx="${x + 4}" cy="54" r="4" fill="${p.primary}"/>`);
  b.push(mono(x + 16, 59, `${profile.hero.greeting.toUpperCase()} — ${profile.login.toUpperCase()}`, 12, p.onSurfaceVariant, 'fade', 0.05));
  const name = profile.hero.name || profile.login;
  b.push(`<g class="rise" style="animation-delay:.12s">` +
    renderText(x - 2, 138, name, 62, p.onSurface, 800, '', null, 'start', ' letter-spacing="-1.2"') +
    renderText(x - 2 + textWidth(name, 62, 700) * 0.97, 138, '.', 62, p.primary, 800) + `</g>`);
  const subLines: string[] = [];
  for (const line of profile.hero.subtitle.split('\n')) subLines.push(...wrapText(line, 17, 520, 400, 2));
  subLines.slice(0, 2).forEach((line, i) => {
    b.push(renderText(x, 176 + i * 26, line, 17, p.onSurfaceVariant, 450, 'rise', 0.24 + i * 0.08));
  });
  let cx = x;
  profile.hero.chips.forEach((c, i) => {
    const { element, width } = renderChip(cx, 228, c.label, p, c.icon, 0.42 + i * 0.09, 34, 14, 'outlined');
    b.push(element);
    cx += width + 8;
  });

  // static meta line instead of a scrolling ticker
  b.push(`<rect x="44" y="292" width="${W - 88}" height="1.5" fill="${p.outlineVariant}"/>`);
  b.push(mono(44, 317, 'ANDROID · WEB · CLI · BOT LIBRARY · OPEN SOURCE', 11, p.onSurfaceVariant, 'fade', 0.55, 'start', 1.8));
  b.push(mono(W - 44, 317, 'INDONESIA', 11, p.onSurfaceVariant, 'fade', 0.55, 'end', 1.8));
  b.push('</g>');
  return wrapSvg(W, h, b.join(''), `${profile.hero.greeting} ${profile.hero.name || profile.login}`, profile.motion);
}

// 2. About. Plain rows with hairline dividers; one accent for every icon.
export function generateAboutSvg(profile: ProfileConfig, p: PaletteTheme): string {
  const items = profile.about.items;
  const rowH = 52;
  const top = 104;
  const h = top + rowH * items.length + 16;
  const b: string[] = [cardBase(W, h, p)];
  b.push(sectionHeader('01', 'Tentang', profile.about.title || 'About me', p, p.primary));
  items.forEach((item, i) => {
    const y = top + i * rowH;
    b.push(`<g class="rise" style="animation-delay:${(0.1 + i * 0.07).toFixed(2)}s">`);
    if (i > 0) b.push(`<rect x="44" y="${y}" width="${W - 88}" height="1" fill="${p.outlineVariant}" opacity=".6"/>`);
    b.push(`<rect x="44" y="${y + 10}" width="34" height="34" rx="10" fill="${p.surfaceContainer}"/>`);
    b.push(renderIcon(item.icon, 52, y + 18, 18, p.primary));
    b.push(renderText(96, y + rowH / 2 + 6, item.label, 16, p.onSurface, 500));
    b.push('</g>');
  });
  return wrapSvg(W, h, b.join(''), profile.about.title || 'About me', profile.motion);
}

// 3. Stack. Three plain lists. No pills, no trailing dots, no dot grid.
export function generateStackSvg(profile: ProfileConfig, p: PaletteTheme): string {
  const groups = profile.stack.groups;
  const maxItems = Math.max(...groups.map((g) => g.items.length), 1);
  const rowH = 40;
  const top = 148;
  const h = top + maxItems * rowH + 14;
  const b: string[] = [cardBase(W, h, p)];
  b.push(sectionHeader('02', 'Peralatan', profile.stack.title || 'Tech stack', p, p.primary));
  const colW = (W - 88 - (groups.length - 1) * 28) / groups.length;
  groups.forEach((group, gi) => {
    const x = 44 + gi * (colW + 28);
    b.push(`<g class="rise" style="animation-delay:${(0.08 + gi * 0.08).toFixed(2)}s">`);
    b.push(mono(x, 126, group.title.toUpperCase(), 11.5, p.onSurfaceVariant));
    b.push('</g>');
    group.items.forEach((item, i) => {
      const y = top + i * rowH;
      b.push(`<g class="rise" style="animation-delay:${(0.14 + gi * 0.08 + i * 0.04).toFixed(2)}s">`);
      if (i > 0) b.push(`<rect x="${x}" y="${y}" width="${colW}" height="1" fill="${p.outlineVariant}" opacity=".55"/>`);
      b.push(renderIcon(item.icon, x + 2, y + 11, 18, p.onSurfaceVariant));
      b.push(renderText(x + 32, y + 25, item.label, 15.5, p.onSurface, 550));
      b.push('</g>');
    });
  });
  return wrapSvg(W, h, b.join(''), profile.stack.title || 'Tech stack', profile.motion);
}

export function pickProjectIcon(pin: PinnedRepo): string {
  const hay = ` ${pin.name} ${pin.text} ${(pin.topics || []).join(' ')} `.toLowerCase().replace(/-/g, ' ');
  for (const [keys, name] of ICON_RULES) {
    if (keys.some((k) => hay.includes(k))) return name;
  }
  return LANG_ICONS[pin.language] || 'code';
}

function projectMotif(motif: string, accent: string, p: PaletteTheme, index: number): string {
  const soft = mix(accent, p.surfaceContainerLow, 0.55);
  switch (motif) {
    case 'vinyl':
      return `<g opacity=".95"><g class="spin-vinyl"><circle cx="356" cy="58" r="47" fill="#14181f" stroke="${p.outlineVariant}" stroke-width="1.5"/>` +
        `<circle cx="356" cy="58" r="38" fill="none" stroke="#f2efe9" stroke-width="1.4" opacity=".3"/>` +
        `<circle cx="356" cy="58" r="29" fill="none" stroke="#f2efe9" stroke-width="1.4" opacity=".18"/>` +
        `<circle cx="356" cy="58" r="16" fill="${accent}"/><circle cx="356" cy="58" r="4" fill="${p.surfaceContainerLow}"/>` +
        `<circle cx="356" cy="24" r="3" fill="#f2efe9" opacity=".85"/></g></g>`;
    case 'radar':
      return `<g fill="none" stroke="${accent}"><circle cx="360" cy="56" r="17" opacity=".75"/><circle cx="360" cy="56" r="33" opacity=".5"/><circle cx="360" cy="56" r="49" opacity=".3"/>` +
        `<path d="M311 56 H409 M360 7 V105" opacity=".25"/></g>` +
        `<path class="sweep" style="transform-origin:360px 56px" d="M360 56 L409 56 A49 49 0 0 0 395 21 Z" fill="${accent}" opacity=".28"/>` +
        `<circle cx="384" cy="38" r="4" fill="${accent}"/><circle class="pulse-dot" cx="384" cy="38" r="4" fill="${accent}"/>` +
        `<circle cx="338" cy="74" r="3" fill="${accent}" opacity=".8"/>`;
    case 'chat':
      return `<g class="floaty"><rect x="308" y="18" width="76" height="44" rx="16" fill="${mix(accent, p.surfaceContainerLow, 0.78)}"/>` +
        `<path d="M326 62 l-4 14 18 -12 Z" fill="${mix(accent, p.surfaceContainerLow, 0.78)}"/>` +
        [0, 1, 2].map((i) => `<circle class="typing" style="animation-delay:${i * 0.18}s" cx="${332 + i * 15}" cy="40" r="4.5" fill="${accent}"/>`).join('') + `</g>` +
        `<g class="floaty2" opacity=".85"><rect x="336" y="76" width="58" height="34" rx="14" fill="none" stroke="${accent}" stroke-width="2"/>` +
        `<path d="M348 93 h34" stroke="${accent}" stroke-width="3.5" stroke-linecap="round"/></g>`;
    case 'plane':
      return `<path class="dash" d="M286 96 C 330 30, 368 96, 402 34" fill="none" stroke="${accent}" stroke-width="2.5" stroke-dasharray="2 9" stroke-linecap="round" opacity=".8"/>` +
        `<g class="floaty"><path d="M366 30 L404 16 L388 52 L378 40 Z" fill="${accent}"/><path d="M378 40 L404 16" stroke="${p.surfaceContainerLow}" stroke-width="2"/></g>` +
        `<circle cx="292" cy="92" r="4" fill="${accent}"/><circle class="pulse-dot" cx="292" cy="92" r="4" fill="${accent}"/>`;
    case 'orbit':
      return `<g transform="rotate(-18 356 58)"><ellipse cx="356" cy="58" rx="56" ry="22" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="3 8" opacity=".7"/></g>` +
        `<path class="pop" d="M356 34 l6 16 16 6 -16 6 -6 16 -6 -16 -16 -6 16 -6 Z" fill="${accent}"/>` +
        `<g class="orbit" style="transform-origin:356px 58px"><circle cx="412" cy="58" r="5" fill="${accent}"/></g>` +
        `<circle cx="318" cy="96" r="3" fill="${soft}"/><circle cx="396" cy="102" r="2.5" fill="${soft}"/>`;
    case 'crescent':
      return `<path d="M382 14 A46 46 0 1 0 382 102 A36 36 0 1 1 382 14 Z" fill="${accent}" opacity=".9"/>` +
        `<path class="floaty" d="M392 34 l3.5 9 9 3.5 -9 3.5 -3.5 9 -3.5 -9 -9 -3.5 9 -3.5 Z" fill="${p.tertiary}"/>` +
        `<g fill="none" stroke="${accent}" opacity=".4"><path d="M316 92 l10 10 -10 10 -10 -10 Z"/><path d="M344 92 l10 10 -10 10 -10 -10 Z"/></g>`;
    case 'shield':
      return `<path class="floaty" d="M356 12 L398 28 V62 C398 88 380 104 356 114 C332 104 314 88 314 62 V28 Z" fill="${mix(accent, p.surfaceContainerLow, 0.82)}" stroke="${accent}" stroke-width="2.5"/>` +
        `<path class="dash" d="M334 62 l16 16 30 -34" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 7"/>` +
        `<circle cx="318" cy="26" r="3" fill="${accent}"/><circle class="pulse-dot" cx="318" cy="26" r="3" fill="${accent}"/>`;
    default:
      return `<path class="spin-rev" d="${generateShapePath(['cookie', 'clover', 'sunny', 'flower'][index % 4] as never, 362, 56, 42)}" fill="${mix(accent, p.surfaceContainerLow, 0.8)}"/>`;
  }
}

// 4. Project card. Motif stays as the card's character; the loud parts
// (colored side bar, giant outline number, duplicate language chip) go.
export function generateProjectCardSvg(pin: PinnedRepo, index: number, p: PaletteTheme, motion = true): string {
  const w = 412; const h = 240;
  const d0 = 0.07 * index;
  const { color: accent, motif } = accentFor(pin, index, p);
  const ic = pickProjectIcon(pin);
  const b: string[] = [];
  b.push(`<defs><clipPath id="pcard"><rect width="${w}" height="${h}" rx="18"/></clipPath></defs>`);
  b.push(`<rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="18" fill="${p.surfaceContainerLow}" stroke="${p.outlineVariant}" stroke-width="1.5"/>`);
  b.push('<g clip-path="url(#pcard)">');
  b.push(`<g opacity=".92">${projectMotif(motif, accent, p, index)}</g>`);
  b.push('</g>');
  b.push(`<g class="pop" style="animation-delay:${d0}s"><rect x="26" y="24" width="50" height="50" rx="14" fill="${mix(accent, p.surfaceContainerLow, 0.84)}"/>` +
    renderIcon(ic, 38, 36, 26, accent) + `</g>`);
  b.push(mono(92, 46, (pin.language || 'PROJECT').toUpperCase(), 11, accent, 'fade', d0 + 0.08));
  if (pin.fork) b.push(mono(92, 66, 'FORK', 11, p.onSurfaceVariant, 'fade', d0 + 0.12));
  b.push(renderText(26, 126, pin.name, 27, p.onSurface, 750, 'rise', d0 + 0.1, 'start', ' letter-spacing="-.4"'));
  const descLines = wrapText(pin.text || 'Belum ada deskripsi.', 15, w - 80, 400, 2);
  descLines.forEach((line, i) => {
    b.push(renderText(26, 154 + i * 22, line, 15, p.onSurfaceVariant, 450, 'rise', d0 + 0.18 + i * 0.06));
  });
  b.push(`<rect x="26" y="198" width="${w - 52}" height="1" fill="${p.outlineVariant}" opacity=".7"/>`);
  const tags = (pin.topics || []).slice(0, 2).join('  ·  ');
  if (tags) b.push(mono(26, 224, tags, 11, p.onSurfaceVariant, 'fade', d0 + 0.3, 'start', 0.6));
  if (pin.stars !== undefined && pin.stars !== null && pin.stars > 0) {
    const label = `${pin.stars}`;
    b.push(`<g class="fade" style="animation-delay:${(d0 + 0.36).toFixed(2)}s">` +
      renderIcon('star', w - 96, 207, 16, p.tertiary) +
      renderText(w - 74, 220, label, 13.5, p.onSurfaceVariant, 650) + `</g>`);
  }
  b.push(`<circle cx="${w - 42}" cy="216" r="16" fill="${p.surfaceContainer}"/>` + renderIcon('arrow_outward', w - 50, 208, 16, p.onSurfaceVariant));
  return wrapSvg(w, h, b.join(''), pin.name, motion);
}

// 5. Stats
export function generateStatsSvg(profile: ProfileConfig, stats: StatsData, p: PaletteTheme): string {
  const langs = stats.languages || [];
  const total = langs.reduce((acc, [, v]) => acc + v, 0) || 1;
  const legend: [number, number, string][] = [];
  let lxPos = 44; let row = 0;
  for (const [name, v] of langs) {
    const label = `${name} ${(100 * v / total).toFixed(1)}%`.replace('.0%', '%');
    const lw = 15 + textWidth(label, 13.5, 500) + 18;
    if (lxPos + lw > W - 44) { lxPos = 44; row += 1; }
    legend.push([lxPos, row, label]);
    lxPos += lw;
  }
  const h = 442 + row * 26;
  const b: string[] = [cardBase(W, h, p)];
  b.push(sectionHeader('03', 'GitHub', profile.stats.title || 'GitHub activity', p, p.primary));
  const tiles = [
    { ic: 'star', val: `${stats.stars}`, label: profile.stats.stars || 'Stars' },
    { ic: 'commit', val: `${stats.contributions}`, label: profile.stats.contributions || 'Contributions' },
    { ic: 'book_2', val: `${stats.repos}`, label: profile.stats.repos || 'Repos' },
    { ic: 'group', val: `${stats.followers}`, label: profile.stats.followers || 'Followers' },
  ];
  tiles.forEach((t, i) => {
    const tx = 44 + (i % 2) * 196;
    const ty = 116 + Math.floor(i / 2) * 108;
    const d = 0.1 + i * 0.09;
    b.push(`<g class="rise" style="animation-delay:${d.toFixed(2)}s">`);
    b.push(`<rect x="${tx}" y="${ty}" width="184" height="96" rx="16" fill="${p.surfaceContainer}"/>`);
    b.push(renderIcon(t.ic, tx + 18, ty + 16, 18, p.primary));
    b.push(mono(tx + 44, ty + 30, t.label.toUpperCase(), 11, p.onSurfaceVariant));
    b.push(renderText(tx + 18, ty + 76, t.val, 36, p.onSurface, 800));
    b.push('</g>');
  });
  // calendar
  const rx = 452;
  b.push(mono(rx, 128, (profile.stats.calendar || 'Last 3 weeks').toUpperCase(), 11.5, p.onSurfaceVariant, 'fade', 0.15));
  const gap = 6;
  const cw = (W - 44 - rx - gap * 6) / 7;
  const ch = 52;
  (profile.stats.weekdays || 'SMTWTFS').split('').forEach((letter, i) => {
    b.push(renderText(rx + i * (cw + gap) + cw / 2, 150, letter, 12, p.onSurfaceVariant, 600, 'fade', 0.2, 'middle'));
  });
  const base = p.surfaceContainerHighest;
  const levels = [base, mix(base, p.primary, 0.4), mix(base, p.primary, 0.65), mix(base, p.primary, 0.85), p.primary];
  let maxContrib = 1;
  stats.days.forEach((wk) => wk.forEach((d: never) => {
    if (!d) return;
    const val = typeof d === 'number' ? d : ((d as { c?: number }).c ?? 0);
    if (val > maxContrib) maxContrib = val;
  }));
  stats.days.forEach((wk, wi) => {
    wk.forEach((d: never, di) => {
      const cx = rx + di * (cw + gap);
      const cy = 162 + wi * (ch + 6);
      const delay = 0.22 + (wi + di) * 0.045;
      if (!d) {
        b.push(`<rect class="pop" style="animation-delay:${delay.toFixed(2)}s" x="${(cx + .75).toFixed(1)}" y="${cy + .75}" width="${(cw - 1.5).toFixed(1)}" height="${ch - 1.5}" rx="10" fill="none" stroke="${p.outlineVariant}" stroke-width="1.5" stroke-dasharray="4 4"/>`);
        return;
      }
      const day = d as { c: number; day: number; today: boolean };
      const lvl = day.c === 0 ? 0 : Math.min(4, Math.max(1, Math.round((4 * day.c) / maxContrib)));
      const fg = lvl >= 3 ? p.onPrimary : p.onSurfaceVariant;
      let cell = `<rect x="${cx.toFixed(1)}" y="${cy}" width="${cw.toFixed(1)}" height="${ch}" rx="10" fill="${levels[lvl]}"/>`;
      if (day.today) cell += `<rect x="${(cx - 2).toFixed(1)}" y="${cy - 2}" width="${(cw + 4).toFixed(1)}" height="${ch + 4}" rx="12" fill="none" stroke="${p.primary}" stroke-width="2"/>`;
      cell += renderText(cx + cw / 2, cy + ch / 2 + 5, String(day.day), 14, fg, 650, '', null, 'middle');
      b.push(`<g class="pop" style="animation-delay:${delay.toFixed(2)}s">${cell}</g>`);
    });
  });
  // languages
  if (profile.stats.showLanguages !== false && langs.length) {
    const ly = 362;
    b.push(mono(44, ly, (profile.stats.languages || 'Languages').toUpperCase(), 11.5, p.onSurfaceVariant, 'fade', 0.35));
    const colors = [p.primary, p.secondary, p.tertiary, mix(p.primary, p.surfaceContainerLow, 0.45), mix(p.secondary, p.surfaceContainerLow, 0.45), mix(p.tertiary, p.surfaceContainerLow, 0.45), p.outline, p.outlineVariant];
    const bw = W - 88;
    const gaps = 4 * (langs.length - 1);
    const widths = langs.map(([, v]) => Math.max(10, ((bw - gaps) * v) / total));
    const k = (bw - gaps) / (widths.reduce((a, c) => a + c, 0) || 1);
    let sx = 44;
    widths.forEach((sw, i) => {
      b.push(`<rect class="grow" style="animation-delay:${(0.45 + i * 0.09).toFixed(2)}s" x="${sx.toFixed(1)}" y="${ly + 14}" width="${(sw * k).toFixed(1)}" height="10" rx="5" fill="${colors[i % colors.length]}"/>`);
      sx += sw * k + 4;
    });
    legend.forEach(([lx, lrow, label], i) => {
      const ly2 = ly + 56 + lrow * 26;
      b.push(`<g class="fade" style="animation-delay:${(0.65 + i * 0.06).toFixed(2)}s"><circle cx="${lx + 5}" cy="${ly2 - 5}" r="5" fill="${colors[i % colors.length]}"/>` +
        renderText(lx + 15, ly2, label, 13.5, p.onSurfaceVariant, 550) + `</g>`);
    });
  }
  return wrapSvg(W, h, b.join(''), profile.stats.title || 'GitHub activity', profile.motion);
}

// 6. Streak. Current panel shows the last 7 days as dots (real data
// from the contribution calendar); longest panel a quiet progress track
// of current vs. longest. No eq bars, no dotted trail, no pulse rings.
export function generateStreakSvg(profile: ProfileConfig, stats: StatsData, p: PaletteTheme): string {
  const h = 196;
  const current = profile.streak.currentStreakCount ?? 0;
  const longest = profile.streak.longestStreakCount ?? 0;
  const b: string[] = [cardBase(W, h, p)];
  b.push(sectionHeader('04', 'Konsistensi', profile.streak.title || 'Streak', p, p.primary));
  const cardW = (W - 88 - 20) / 2;
  // current streak + last-7-days dots
  b.push(`<g class="rise" style="animation-delay:.12s"><rect x="44" y="104" width="${cardW}" height="72" rx="16" fill="${p.surfaceContainer}"/>`);
  b.push(renderIcon('bolt', 68, 128, 24, p.primary));
  b.push(renderText(108, 140, `${current} ${profile.streak.days || 'hari'}`, 27, p.onSurface, 800));
  b.push(renderText(108, 162, profile.streak.current || 'Current streak', 13.5, p.onSurfaceVariant, 550));
  const flat = (stats.days || []).flat().filter(Boolean) as unknown as { c: number; today: boolean }[];
  const week = flat.slice(-7);
  week.forEach((d, i) => {
    const cx = 44 + cardW - 118 + i * 16;
    const active = d.c > 0;
    b.push(`<circle cx="${cx}" cy="140" r="5" fill="${active ? p.primary : 'none'}" ${active ? '' : `stroke="${p.outline}" stroke-width="1.5"`}/>`);
  });
  b.push(mono(44 + cardW - 118, 162, '7 HARI TERAKHIR', 9.5, p.onSurfaceVariant, '', null, 'start', 1.2));
  b.push('</g>');
  // longest streak + progress track
  const x2 = 44 + cardW + 20;
  b.push(`<g class="rise" style="animation-delay:.22s"><rect x="${x2}" y="104" width="${cardW}" height="72" rx="16" fill="${p.surfaceContainer}"/>`);
  b.push(renderIcon('star', x2 + 24, 128, 24, p.tertiary));
  b.push(renderText(x2 + 64, 140, `${longest} ${profile.streak.days || 'hari'}`, 27, p.onSurface, 800));
  b.push(renderText(x2 + 64, 162, profile.streak.longest || 'Longest this year', 13.5, p.onSurfaceVariant, 550));
  const trackW = 110;
  const ratio = longest > 0 ? Math.min(1, current / longest) : 0;
  b.push(`<rect x="${x2 + cardW - 24 - trackW}" y="134" width="${trackW}" height="6" rx="3" fill="${p.surfaceContainerHighest}"/>`);
  b.push(`<rect class="grow" style="animation-delay:.4s" x="${x2 + cardW - 24 - trackW}" y="134" width="${Math.max(6, trackW * ratio).toFixed(1)}" height="6" rx="3" fill="${p.tertiary}"/>`);
  b.push(mono(x2 + cardW - 24 - trackW, 162, `${current}/${longest}`, 9.5, p.onSurfaceVariant, '', null, 'start', 1.2));
  b.push('</g>');
  return wrapSvg(W, h, b.join(''), profile.streak.title || 'Streak', profile.motion);
}

// 7. Divider. A hairline and one small diamond. Nothing travels.
export function generateWaveSvg(p: PaletteTheme, motion = true): string {
  const h = 28;
  const b: string[] = [];
  b.push(`<rect x="44" y="13" width="${W - 88}" height="1.5" fill="${p.outlineVariant}"/>`);
  b.push(`<path d="M420 6 l6 8 -6 8 -6 -8 Z" fill="${p.surfaceContainerLow}" stroke="${p.primary}" stroke-width="1.5"/>`);
  return wrapSvg(W, h, b.join(''), 'divider', motion);
}

// 8. Button
export function generateButtonSvg(label: string, ic: string, kind: 'filled' | 'tonal' | 'outlined', p: PaletteTheme, motion = true): string {
  const h = 54; const size = 16.5;
  const w = Math.round(26 * 2 + 21 + 9 + textWidth(label, size, 600) + 22);
  let bg: string; let fg: string;
  if (kind === 'filled') { bg = p.primary; fg = p.onPrimary; }
  else if (kind === 'tonal') { bg = p.secondaryContainer; fg = p.onSecondaryContainer; }
  else { bg = p.surfaceContainerLow; fg = p.onSurface; }
  const b: string[] = [`<g class="pop"><rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="14" fill="${bg}" ${kind === 'outlined' ? `stroke="${p.outlineVariant}" stroke-width="1.5"` : ''}/>`];
  b.push(renderIcon(ic, 24, (h - 21) / 2, 21, fg));
  b.push(renderText(24 + 21 + 9, h / 2 + 6, label, size, fg, 650));
  b.push(renderIcon('arrow_outward', w - 34, (h - 17) / 2, 17, fg));
  b.push('</g>');
  return wrapSvg(w, h, b.join(''), label, motion);
}

// 9. Social pill
export function generateSocialPillSvg(label: string, ic: string, p: PaletteTheme, motion = true): string {
  const h = 46; const size = 15;
  const w = Math.round(20 * 2 + 19 + 8 + textWidth(label, size, 600));
  const b: string[] = [`<g class="pop"><rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="14" fill="${p.surfaceContainerLow}" stroke="${p.outlineVariant}" stroke-width="1.5"/>`];
  b.push(renderIcon(ic, 18, (h - 19) / 2, 19, p.primary));
  b.push(renderText(18 + 19 + 8, h / 2 + 5.5, label, size, p.onSurface, 650));
  b.push('</g>');
  return wrapSvg(w, h, b.join(''), label, motion);
}

// 10. TimeSic showcase banner (always dark, like a player UI)
export function generateShowcaseSvg(p: PaletteTheme, motion = true): string {
  const w = 412; const h = 165;
  const ink = '#171410'; const paper = '#f0eae0'; const dim = '#a89e8f'; const teal = '#63b3a8';
  const b: string[] = [];
  b.push(`<defs><clipPath id="show"><rect width="${w}" height="${h}" rx="18"/></clipPath></defs>`);
  b.push(`<rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="18" fill="${ink}" stroke="${p.outlineVariant}" stroke-width="1.5"/>`);
  b.push('<g clip-path="url(#show)">');
  b.push(`<circle cx="392" cy="-10" r="70" fill="none" stroke="${teal}" stroke-width="2" opacity=".25"/>`);
  b.push(`<circle class="spin-rev" cx="392" cy="-10" r="48" fill="none" stroke="${teal}" stroke-width="2" stroke-dasharray="3 10" opacity=".4"/>`);
  // vinyl
  b.push(`<g class="spin-vinyl"><circle cx="76" cy="74" r="52" fill="#100e0c" stroke="#38312a" stroke-width="1.5"/>` +
    `<circle cx="76" cy="74" r="42" fill="none" stroke="${paper}" stroke-width="1.2" opacity=".18"/>` +
    `<circle cx="76" cy="74" r="33" fill="none" stroke="${paper}" stroke-width="1.2" opacity=".12"/>` +
    `<circle cx="76" cy="74" r="18" fill="${teal}"/><circle cx="76" cy="74" r="4.5" fill="${ink}"/>` +
    `<circle cx="76" cy="36" r="3" fill="${paper}" opacity=".85"/></g>`);
  b.push(`<circle cx="150" cy="34" r="4" fill="${teal}"/><circle class="pulse-dot" cx="150" cy="34" r="4" fill="${teal}"/>`);
  b.push(mono(162, 39, 'NOW PLAYING', 11, teal, 'fade', 0.1));
  b.push(renderText(148, 78, 'TimeSic', 38, paper, 800, 'rise', 0.15, 'start', ' letter-spacing="-.5"'));
  b.push(renderText(150, 102, 'Pemutar musik Android', 14.5, dim, 500, 'rise', 0.25));
  b.push(eqBars(330, 104, teal, 5, 34, 6, 5));
  // progress bar
  b.push(`<rect x="148" y="126" width="236" height="6" rx="3" fill="#332d26"/>`);
  b.push(`<rect class="progress" x="148" y="126" width="236" height="6" rx="3" fill="${teal}"/>`);
  b.push(mono(148, 150, '1:24', 10.5, dim, '', null, 'start', 1));
  b.push(mono(384, 150, '3:47', 10.5, dim, '', null, 'end', 1));
  b.push('</g>');
  return wrapSvg(w, h, b.join(''), 'TimeSic — pemutar musik Android', motion);
}

// 10b. evillimiter showcase banner (dark, pairs with the TimeSic one)
export function generateShowcaseEvilSvg(p: PaletteTheme, motion = true): string {
  const w = 412; const h = 165;
  const ink = '#171410'; const paper = '#f0eae0'; const dim = '#a89e8f'; const brick = '#dd7358';
  const b: string[] = [];
  b.push(`<defs><clipPath id="showevil"><rect width="${w}" height="${h}" rx="18"/></clipPath></defs>`);
  b.push(`<rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="18" fill="${ink}" stroke="${p.outlineVariant}" stroke-width="1.5"/>`);
  b.push('<g clip-path="url(#showevil)">');
  // radar
  b.push(`<g fill="none" stroke="${brick}"><circle cx="76" cy="78" r="18" opacity=".8"/><circle cx="76" cy="78" r="36" opacity=".5"/><circle cx="76" cy="78" r="54" opacity=".3"/>` +
    `<path d="M22 78 H130 M76 24 V132" opacity=".25"/></g>`);
  b.push(`<path class="sweep" style="transform-origin:76px 78px" d="M76 78 L130 78 A54 54 0 0 0 114 40 Z" fill="${brick}" opacity=".25"/>`);
  b.push(`<circle cx="102" cy="56" r="4" fill="${brick}"/><circle cx="52" cy="98" r="3" fill="${brick}" opacity=".8"/><circle cx="76" cy="78" r="3.5" fill="${brick}"/>`);
  b.push(mono(148, 39, 'NETWORK TOOL', 11, brick, 'fade', 0.1));
  b.push(renderText(148, 78, 'evillimiter', 38, paper, 800, 'rise', 0.15, 'start', ' letter-spacing="-.5"'));
  b.push(renderText(150, 102, 'Batasi bandwidth di jaringan lokal', 14.5, dim, 500, 'rise', 0.25));
  b.push(`<rect x="148" y="120" width="236" height="1.5" fill="#332d26"/>`);
  b.push(mono(148, 144, 'ARP · NDP · IPV4/IPV6', 10.5, dim, 'fade', 0.35, 'start', 1.4));
  b.push('</g>');
  return wrapSvg(w, h, b.join(''), 'evillimiter — batasi bandwidth di jaringan lokal', motion);
}

// 11. Projects section strip, so the card grid has a heading like
// every other section instead of appearing out of nowhere.
export function generateProjectsHeaderSvg(count: number, p: PaletteTheme, motion = true): string {
  const h = 58;
  const b: string[] = [];
  b.push(renderText(44, 36, 'Proyek pilihan', 25, p.onSurface, 750, 'rise', 0.05, 'start', ' letter-spacing="-.3"'));
  b.push(mono(W - 44, 34, `${count} REPO`, 11, p.onSurfaceVariant, 'fade', 0.15, 'end', 1.8));
  b.push(`<rect class="grow" style="animation-delay:.2s" x="44" y="50" width="${W - 88}" height="1.5" fill="${p.outlineVariant}"/>`);
  b.push(`<rect class="grow" style="animation-delay:.2s" x="44" y="49.25" width="44" height="3" rx="1.5" fill="${p.primary}"/>`);
  return wrapSvg(W, h, b.join(''), 'Proyek pilihan', motion);
}

// README markdown. Generated by expressive/scripts/generate.ts — edit
// profile.json / svgBuilder.ts instead of editing README.md by hand.
export function generateReadmeMarkdown(profile: ProfileConfig, pins: PinnedRepo[]): string {
  const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/^-+|-+$/g, '');
  const pic = (name: string, alt: string, width = '100%', height?: string) => {
    const hAttr = height ? ` height="${height}"` : '';
    return `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/expressive-v2/${name}-dark.svg"><img src="assets/expressive-v2/${name}-light.svg" width="${width}"${hAttr} alt="${escapeHtml(alt)}"></picture>`;
  };
  const socialsHtml = profile.socials.items
    .map((s, idx) => `<a href="${s.url}">${pic(`social-${idx + 1}`, s.label || s.icon.replace('brand:', ''), 'auto', '42')}</a>`)
    .join('&nbsp;&nbsp;');
  const cards = pins.map((pin) => `<a href="${pin.url}">${pic('project-' + slug(pin.name), `${pin.name} — ${pin.text}`, '49%')}</a>`);
  const rows: string[] = [];
  for (let i = 0; i < cards.length; i += 2) rows.push(cards.slice(i, i + 2).join('&nbsp;'));
  const buttonsHtml = profile.buttons.items
    .map((btn, idx) => `<a href="${btn.url}">${pic(`button-${idx + 1}`, btn.label, 'auto', '46')}</a>`)
    .join('&nbsp;&nbsp;');
  const timesic = pins.find((pin) => pin.name.toLowerCase() === 'timesic');
  const evil = pins.find((pin) => pin.name.toLowerCase() === 'evillimiter');
  const showcase = timesic && evil
    ? `<a href="${timesic.url}">${pic('showcase-timesic', 'TimeSic — pemutar musik Android', '49%')}</a>&nbsp;<a href="${evil.url}">${pic('showcase-evillimiter', 'evillimiter — batasi bandwidth di jaringan lokal', '49%')}</a>`
    : null;
  const blocks: string[] = [
    pic('hero', `${profile.hero.greeting} ${profile.hero.name || profile.login} — developer dari Indonesia`),
    socialsHtml,
    pic('about', profile.about.title || 'About me'),
    pic('stack', profile.stack.title || 'Tech stack'),
    pic('projects-header', 'Proyek pilihan'),
    ...rows,
    ...(showcase ? [showcase] : []),
    pic('stats', profile.stats.title || 'GitHub activity'),
    pic('streak', profile.streak.title || 'Streak'),
    pic('wave', ''),
    buttonsHtml,
  ];
  const textIndex = [
    '<details>',
    '<summary>Versi teks — proyek &amp; tautan</summary>',
    '',
    ...pins.map((pin) => `- [${pin.name}](${pin.url}) — ${pin.text}`),
    ...profile.socials.items.map((s) => `- [${s.label || s.icon.replace('brand:', '')}](${s.url})`),
    '',
    '</details>',
  ].join('\n');
  return '<!-- Generated by expressive/scripts/generate.ts. Edit expressive/profile.json instead. -->\n' +
    '<div align="center">\n\n' + blocks.join('\n\n') + '\n\n</div>\n\n' + textIndex + '\n';
}
