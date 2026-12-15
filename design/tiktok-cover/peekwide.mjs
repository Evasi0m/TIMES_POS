// TICK peeking over a ledge — wide TikTok cover (2.61:1), mesh gradient + depth.
import { tickSvg } from './tickLogo.mjs';
import fs from 'node:fs';

const W = +(process.env.W || 2610), H = +(process.env.H || 1000);
const CX = W / 2;

function tick(id, look = [-4, -16]) {
  let s = tickSvg({ size: 512, mood: 'happy', theme: 'orange', id });
  s = s.replace('<g class="face" transform="translate(-8 4)">', `<g class="face" transform="translate(${look[0]} ${look[1]})">`);
  const bx = look[0] * .8, by = look[1] * .6;
  s = s.replace('<g class="face"', `<defs><radialGradient id="blg${id}"><stop offset="0" stop-color="#ff6f8a" stop-opacity=".6"/><stop offset=".6" stop-color="#ff6f8a" stop-opacity=".25"/><stop offset="1" stop-color="#ff6f8a" stop-opacity="0"/></radialGradient></defs>
    <g class="blush"><ellipse cx="${166 + bx}" cy="${304 + by}" rx="44" ry="24" fill="url(#blg${id})"/><ellipse cx="${332 + bx}" cy="${304 + by}" rx="44" ry="24" fill="url(#blg${id})"/></g><g class="face"`);
  return s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
}
const spark = (x, y, s, c = '#ffb347', o = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -10Q1.2 -1.2 10 0Q1.2 1.2 0 10Q-1.2 1.2 -10 0Q-1.2 -1.2 0 -10Z" fill="${c}" opacity="${o}"/>`;
// bokeh: blur grows with "distance" from the focal plane
const bokeh = (x, y, r, c, o, blur) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}" ${blur ? `filter="url(#b${blur})"` : ''}/>`;

function dial(cx, cy, r, o) {
  let t = '';
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, big = i % 5 === 0, r1 = r - (big ? 32 : 15);
    t += `<line x1="${(cx + Math.sin(a) * r1).toFixed(1)}" y1="${(cy - Math.cos(a) * r1).toFixed(1)}" x2="${(cx + Math.sin(a) * r).toFixed(1)}" y2="${(cy - Math.cos(a) * r).toFixed(1)}" stroke="#ffffff" stroke-width="${big ? 9 : 4}" stroke-linecap="round"/>`;
  }
  // soft emboss: dark copy offset under a light copy
  return `<g opacity="${o}"><g transform="translate(1.5 3)" opacity=".28" filter="url(#b2)">${t.replaceAll('#ffffff', '#d9824a')}</g><g>${t}</g></g>`;
}
const mitt = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})">
  <ellipse cx="6" cy="34" rx="66" ry="16" fill="#9a3a00" opacity=".28" filter="url(#b6)"/>
  <ellipse cx="0" cy="0" rx="64" ry="44" fill="url(#mitt)"/>
  <ellipse cx="0" cy="0" rx="64" ry="44" fill="none" stroke="#7a1500" stroke-opacity=".3" stroke-width="3"/>
  <path d="M-20 -6v26M4 -8v28M28 -4v22" stroke="#7a1500" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="-22" cy="-20" rx="22" ry="9" fill="#fff" opacity=".4" transform="rotate(-12 -22 -20)"/></g>`;

// ledge geometry: back edge of the top surface, front edge, bottom
const LB = 640, LF = 712;
const SZ = 860, TX = CX - SZ / 2 - 16, TY = LB - SZ * .64;

const blurs = [2, 6, 10, 18, 30, 140].map(s => `<filter id="b${s}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`).join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>${blurs}
  <radialGradient id="mitt" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#ff8a3a"/><stop offset=".6" stop-color="#f05a10"/><stop offset="1" stop-color="#d63a00"/></radialGradient>
  <linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcfa6"/><stop offset="1" stop-color="#ffe2c6"/></linearGradient>
  <linearGradient id="front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffab6c"/><stop offset=".55" stop-color="#ff9450"/><stop offset="1" stop-color="#f77a36"/></linearGradient>
  <linearGradient id="frontSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c84a00" stop-opacity=".22"/><stop offset=".25" stop-color="#c84a00" stop-opacity="0"/><stop offset=".75" stop-color="#c84a00" stop-opacity="0"/><stop offset="1" stop-color="#c84a00" stop-opacity=".22"/></linearGradient>
  <linearGradient id="backShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8501a" stop-opacity=".38"/><stop offset="1" stop-color="#b8501a" stop-opacity="0"/></linearGradient>
  <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffaf2" stop-opacity=".95"/><stop offset="1" stop-color="#fffaf2" stop-opacity="0"/></radialGradient>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .35  0 0 0 0 .25  0 0 0 .9 0"/></filter>
  <clipPath id="above"><rect x="0" y="0" width="${W}" height="${LB + 1}"/></clipPath>
</defs>

