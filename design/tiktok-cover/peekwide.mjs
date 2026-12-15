// TICK peeking over a low wall — TikTok cover 2.61:1, one file per body colour.
// One key light from the upper-left (matches the highlight baked into the TICK art);
// every shadow falls down-right. Each theme keeps the backdrop, wall and hands
// in one family of colours so the mascot stays the only strong note.
//   node peekwide3.mjs            -> peek-orange.html, peek-white.html, peek-black.html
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
const LWl = (LW - TY) / K;    // wall line inside TICK coords (occlusion gradient)

const THEMES = {
  // warm cream / apricot / soft rose
  orange: { tick: 'orange',
    blush: '#ff7b8c', blushO: .55,
    hand: ['#ff9d55', '#ff7f30', '#f46a1c', '#cf4300'], handDark: '#7a1c00', handEdge: '#7a1500', handHi: .45, handBend: .42,
    contact: '#9a4a1c', ao: '#6a1600', aoO: .4, cast: '#9a4a20', castO: .2,
    grain: [.45, .3, .2], plaster: [.55, .38, .25],
    wall: ['#f6e5d3', '#f0d9c3', '#e7c9ad'], wallDark: '#8a4a20',
    nose: ['#e9cfb6', '#fffaf4', '#fff4e8', '#f3dfcb'], noseLine: '#c89a76', underNose: '#b77a4e', floor: '#d9ad88',
    shaft: '#fffaf2', shaftO: .38,
    bg: '#f9e2cf', mesh: [['#fff6ec', 1], ['#f6caa7', .85], ['#fdebd6', 1], ['#f8d4c8', .9], ['#f1c0a2', .85]],
    spark: '#fffaf2', sparkGlow: '#ffffff',
  },
  // white body on a deep-orange set: mid-orange mesh behind, burnt-orange wall,
  // warm bounce light on the white hands
  white: { tick: 'white', wallLit: .22, wallLitC: '#ffc48a', wallShade: .14,
    blush: '#ff8fa3', blushO: .55,
    hand: ['#ffffff', '#fdf8f4', '#f8eee6', '#e9cfbd'], handDark: '#8a4a26', handEdge: '#9a6a50', handHi: .7, handBend: .6,
    contact: '#6a2400', ao: '#8a4a26', aoO: .3, cast: '#8a3400', castO: .3,
    grain: [.5, .25, .1], plaster: [.55, .25, .08],
    wall: ['#ef7530', '#e66524', '#d65716'], wallDark: '#6a2400',
    nose: ['#c24e14', '#ffb27a', '#ff9958', '#ec6f2c'], noseLine: '#a3400c', underNose: '#6a2400', floor: '#a8400a',
    shaft: '#fff1de', shaftO: .4,
    bg: '#ff9d58', mesh: [['#ffd3a6', 1], ['#ff8a45', .85], ['#ffa864', 1], ['#ff9478', .8], ['#f47a35', .85]],
    spark: '#ffffff', sparkGlow: '#fff3e0',
  },
  // black body on a light tangerine set: apricot mesh, burnt-orange wall
  black: { tick: 'black', wallLit: .22, wallLitC: '#ffc48a', wallShade: .14,
    blush: '#ffa3b5', blushO: .55,
    hand: ['#5c5c60', '#3c3c40', '#2e2e31', '#151516'], handDark: '#000000', handEdge: '#000000', handHi: .28, handBend: .3,
    contact: '#5a1e00', ao: '#000000', aoO: .42, cast: '#7a2a00', castO: .26,
    grain: [.5, .27, .12], plaster: [.55, .27, .1],
    wall: ['#f07a36', '#e66a28', '#d85c1a'], wallDark: '#6a2400',
    nose: ['#c65418', '#ffc08e', '#ffa86c', '#ee7634'], noseLine: '#a8440f', underNose: '#6a2400', floor: '#ac440c',
    shaft: '#fff6ea', shaftO: .42,
    bg: '#ffb878', mesh: [['#ffe2c2', 1], ['#ffa05a', .85], ['#ffc48a', 1], ['#ffb08a', .8], ['#ff9548', .85]],
    spark: '#ffffff', sparkGlow: '#fff3e0',
  },
  // (earlier variants, kept for reference)
  // white body on a cool morning mist, slate-blue wall so the white hands read
  whiteMist: { tick: 'white',
    blush: '#ff8fa3', blushO: .5,
    hand: ['#ffffff', '#f7f5f2', '#eeeae5', '#cfc8c0'], handDark: '#5a524b', handEdge: '#8a8078', handHi: .7, handBend: .6,
    contact: '#3d4f60', ao: '#4a423b', aoO: .26, cast: '#3d4f60', castO: .24,
    grain: [.3, .36, .42], plaster: [.32, .4, .48],
    wall: ['#c9d5df', '#bccad6', '#aebdcb'], wallDark: '#2f4050',
    nose: ['#9fb1c0', '#eef3f7', '#dfe7ee', '#c3d0db'], noseLine: '#7f92a3', underNose: '#53687c', floor: '#8a9db0',
    shaft: '#ffffff', shaftO: .45,
    bg: '#d9e3eb', mesh: [['#f3f7fb', 1], ['#c3d3e0', .85], ['#dfe8f0', 1], ['#d8d8ec', .85], ['#bfcfdc', .85]],
    spark: '#ffffff', sparkGlow: '#ffffff',
  },
  // black body on warm stone; the only colour is the brand-orange sparkle
  blackStone: { tick: 'black',
    blush: '#ffa3b5', blushO: .55,
    hand: ['#5c5c60', '#3c3c40', '#2e2e31', '#151516'], handDark: '#000000', handEdge: '#000000', handHi: .28, handBend: .3,
    contact: '#2b241e', ao: '#000000', aoO: .42, cast: '#3a2f26', castO: .24,
    grain: [.4, .34, .28], plaster: [.45, .4, .34],
    wall: ['#d8d0c6', '#cdc3b8', '#bdb1a4'], wallDark: '#3a2f26',
    nose: ['#b5a99c', '#f3eee8', '#e6dfd7', '#cbc1b6'], noseLine: '#9a8c7e', underNose: '#6b5d50', floor: '#a39484',
    shaft: '#fffdf8', shaftO: .4,
    bg: '#ebe5de', mesh: [['#faf7f3', 1], ['#dcd3c9', .85], ['#f2ede7', 1], ['#e9e0d6', .9], ['#d5cabe', .85]],
    spark: '#ff9a52', sparkGlow: '#ffd0a8',
  },
};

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

