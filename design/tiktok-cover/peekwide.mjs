// TICK peeking over a low wall — TikTok cover 2.61:1.
// One key light from the upper-left (matches the highlight baked into the TICK art);
// every shadow falls down-right. Palette kept to warm cream / apricot / soft rose.
import { tickSvg } from './tickLogo.mjs';
import fs from 'node:fs';

const W = 2610, H = 1000, CX = W / 2;
// Safe zone measured from the live TikTok profile (iPhone, banner shown 1184x453):
// Dynamic Island ends at y≈326, side buttons span x<540 / x>1770, the name starts at y≈771.
const LW = 680;              // top edge of the wall
const SZ = 590, K = SZ / 512; // TICK size on the page
const F = SZ / 930;           // scale for props tuned at the original size
const TX = CX - SZ / 2, TY = LW - SZ * .655;
const ROT = -4;               // head tilt, pivot on the wall line
const LOOK = [-4, -12];

// same rounded octagon as tickLogo.js (needed for the occlusion shading mask)
function oct(i = 0, r = 54) {
  const x0 = 68 + i, y0 = 72 + i, x1 = 444 - i, y1 = 448 - i, c = 96 - i * .42;
  const P = [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]];
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  let d = '';
  P.forEach((pt, k) => {
    const prev = P[(k + 7) % 8], next = P[(k + 1) % 8];
    const lp = Math.hypot(pt[0] - prev[0], pt[1] - prev[1]), ln = Math.hypot(next[0] - pt[0], next[1] - pt[1]);
    const a = lerp(pt, prev, r / lp), b = lerp(pt, next, r / ln);
    d += (k ? 'L' : 'M') + a.map(n => n.toFixed(1)).join(' ') + 'Q' + pt.join(' ') + ' ' + b.map(n => n.toFixed(1)).join(' ');
  });
  return d + 'Z';
}

function tickInner(id) {
  let s = tickSvg({ size: 512, mood: 'happy', theme: 'orange', id });
  s = s.replace('<g class="face" transform="translate(-8 4)">', `<g class="face" transform="translate(${LOOK[0]} ${LOOK[1]})">`);
  const bx = LOOK[0] * .8, by = LOOK[1] * .6;
  s = s.replace('<g class="face"', `<defs><radialGradient id="blg${id}"><stop offset="0" stop-color="#ff7b8c" stop-opacity=".55"/><stop offset=".55" stop-color="#ff7b8c" stop-opacity=".22"/><stop offset="1" stop-color="#ff7b8c" stop-opacity="0"/></radialGradient></defs>
    <path d="${oct()}" fill="url(#ao)"/><g class="blush"><ellipse cx="${166 + bx}" cy="${302 + by}" rx="42" ry="22" fill="url(#blg${id})"/><ellipse cx="${334 + bx}" cy="${302 + by}" rx="42" ry="22" fill="url(#blg${id})"/></g><g class="face"`);
  return s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
}

// local wall line inside TICK coords (for the occlusion gradient)
const LWl = (LW - TY) / K;

