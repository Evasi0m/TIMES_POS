// TICK peek covers, 1080x1920. Writes peek-<variant>.html; render with shotsvg.mjs.
import { tickSvg } from './tickLogo.mjs';
import fs from 'node:fs';

const W = 1080, H = 1920;
// inner TICK art (viewBox 0 0 512 512), eyes nudged to "look"
function tick(id, look = [-8, 4], mood = 'happy') {
  let s = tickSvg({ size: 512, mood, theme: 'orange', id });
  s = s.replace('<g class="face" transform="translate(-8 4)">', `<g class="face" transform="translate(${look[0]} ${look[1]})">`);
  // blush cheeks inside face group
  const bx = look[0] * .8, by = look[1] * .6;
  s = s.replace('<g class="face"', `<defs><radialGradient id="blg${id}"><stop offset="0" stop-color="#ff6f8a" stop-opacity=".6"/><stop offset=".6" stop-color="#ff6f8a" stop-opacity=".25"/><stop offset="1" stop-color="#ff6f8a" stop-opacity="0"/></radialGradient></defs>
    <g class="blush"><ellipse cx="${166 + bx}" cy="${304 + by}" rx="44" ry="24" fill="url(#blg${id})"/><ellipse cx="${332 + bx}" cy="${304 + by}" rx="44" ry="24" fill="url(#blg${id})"/></g><g class="face"`);
  return s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
}
const nest = (inner, x, y, size, extra = '') =>
  `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 512 512" overflow="visible" ${extra}>${inner}</svg>`;