<!-- mesh gradient wall -->
<rect width="${W}" height="${H}" fill="#ffeedd"/>
<g filter="url(#b140)">
  <ellipse cx="${W * .1}" cy="120" rx="620" ry="420" fill="#ffc49a" opacity=".9"/>
  <ellipse cx="${W * .3}" cy="560" rx="520" ry="380" fill="#ffe4b8" opacity=".9"/>
  <ellipse cx="${W * .5}" cy="300" rx="560" ry="380" fill="#fff8ee"/>
  <ellipse cx="${W * .72}" cy="80" rx="600" ry="360" fill="#ffcbd6" opacity=".85"/>
  <ellipse cx="${W * .93}" cy="520" rx="560" ry="420" fill="#ffd2ae" opacity=".9"/>
  <ellipse cx="${W * .86}" cy="200" rx="300" ry="260" fill="#f6d3ef" opacity=".55"/>
  <ellipse cx="${W * .16}" cy="640" rx="420" ry="220" fill="#ffb98c" opacity=".55"/>
</g>
<rect width="${W}" height="${H}" filter="url(#grain)" opacity=".05"/>

<!-- far depth: blurred bokeh -->
${bokeh(W * .08, 260, 70, '#fff', .35, 18)}${bokeh(W * .21, 130, 34, '#ffb37a', .35, 10)}${bokeh(W * .33, 420, 22, '#ff9ab0', .4, 6)}
${bokeh(W * .66, 470, 26, '#ffb37a', .4, 6)}${bokeh(W * .8, 330, 54, '#fff', .4, 18)}${bokeh(W * .93, 150, 30, '#ff9ab0', .35, 10)}
${bokeh(W * .38, 120, 12, '#ff7d27', .35)}${bokeh(W * .64, 160, 9, '#ff7d27', .3)}

<!-- halo + dial behind the head -->
<ellipse cx="${CX}" cy="${LB - 230}" rx="520" ry="420" fill="url(#glow)"/>
${dial(CX, LB - 250, 330, .9)}

<!-- wall shadow cast by TICK (light from upper-left) -->
<g clip-path="url(#above)"><ellipse cx="${CX + 70}" cy="${LB - 150}" rx="370" ry="250" fill="#a04a14" opacity=".16" filter="url(#b30)"/></g>

<!-- TICK, only the part above the ledge -->
<g clip-path="url(#above)">
  <svg x="${TX}" y="${TY}" width="${SZ}" height="${SZ}" viewBox="0 0 512 512" overflow="visible" transform="rotate(-6 ${CX} ${LB})">${tick('w')}</svg>
</g>

<!-- sparkles at mid depth -->
${spark(CX - 470, 300, 2.6)}${spark(CX + 440, 230, 1.5)}${spark(CX + 520, 470, 2.1)}${spark(CX - 380, 520, 1.2, '#ff9ab0')}${spark(CX - 900, 380, 1.4, '#ffb347', .8)}${spark(CX + 930, 300, 1.6, '#ffb347', .8)}

<!-- ledge: top surface -->
<path d="M-10 ${LB} H${W + 10} V${LF} H-10Z" fill="url(#top)"/>
<rect x="-10" y="${LB}" width="${W + 20}" height="${(LF - LB) * .7}" fill="url(#backShade)"/>
<ellipse cx="${CX + 10}" cy="${LB + 8}" rx="400" ry="20" fill="#8e3200" opacity=".3" filter="url(#b10)"/>
<!-- front face -->
<rect x="-10" y="${LF}" width="${W + 20}" height="${H - LF + 10}" fill="url(#front)"/>
<rect x="-10" y="${LF}" width="${W + 20}" height="${H - LF + 10}" fill="url(#frontSide)"/>
<g filter="url(#b140)" opacity=".55"><ellipse cx="${W * .3}" cy="${H}" rx="600" ry="160" fill="#ffc08a"/><ellipse cx="${W * .78}" cy="${LF + 120}" rx="520" ry="120" fill="#ff8f6a"/></g>
<rect x="-10" y="${LF}" width="${W + 20}" height="5" fill="#fff" opacity=".55"/>
<rect x="-10" y="${LF + 5}" width="${W + 20}" height="26" fill="#c84a00" opacity=".1" filter="url(#b6)"/>
${Array.from({ length: 3 }, (_, r) => Array.from({ length: 30 }, (_, c) => `<circle cx="${50 + c * 90 + (r % 2) * 45}" cy="${LF + 80 + r * 80}" r="5" fill="#fff" opacity=".18"/>`).join('')).join('')}
<rect width="${W}" height="${H}" filter="url(#grain)" opacity=".035"/>

<!-- hands over the front edge -->
${mitt(CX - 236, LF - 18, -8)}${mitt(CX + 218, LF - 22, 10)}

<!-- near depth: big soft foreground bokeh -->
${bokeh(70, 930, 120, '#fff', .2, 30)}${bokeh(W - 120, 960, 150, '#ffd0a0', .3, 30)}
</svg>`;

fs.writeFileSync('peekwide.svg', svg);
fs.writeFileSync('peekwide.html', `<!doctype html><html><body style="margin:0">${svg}</body></html>`);
console.log('ok', W, H);