// ---------- hand gripping the wall edge ----------
// Origin = point on the wall's front edge. One soft mitten, no fingers:
// the top rests on the cap (y<0), the front curls over the edge and presses
// onto the wall face (y>0), so it is widest right at the bend.
const HAND = 'M-66 6C-68 -22 -42 -44 0 -44C42 -44 68 -22 66 6C64 26 44 40 0 40C-44 40 -64 26 -66 6Z';
function hand(x, rot, flip = 1) {
  return `<g transform="translate(${x} ${LW}) rotate(${rot}) scale(${flip * 1.12 * F} ${1.12 * F})">
    <!-- contact shadow on the wall face, cast down-right -->
    <ellipse cx="9" cy="40" rx="54" ry="9" fill="#9a4a1c" opacity=".34" filter="url(#b5)"/>
    <ellipse cx="${12 * flip}" cy="30" rx="64" ry="22" fill="#9a4a1c" opacity=".16" filter="url(#b14)"/>
    <path d="${HAND}" fill="url(#handV)"/>
    <path d="${HAND}" fill="url(#handH${flip > 0 ? 'L' : 'R'})"/>
    <!-- the bend over the edge catches the light -->
    <path d="M-56 0Q0 -9 56 0" stroke="#fff" stroke-opacity=".42" stroke-width="6" fill="none" stroke-linecap="round" filter="url(#b2)"/>
    <!-- underside pressed onto the wall: soft core shadow -->
    <path d="M-52 22Q0 40 52 22" stroke="#7a1c00" stroke-opacity=".22" stroke-width="8" fill="none" stroke-linecap="round" filter="url(#b5)"/>
    <ellipse cx="-24" cy="-28" rx="20" ry="7" fill="#fff" opacity=".45" transform="rotate(-10 -24 -28)"/>
    <path d="${HAND}" fill="none" stroke="#7a1500" stroke-opacity=".22" stroke-width="1.6"/>
  </g>`;
}

const blurs = [2, 5, 14, 24, 40, 70, 160].map(s => `<filter id="b${s}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${s}"/></filter>`).join('');

const sparkle = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}">
  <circle r="9" fill="#fff" opacity=".5" filter="url(#b5)"/>
  <path d="M0 -12Q1.3 -1.3 12 0Q1.3 1.3 0 12Q-1.3 1.3 -12 0Q-1.3 -1.3 0 -12Z" fill="#fffaf2"/></g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>${blurs}
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/>
    <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .2  0 0 0 1 0"/></filter>
  <filter id="plaster" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="3" seed="4"/>
    <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .38  0 0 0 0 .25  0 0 0 1.2 -.35"/></filter>

  <!-- hand: vertical light falloff (lit back of hand, darker fingertips) -->
  <linearGradient id="handV" gradientUnits="userSpaceOnUse" x1="0" y1="-44" x2="0" y2="40">
    <stop offset="0" stop-color="#ff9d55"/><stop offset=".42" stop-color="#ff7f30"/>
    <stop offset=".52" stop-color="#f46a1c"/><stop offset="1" stop-color="#cf4300"/></linearGradient>
  <!-- hand: horizontal key-light (left) vs shadow side (right); mirrored for the right hand -->
  <linearGradient id="handHL" gradientUnits="userSpaceOnUse" x1="-66" y1="0" x2="66" y2="0">
    <stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".7" stop-color="#7a1c00" stop-opacity="0"/><stop offset="1" stop-color="#7a1c00" stop-opacity=".22"/></linearGradient>
  <linearGradient id="handHR" gradientUnits="userSpaceOnUse" x1="66" y1="0" x2="-66" y2="0">
    <stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".7" stop-color="#7a1c00" stop-opacity="0"/><stop offset="1" stop-color="#7a1c00" stop-opacity=".22"/></linearGradient>

  <!-- wall -->
  <linearGradient id="wallFace" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f6e5d3"/><stop offset=".5" stop-color="#f0d9c3"/><stop offset="1" stop-color="#e7c9ad"/></linearGradient>
  <linearGradient id="wallLight" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/>
    <stop offset="1" stop-color="#8a4a20" stop-opacity=".08"/></linearGradient>
  <linearGradient id="nose" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#e9cfb6"/><stop offset=".18" stop-color="#fffaf4"/><stop offset=".45" stop-color="#fff4e8"/>
    <stop offset="1" stop-color="#f3dfcb"/></linearGradient>

  <!-- TICK sinks into shadow where it meets the wall -->
  <linearGradient id="ao" gradientUnits="userSpaceOnUse" x1="0" y1="${(LWl - 120).toFixed(1)}" x2="0" y2="${LWl.toFixed(1)}">
    <stop offset="0" stop-color="#6a1600" stop-opacity="0"/><stop offset="1" stop-color="#6a1600" stop-opacity=".4"/></linearGradient>

  <!-- light shaft from the upper-left -->
  <linearGradient id="shaft" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fffaf2" stop-opacity=".75"/><stop offset="1" stop-color="#fffaf2" stop-opacity="0"/></linearGradient>

  <clipPath id="above"><rect x="0" y="0" width="${W}" height="${LW + 2}"/></clipPath>