function tickInner(theme, T) {
  const id = 't' + theme;
  let s = tickSvg({ size: 512, mood: 'happy', theme: T.tick, id });
  s = s.replace('<g class="face" transform="translate(-8 4)">', `<g class="face" transform="translate(${LOOK[0]} ${LOOK[1]})">`);
  const bx = LOOK[0] * .8, by = LOOK[1] * .6;
  s = s.replace('<g class="face"', `<defs><radialGradient id="blg${id}"><stop offset="0" stop-color="${T.blush}" stop-opacity="${T.blushO}"/><stop offset=".55" stop-color="${T.blush}" stop-opacity="${T.blushO * .4}"/><stop offset="1" stop-color="${T.blush}" stop-opacity="0"/></radialGradient></defs>
    <path d="${oct()}" fill="url(#ao)"/><g class="blush"><ellipse cx="${166 + bx}" cy="${302 + by}" rx="42" ry="22" fill="url(#blg${id})"/><ellipse cx="${334 + bx}" cy="${302 + by}" rx="42" ry="22" fill="url(#blg${id})"/></g><g class="face"`);
  return s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
}

// ---------- hand gripping the wall edge ----------
// Origin = point on the wall's front edge. One soft mitten, no fingers:
// the top rests on the cap (y<0), the front curls over the edge and presses
// onto the wall face (y>0), so it is widest right at the bend.
const HAND = 'M-66 6C-68 -22 -42 -44 0 -44C42 -44 68 -22 66 6C64 26 44 40 0 40C-44 40 -64 26 -66 6Z';
const hand = (T, x, rot, flip = 1) => `<g transform="translate(${x} ${LW}) rotate(${rot}) scale(${flip * 1.12 * F} ${1.12 * F})">
    <ellipse cx="9" cy="40" rx="54" ry="9" fill="${T.contact}" opacity=".34" filter="url(#b5)"/>
    <ellipse cx="${12 * flip}" cy="30" rx="64" ry="22" fill="${T.contact}" opacity=".16" filter="url(#b14)"/>
    <path d="${HAND}" fill="url(#handV)"/>
    <path d="${HAND}" fill="url(#handH${flip > 0 ? 'L' : 'R'})"/>
    <path d="M-56 0Q0 -9 56 0" stroke="#fff" stroke-opacity="${T.handBend}" stroke-width="6" fill="none" stroke-linecap="round" filter="url(#b2)"/>
    <path d="M-52 22Q0 40 52 22" stroke="${T.handDark}" stroke-opacity=".22" stroke-width="8" fill="none" stroke-linecap="round" filter="url(#b5)"/>
    <ellipse cx="-24" cy="-28" rx="20" ry="7" fill="#fff" opacity="${T.handHi}" transform="rotate(-10 -24 -28)"/>
    <path d="${HAND}" fill="none" stroke="${T.handEdge}" stroke-opacity=".22" stroke-width="1.6"/>
  </g>`;