const spark = (x, y, s, c = '#ffb347', o = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -10Q1.2 -1.2 10 0Q1.2 1.2 0 10Q-1.2 1.2 -10 0Q-1.2 -1.2 0 -10Z" fill="${c}" opacity="${o}"/>`;
const dot = (x, y, r, c, o = .5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}"/>`;

const defs = `<defs>
  <radialGradient id="bg" cx=".5" cy=".42" r=".8"><stop offset="0" stop-color="#fffaf3"/><stop offset=".6" stop-color="#fff2e4"/><stop offset="1" stop-color="#ffe4cc"/></radialGradient>
  <linearGradient id="ledge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc08f"/><stop offset=".08" stop-color="#ffab6e"/><stop offset="1" stop-color="#ff9450"/></linearGradient>
  <radialGradient id="mitt" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#ff8a3a"/><stop offset=".6" stop-color="#f05a10"/><stop offset="1" stop-color="#d63a00"/></radialGradient>
  <radialGradient id="peekShadow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#8e2800" stop-opacity=".22"/><stop offset="1" stop-color="#8e2800" stop-opacity="0"/></radialGradient>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
</defs>`;

// faint clock dial behind — "TICK" is a watch
function dial(cx, cy, r, o = .5) {
  let t = '';
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, big = i % 5 === 0;
    const r1 = r - (big ? 34 : 16), r2 = r;
    t += `<line x1="${cx + Math.sin(a) * r1}" y1="${cy - Math.cos(a) * r1}" x2="${cx + Math.sin(a) * r2}" y2="${cy - Math.cos(a) * r2}" stroke="#ffb37a" stroke-width="${big ? 9 : 4}" stroke-linecap="round"/>`;
  }
  return `<g opacity="${o}">${t}</g>`;
}
const mitt = (x, y, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})">
  <ellipse cx="0" cy="0" rx="64" ry="44" fill="url(#mitt)"/>
  <ellipse cx="0" cy="0" rx="64" ry="44" fill="none" stroke="#7a1500" stroke-opacity=".3" stroke-width="3"/>
  <path d="M-20 -6v26M4 -8v28M28 -4v22" stroke="#7a1500" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="-22" cy="-20" rx="22" ry="9" fill="#fff" opacity=".35" transform="rotate(-12 -22 -20)"/></g>`;

const variants = {
  // A: rises from behind a ledge, little hands on top, looking up
  ledge: () => {
    const ly = 1280, sz = 980, tx = (W - sz) / 2 - 18, ty = ly - sz * .67;
    return `<rect width="${W}" height="${H}" fill="url(#bg)"/>
      ${dial(540, 640, 330, .55)}
      ${dot(170, 300, 26, '#ffd0d8', .7)}${dot(905, 420, 16, '#ffb37a', .6)}${dot(130, 980, 12, '#ff9ab0', .6)}${dot(960, 1080, 22, '#ffd9b8', .9)}${dot(820, 230, 9, '#ff7d27', .45)}
      ${spark(250, 560, 2.4)}${spark(860, 700, 1.6)}${spark(300, 800, 1.1, '#ff9ab0')}${spark(800, 520, 1, '#ffb347', .8)}
      <ellipse cx="540" cy="${ly - 8}" rx="420" ry="40" fill="url(#peekShadow)"/>
      ${nest(tick('a', [-4, -16]), tx, ty, sz, `transform="rotate(-6 540 ${ly})"`)}
      <rect x="-20" y="${ly}" width="${W + 40}" height="${H - ly + 20}" fill="url(#ledge)"/>
      <rect x="-20" y="${ly}" width="${W + 40}" height="14" fill="#fff" opacity=".35"/>
      <rect x="-20" y="${ly + 14}" width="${W + 40}" height="10" fill="#c84a00" opacity=".12"/>
      ${mitt(300, ly + 10, -8)}${mitt(760, ly + 6, 10)}
      ${Array.from({length:7},(_,r)=>Array.from({length:9},(_,c)=>dot(60+c*120+(r%2)*60, ly+120+r*90, 6, '#fff', .16))).flat().join('')}`;
  },
  // B: peeks in from the right edge, tilted, eyes looking left; dial behind
  side: () => {
    const sz = 1240;
    return `<rect width="${W}" height="${H}" fill="url(#bg)"/>
      ${dial(400, 900, 360, .5)}
      ${dot(180, 360, 30, '#ffd0d8', .7)}${dot(300, 1460, 18, '#ffb37a', .6)}${dot(120, 1180, 12, '#ff9ab0', .6)}${dot(620, 1560, 24, '#ffd9b8', .9)}${dot(560, 300, 10, '#ff7d27', .45)}
      ${spark(230, 700, 2.4)}${spark(560, 640, 1.4, '#ff9ab0')}${spark(330, 1180, 1.6)}
      <g filter="url(#soft)" opacity=".7"><ellipse cx="${W - 20}" cy="1000" rx="120" ry="430" fill="#c84a00" opacity=".18"/></g>
      ${nest(tick('b', [-34, -6]), W - sz * .5, 960 - sz * .52, sz, `transform="rotate(-10 ${W} 960)"`)}`;
  },
  // C: hangs upside-down from the top edge, peeking down
  hang: () => {
    const sz = 1000, cx = 560;
    return `<rect width="${W}" height="${H}" fill="url(#bg)"/>
      ${dial(540, 1180, 340, .5)}
      ${dot(170, 1500, 26, '#ffd0d8', .7)}${dot(905, 1380, 16, '#ffb37a', .6)}${dot(140, 1000, 12, '#ff9ab0', .6)}${dot(900, 1680, 22, '#ffd9b8', .9)}
      ${spark(250, 1260, 2.2)}${spark(850, 1100, 1.5)}${spark(330, 980, 1.1, '#ff9ab0')}
      <g transform="translate(${cx} 560) rotate(172) translate(${-cx} -560)">${nest(tick('c', [-6, 16]), cx - sz / 2, 560 - sz * .22, sz)}</g>`;
  },
};

for (const [name, fn] of Object.entries(variants)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}${fn()}</svg>`;
  fs.writeFileSync(`peek-${name}.svg`, svg);
  fs.writeFileSync(`peek-${name}.html`, `<!doctype html><html><body style="margin:0">${svg}</body></html>`);
}
console.log('ok');