</defs>

<!-- ===== backdrop: soft warm mesh, brighter toward the light ===== -->
<rect width="${W}" height="${H}" fill="#f9e2cf"/>
<g filter="url(#b160)">
  <ellipse cx="${W * .16}" cy="-60" rx="760" ry="460" fill="#fff6ec"/>
  <ellipse cx="${W * .02}" cy="700" rx="560" ry="380" fill="#f6caa7" opacity=".85"/>
  <ellipse cx="${W * .5}" cy="200" rx="620" ry="360" fill="#fdebd6"/>
  <ellipse cx="${W * .82}" cy="140" rx="640" ry="380" fill="#f8d4c8" opacity=".9"/>
  <ellipse cx="${W * 1.02}" cy="720" rx="620" ry="420" fill="#f1c0a2" opacity=".85"/>
</g>
<!-- light shaft -->
<path d="M${W * .02} -40 L${W * .24} -40 L${W * .62} ${LW} L${W * .3} ${LW} Z" fill="url(#shaft)" opacity=".38" filter="url(#b70)"/>
<rect width="${W}" height="${H}" filter="url(#grain)" opacity=".045"/>

<!-- ===== TICK's soft shadow on the backdrop (down-right) ===== -->
<g clip-path="url(#above)" opacity=".2">
  <g transform="translate(${64 * F} ${34 * F}) rotate(${ROT} ${CX} ${LW}) translate(${TX} ${TY}) scale(${K})">
    <path d="${oct()}" fill="#9a4a20" filter="url(#b24)"/></g>
</g>

<!-- ===== TICK ===== -->
<g clip-path="url(#above)">
  <g transform="rotate(${ROT} ${CX} ${LW}) translate(${TX} ${TY}) scale(${K})">
    ${tickInner('w')}
  </g>
</g>

<!-- two quiet sparkles on the lit side -->
${sparkle(CX - 330, 470, 1.3, .95)}${sparkle(CX - 282, 408, .7, .8)}

<!-- ===== low wall ===== -->
<rect x="0" y="${LW}" width="${W}" height="${H - LW}" fill="url(#wallFace)"/>
<rect x="0" y="${LW}" width="${W}" height="${H - LW}" filter="url(#plaster)" opacity=".1"/>
<rect x="0" y="${LW}" width="${W}" height="${H - LW}" fill="url(#wallLight)"/>
<!-- bullnose cap: thin rounded top edge catching the light -->
<rect x="0" y="${LW - 6}" width="${W}" height="30" fill="url(#nose)"/>
<rect x="0" y="${LW - 6}" width="${W}" height="1.6" fill="#c89a76" opacity=".55"/>
<rect x="0" y="${LW + 24}" width="${W}" height="10" fill="#b77a4e" opacity=".14" filter="url(#b5)"/>
<!-- floor bounce at the very bottom -->
<rect x="0" y="${H - 50}" width="${W}" height="50" fill="#d9ad88" opacity=".22" filter="url(#b24)"/>
<rect x="0" y="${LW}" width="${W}" height="${H - LW}" filter="url(#grain)" opacity=".035"/>

<!-- ===== hands (in front of the body, gripping the edge) ===== -->
${hand(CX - 232 * F, -3, 1)}${hand(CX + 212 * F, 4, -1)}
</svg>`;

fs.writeFileSync('peekwide2.svg', svg);
fs.writeFileSync('peekwide2.html', `<!doctype html><html><body style="margin:0">${svg}</body></html>`);
console.log('ok');