const blurs = [2, 5, 14, 24, 40, 70, 160].map(s => `<filter id="b${s}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${s}"/></filter>`).join('');

const sparkle = (T, x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}">
  <circle r="9" fill="${T.sparkGlow}" opacity=".5" filter="url(#b5)"/>
  <path d="M0 -12Q1.3 -1.3 12 0Q1.3 1.3 0 12Q-1.3 1.3 -12 0Q-1.3 -1.3 0 -12Z" fill="${T.spark}"/></g>`;

const handH = (id, x1, x2, T) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="0" x2="${x2}" y2="0">
    <stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".7" stop-color="${T.handDark}" stop-opacity="0"/><stop offset="1" stop-color="${T.handDark}" stop-opacity=".22"/></linearGradient>`;

function build(theme) {
  const T = THEMES[theme];
  const [m0, m1, m2, m3, m4] = T.mesh;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>${blurs}
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/>
    <feColorMatrix values="0 0 0 0 ${T.grain[0]}  0 0 0 0 ${T.grain[1]}  0 0 0 0 ${T.grain[2]}  0 0 0 1 0"/></filter>
  <filter id="plaster" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="3" seed="4"/>
    <feColorMatrix values="0 0 0 0 ${T.plaster[0]}  0 0 0 0 ${T.plaster[1]}  0 0 0 0 ${T.plaster[2]}  0 0 0 1.2 -.35"/></filter>
  <linearGradient id="handV" gradientUnits="userSpaceOnUse" x1="0" y1="-44" x2="0" y2="40">
    <stop offset="0" stop-color="${T.hand[0]}"/><stop offset=".42" stop-color="${T.hand[1]}"/>
    <stop offset=".52" stop-color="${T.hand[2]}"/><stop offset="1" stop-color="${T.hand[3]}"/></linearGradient>
  ${handH('handHL', -66, 66, T)}${handH('handHR', 66, -66, T)}
  <linearGradient id="wallFace" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${T.wall[0]}"/><stop offset=".5" stop-color="${T.wall[1]}"/><stop offset="1" stop-color="${T.wall[2]}"/></linearGradient>
  <linearGradient id="wallLight" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${T.wallLitC || '#fff'}" stop-opacity="${T.wallLit ?? .32}"/><stop offset=".45" stop-color="${T.wallLitC || '#fff'}" stop-opacity="${(T.wallLit ?? .32) / 4}"/>
    <stop offset="1" stop-color="${T.wallDark}" stop-opacity="${T.wallShade ?? .08}"/></linearGradient>
  <linearGradient id="nose" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${T.nose[0]}"/><stop offset=".18" stop-color="${T.nose[1]}"/><stop offset=".45" stop-color="${T.nose[2]}"/>
    <stop offset="1" stop-color="${T.nose[3]}"/></linearGradient>
  <linearGradient id="ao" gradientUnits="userSpaceOnUse" x1="0" y1="${(LWl - 120).toFixed(1)}" x2="0" y2="${LWl.toFixed(1)}">
    <stop offset="0" stop-color="${T.ao}" stop-opacity="0"/><stop offset="1" stop-color="${T.ao}" stop-opacity="${T.aoO}"/></linearGradient>
  <linearGradient id="shaft" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${T.shaft}" stop-opacity=".75"/><stop offset="1" stop-color="${T.shaft}" stop-opacity="0"/></linearGradient>
  <clipPath id="above"><rect x="0" y="0" width="${W}" height="${LW + 2}"/></clipPath>
</defs>

<!-- backdrop: soft mesh, brighter toward the light -->
<rect width="${W}" height="${H}" fill="${T.bg}"/>
<g filter="url(#b160)">
  <ellipse cx="${W * .16}" cy="-60" rx="760" ry="460" fill="${m0[0]}" opacity="${m0[1]}"/>
  <ellipse cx="${W * .02}" cy="700" rx="560" ry="380" fill="${m1[0]}" opacity="${m1[1]}"/>
  <ellipse cx="${W * .5}" cy="200" rx="620" ry="360" fill="${m2[0]}" opacity="${m2[1]}"/>
  <ellipse cx="${W * .82}" cy="140" rx="640" ry="380" fill="${m3[0]}" opacity="${m3[1]}"/>
  <ellipse cx="${W * 1.02}" cy="720" rx="620" ry="420" fill="${m4[0]}" opacity="${m4[1]}"/>
</g>
<path d="M${W * .02} -40 L${W * .24} -40 L${W * .62} ${LW} L${W * .3} ${LW} Z" fill="url(#shaft)" opacity="${T.shaftO}" filter="url(#b70)"/>
<rect width="${W}" height="${H}" filter="url(#grain)" opacity=".045"/>

<!-- TICK's soft shadow on the backdrop (down-right) -->
<g clip-path="url(#above)" opacity="${T.castO}">
  <g transform="translate(${64 * F} ${34 * F}) rotate(${ROT} ${CX} ${LW}) translate(${TX} ${TY}) scale(${K})">
    <path d="${oct()}" fill="${T.cast}" filter="url(#b24)"/></g>
</g>

<!-- TICK -->
<g clip-path="url(#above)">
  <g transform="rotate(${ROT} ${CX} ${LW}) translate(${TX} ${TY}) scale(${K})">${tickInner(theme, T)}</g>
</g>

${sparkle(T, CX - 330, 470, 1.3, .95)}${sparkle(T, CX - 282, 408, .7, .8)}

<!-- low wall -->
<rect x="0" y="${LW}" width="${W}" height="${H - LW}" fill="url(#wallFace)"/>
<rect x="0" y="${LW}" width="${W}" height="${H - LW}" filter="url(#plaster)" opacity=".1"/>
<rect x="0" y="${LW}" width="${W}" height="${H - LW}" fill="url(#wallLight)"/>
<rect x="0" y="${LW - 6}" width="${W}" height="30" fill="url(#nose)"/>
<rect x="0" y="${LW - 6}" width="${W}" height="1.6" fill="${T.noseLine}" opacity=".55"/>
<rect x="0" y="${LW + 24}" width="${W}" height="10" fill="${T.underNose}" opacity=".14" filter="url(#b5)"/>
<rect x="0" y="${H - 50}" width="${W}" height="50" fill="${T.floor}" opacity=".22" filter="url(#b24)"/>
<rect x="0" y="${LW}" width="${W}" height="${H - LW}" filter="url(#grain)" opacity=".035"/>

${hand(T, CX - 232 * F, -3, 1)}${hand(T, CX + 212 * F, 4, -1)}
</svg>`;
}

const only = process.argv.slice(2);
for (const theme of (only.length ? only : ['orange', 'white', 'black'])) {
  fs.writeFileSync(`peek-${theme}.html`, `<!doctype html><html><body style="margin:0">${build(theme)}</body></html>`);
  console.log('wrote', `peek-${theme}.html`);
}
