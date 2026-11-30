// Gera os SVGs do perfil em ../assets. Uso: npm run assets
// Métricas (precisa de GITHUB_TOKEN, roda no Actions): node tools/gerar.mjs metricas <pasta>
// O GitHub não roda JS no README. O que o site da Axle faz com GSAP e WebGL (contador,
// pixels, retrato em caracteres com lente, fitas, eco do título, traço à mão) vira aqui
// keyframes CSS e SMIL calculados no Node. O texto vira contorno (opentype.js).
// Fontes: instâncias estáticas da Archivo variável e da Caveat do site (fontTools instancer).
import * as si from 'simple-icons';
import opentype from 'opentype.js';
import jpeg from 'jpeg-js';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [MODE = 'assets', DIR] = process.argv.slice(2);
const OUT = DIR ? pathToFileURL(resolve(DIR) + '/') : new URL('../assets/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const here = (p) => new URL(p, import.meta.url);

// Direção: a do site da Axle. Tinta quase preta, papel lilás, violeta e magenta.
const T = {
  ink: '#0b0713', ink2: '#140d20', paper: '#f2eef8', muted: '#a99fbb', line: '#2a2236',
  violet: '#5b21d6', orchid: '#9a2bd0', accent: '#e23fa8', accentSoft: '#f08acb',
  ease: 'cubic-bezier(.2,.7,.2,1)', expoOut: 'cubic-bezier(.16,1,.3,1)', power1In: 'cubic-bezier(.55,.085,.68,.53)',
  mono: 'ui-monospace,Menlo,Consolas,monospace',
};

const face = (n) => { const b = readFileSync(here(`fonts/${n}.ttf`)); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const F = { display: face('archivo-display'), brand: face('archivo-brand'), text: face('archivo-text'), semi: face('archivo-semi'), hand: face('caveat') };
// O toPathData do opentype.js 2 às vezes escreve NaN e cola números; serializo direto dos comandos.
const pd = (p) => p.commands.map((c) => c.type + [c.x1, c.y1, c.x2, c.y2, c.x, c.y].filter((v) => v !== undefined).map((v) => Math.round(v * 10) / 10).join(' ')).join('');
const capH = (f, size) => (f.tables.os2.sCapHeight / f.unitsPerEm) * size;

// Texto em contorno. anchor: start | middle | end. ls em em.
function text(f, s, x, y, size, { anchor = 'start', ls = 0 } = {}) {
  const o = { kerning: true, letterSpacing: ls };
  const w = f.getAdvanceWidth(s, size, o);
  const x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
  return { d: pd(f.getPath(s, x0, y, size, o)), w, x: x0 };
}
// Um contorno por letra, para digitar letra a letra ou correr numa fita.
function letters(f, s, x, y, size, ls = 0) {
  const k = size / f.unitsPerEm, gs = f.stringToGlyphs(s), out = [];
  let cx = x;
  gs.forEach((g, i) => {
    const w = g.advanceWidth * k;
    const ch = String.fromCodePoint(g.unicode ?? 32);
    out.push({ d: ch === ' ' ? '' : pd(f.getPath(ch, cx, y, size)), x: cx, w, ch });
    cx += w + ls * size + (gs[i + 1] ? f.getKerningValue(g, gs[i + 1]) * k : 0);
  });
  return out;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const svg = (w, h, label, css, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<style>${css}</style>
${body}
</svg>\n`;
const card = (w, h) => `<rect width="${w}" height="${h}" rx="12" fill="${T.ink}"/>`;
// Idioma: cada SVG com texto sai em PT (nome.svg) e EN (nome-en.svg).
let LANG = 'pt';
const tr = (pt, en) => (LANG === 'en' ? en : pt);
const save = (name, s) => {
  const f = LANG === 'en' ? name.replace(/\.svg$/, '-en.svg') : name;
  writeFileSync(new URL(f, OUT), s); console.log(f, (s.length / 1024).toFixed(1) + 'KB');
};
const foto = (n) => readFileSync(here(`fotos/${n}`));
const dataUri = (b) => `data:image/jpeg;base64,${b.toString('base64')}`;

// Pincelada (a mesma do site e da Axle): pressão no começo, ponta que afina e sobe no fim.
// O contorno é preenchido e uma máscara com a linha central desenha o traço por dasharray.
function brush([p0, p1, p2, p3], W, { seed = 1, start = 0.5, n = 64, ext = 1 } = {}) {
  const B = (t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]); };
  const D = (t) => { const u = 1 - t; return [0, 1].map((k) => 3 * u * u * (p1[k] - p0[k]) + 6 * u * t * (p2[k] - p1[k]) + 3 * t * t * (p3[k] - p2[k])); };
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const width = (t) => W * (start + (1 - start) * ss(0, 0.12, t)) * Math.pow(1 - ss(0.42, 1, t), 0.85)
    * (1 + 0.07 * Math.sin(t * 19 + seed) + 0.04 * Math.sin(t * 43 + seed * 2));
  const L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = B(t), [dx, dy] = D(t), len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len, h = Math.max(width(t), W * 0.03) / 2;
    L.push([x + nx * h, y + ny * h]);
    R.push([x - nx * h, y - ny * h]);
  }
  // Round cap at the start, from the right edge round the back to the left edge.
  const [sx, sy] = B(0), [tx, ty] = D(0), a0 = Math.atan2(ty, tx), h0 = width(0) / 2;
  const cap = [];
  for (let k = 1; k < 8; k++) { const a = a0 + 1.5 * Math.PI - (k * Math.PI) / 8; cap.push([sx + Math.cos(a) * h0, sy + Math.sin(a) * h0]); }
  const ring = [...L, ...R.reverse(), ...cap];
  const f = (v) => +v.toFixed(1);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(ring.at(-1), ring[0]);
  let d = `M${f(m0[0])} ${f(m0[1])}`;
  ring.forEach((p, i) => { const m = mid(p, ring[(i + 1) % ring.length]); d += `Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`; });
  // The centre line, a little past both ends so the mask never shows a cap.
  const unit = ([x, y]) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const [ux, uy] = unit(D(0)), [vx, vy] = unit(D(1));
  const e0 = [p0[0] - ux * W * ext, p0[1] - uy * W * ext], e1 = [p3[0] + vx * W * ext, p3[1] + vy * W * ext];
  const P = (p) => `${f(p[0])} ${f(p[1])}`;
  const center = `M${P(e0)}L${P(p0)}C${P(p1)} ${P(p2)} ${P(p3)}L${P(e1)}`;
  return { d: d + 'Z', center };
}
const brushLine = (id, x0, x1, y, W, delay, seed = 1.3) => {
  const L = x1 - x0, b = brush([[x0, y + 4], [x0 + L * 0.31, y - 1], [x0 + L * 0.64, y + 5], [x1, y - 7]], W, { seed });
  return `<mask id="${id}" maskUnits="userSpaceOnUse"><path class="draw" style="animation-delay:${delay}s" pathLength="1" d="${b.center}" fill="none" stroke="#fff" stroke-width="${W * 2.4}"/></mask><path d="${b.d}" fill="${T.accent}" mask="url(#${id})"/>`;
};
const DRAW = `.draw{stroke-dasharray:1;stroke-dashoffset:0;animation:draw .9s ${T.ease} both}@keyframes draw{from{stroke-dashoffset:1}}`;

// Bilhete em Caveat com a seta curva do site ("essa é a gente", "dá pra arrastar").
function note(s, x, y, { size = 30, rot = -5, arrow, delay = 0, fill = T.accentSoft } = {}) {
  const t = text(F.hand, s, 0, 0, size);
  const a = arrow ? `<path class="draw" style="animation-delay:${r2(delay + 0.35)}s" pathLength="1" d="${arrow}" fill="none" stroke="${fill}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  return `<g class="rise" style="animation-delay:${r2(delay)}s"><path transform="translate(${x} ${y}) rotate(${rot})" d="${t.d}" fill="${fill}"/></g>${a}`;
}
const arrowPath = (x0, y0, cx, cy, x1, y1) => {
  const ang = Math.atan2(y1 - cy, x1 - cx), h = 11;
  const p = (d) => `${r1(x1 + h * Math.cos(ang + d))} ${r1(y1 + h * Math.sin(ang + d))}`;
  return `M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}M${p(Math.PI * 0.8)}L${x1} ${y1}L${p(-Math.PI * 0.8)}`;
};

// ── Topo: contador, pixels, título digitado, retrato em caracteres com a lente ──
function asciiGrid(file, cols, rows) {
  const { width: W, height: H, data } = jpeg.decode(foto(file), { useTArray: true });
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      let s = 0, n = 0;
      for (let y = Math.floor((r * H) / rows); y < Math.floor(((r + 1) * H) / rows); y++)
        for (let x = Math.floor((c * W) / cols); x < Math.floor(((c + 1) * W) / cols); x++) {
          const i = (y * W + x) * 4; s += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; n++;
        }
      // Invertido em relação ao shader do site: a foto tem parede clara, então o escuro
      // (cabelo, olhos, barba) vira letra e a parede some. A borda apaga.
      const u = (c + 0.5) / cols, v = (r + 0.5) / rows;
      const edge = smooth(0, 0.12, Math.min(u, 1 - u, v, 1 - v));
      row.push(Math.pow(smooth(0.2, 0.92, 1 - s / n / 255), 0.8) * edge);
    }
    grid.push(row);
  }
  return grid;
}

function topo() {
  const W = 1000, H = 560, PX = 548, PY = 112, PS = 408, COLS = 51, CELL = PS / COLS;
  const RAMP = ' .:-+x#', BANDS = [T.violet, T.accent, T.paper];

  // Retrato: uma linha de texto por faixa de cor, com espaços onde a letra é de outra faixa.
  const grid = asciiGrid('retrato.jpg', COLS, COLS);
  const rows = grid.map((row, r) => {
    const y = r1(PY + (r + 0.78) * CELL);
    const lines = BANDS.map((fill, b) => {
      const s = row.map((v) => { const i = Math.round(v * (RAMP.length - 1)); return i && Math.min(2, Math.floor((i - 1) / 2)) === b ? RAMP[i] : ' '; }).join('');
      return s.trim() ? `<text x="${PX}" y="${y}" fill="${fill}" textLength="${PS}" lengthAdjust="spacing">${s}</text>` : '';
    }).join('');
    return `<g class="row" style="animation-delay:${r2(1.45 + r * 0.018 + rnd() * 0.12)}s">${lines}</g>`;
  }).join('\n');

  // Título digitado com o cursor magenta.
  const SIZE = 88, X = 48, ch = capH(F.display, SIZE);
  const heads = [tr('OLÁ, EU SOU', 'HELLO, I’M'), 'CRISTIAN', 'PREVOT.'].map((s, i) => letters(F.display, s, X, 200 + i * 84, SIZE, 0.005));
  const glyphs = heads.flatMap((l, i) => l.map((g) => ({ ...g, base: 200 + i * 84 })));
  const T0 = 1.55, STEP = 0.042, typed = [];
  let caretKf = '';
  glyphs.forEach((g, k) => {
    const at = T0 + k * STEP;
    if (g.d) typed.push(`<path class="on" style="animation-delay:${r2(at)}s" d="${g.d}"/>`);
    caretKf += `${r2((k / glyphs.length) * 100)}%{transform:translate(${r1(g.x + g.w + 5)}px,${r1(g.base - ch)}px)}`;
  });
  const last = glyphs.at(-1), typeEnd = T0 + glyphs.length * STEP;
  const widest = Math.max(...heads.map((l) => l.at(-1).x + l.at(-1).w));
  if (widest > PX - 40) console.warn('topo: título encosta no retrato', widest);

  // Sublinhado à mão no sobrenome, depois a linha que se digita e se apaga sozinha.
  const mx1 = X + F.display.getAdvanceWidth('PREVOT', SIZE, { letterSpacing: 0.005 });
  const PHRASES = tr([
    'Crio sistemas web do front ao banco.',
    'Monto apps em React, Next.js e Tailwind.',
    'Escrevo APIs em Node, PHP e Python.',
    'Escrevo agentes de IA que rodam local.',
    'Automatizo a rotina de um provedor.',
  ], [
    'I build web systems, from UI to database.',
    'I ship apps in React, Next.js and Tailwind.',
    'I write APIs in Node, PHP and Python.',
    'I write AI agents that run locally.',
    'I automate the daily work of an ISP.',
  ]);
  const LY = 450, LS = 22, lch = capH(F.semi, LS), TY = 0.045, HOLD = 2.4, ER = 0.02, GAP = 0.4, S0 = r2(typeEnd + 0.5);
  const lines = PHRASES.map((s) => letters(F.semi, s, X, LY, LS));
  const C = lines.reduce((a, l) => a + l.length * (TY + ER) + HOLD + GAP, 0);
  const pct = (t) => r2((t / C) * 100);
  let t = 0, loopCss = '', loopSvg = '';
  const stops = [];
  lines.forEach((l, p) => {
    if (l.at(-1).x + l.at(-1).w > PX - 20) console.warn('topo: frase encosta no retrato', PHRASES[p]);
    stops.push([t, X]);
    t += GAP;
    const erase = t + l.length * TY + HOLD;
    l.forEach((g, i) => {
      const on = t + i * TY, off = erase + (l.length - 1 - i) * ER;
      stops.push([on, g.x + g.w], [off, g.x]);
      if (!g.d) return;
      loopCss += `@keyframes q${p}_${i}{0%{opacity:0}${pct(on)}%{opacity:1}${pct(off)}%{opacity:0}100%{opacity:0}}`;
      loopSvg += `<path class="ty${p ? '' : ' first'}" style="animation-name:q${p}_${i}" d="${g.d}"/>`;
    });
    t = erase + l.length * ER;
  });
  stops.sort((a, b) => a[0] - b[0]);
  const caret2Kf = stops.map(([s, x]) => `${pct(s)}%{transform:translate(${r1(x + 2)}px,${r1(LY - lch - 2)}px)}`).join('');
  const end0 = lines[0].at(-1);

  // Contador do carregamento, depois os pixels.
  const counts = [0, 4, 11, 19, 28, 37, 49, 61, 72, 83, 91, 97, 100];
  const loader = counts.map((n, i) => {
    const at = 0.08 * i, last_ = i === counts.length - 1;
    const d = text(F.display, String(n).padStart(3, '0'), W / 2, 312, 150, { anchor: 'middle' }).d;
    return `<path class="${last_ ? 'hold' : 'tick'}" style="animation-delay:${r2(at)}s" d="${d}" fill="${T.paper}"/>`;
  }).join('');
  const sub = text(F.text, 'Cristian Prevot, Rio de Janeiro', W / 2, 352, 15, { anchor: 'middle' });
  const PC = 16, PR = 9, pw = W / PC, ph = H / PR;
  let pixels = '';
  for (let r = 0; r < PR; r++) for (let c = 0; c < PC; c++) {
    const on = 1.02 + rnd() * 0.3, off = 1.48 + rnd() * 0.34, u = rnd();
    const fill = u < 0.16 ? T.accent : u < 0.32 ? T.violet : u < 0.66 ? T.ink2 : '#1d1230';
    pixels += `<rect x="${r1(c * pw)}" y="${r1(r * ph)}" width="${r1(pw + 0.5)}" height="${r1(ph + 0.5)}" fill="${fill}" style="animation-delay:${r2(on)}s;animation-duration:${r2(off - on)}s"/>`;
  }

  // A lente: a foto de verdade num círculo que passeia pelo rosto.
  // Com movimento reduzido, a mesma foto aparece numa lente parada no rosto.
  const lensPath = `M748 330C800 286 842 318 818 372S712 420 690 370S700 352 748 330Z`;
  const move = `<animateMotion dur="11s" begin="3.3s" repeatCount="indefinite" path="${lensPath}"/>`;
  const lens = (cls, circle) => `<g class="${cls}"><clipPath id="${cls}-c">${circle('')}</clipPath>
<use href="#foto" clip-path="url(#${cls}-c)"/>${circle(` fill="none" stroke="${T.accent}" stroke-width="2.5"`)}</g>`;
  const lenses = `<defs><image id="foto" href="${dataUri(foto('retrato.jpg'))}" x="${PX}" y="${PY}" width="${PS}" height="${PS}" preserveAspectRatio="xMidYMid slice"/></defs>
${lens('lens-move', (a) => `<circle r="78"${a}>${move}</circle>`)}
${lens('lens-still', (a) => `<circle cx="748" cy="330" r="78"${a}/>`)}`;

  const css = `
    text{font:600 12.6px ${T.mono};white-space:pre}
    .row{animation:on .35s ease both}
    .on{animation:on .01s both}
    @keyframes on{from{opacity:0}}
    .caret{animation:caret ${r2(typeEnd - T0)}s steps(1,end) ${T0}s both,gone .01s ${S0}s forwards}
    /* longhands: no atalho, "none" vira fill-mode e o both some */
    .ty{opacity:0;animation-duration:${r2(C)}s;animation-timing-function:step-end;animation-delay:${S0}s;animation-iteration-count:infinite;animation-fill-mode:both}.first{opacity:1}
    ${loopCss}
    .caret2{opacity:0;animation:caret2 ${r2(C)}s step-end ${S0}s infinite both,blink2 1s ${S0}s infinite}
    @keyframes blink2{0%,49%{opacity:1}50%,100%{opacity:0}}
    @keyframes caret2{${caret2Kf}}
    @keyframes caret{${caretKf}100%{transform:translate(${r1(last.x + last.w + 5)}px,${r1(last.base - ch)}px)}}
    @keyframes blink{50%{opacity:0}}
    .rise{animation:rise 1s ${T.expoOut} both}
    @keyframes rise{from{transform:translateY(16px);opacity:0}}
    .lens-move{animation:on .6s ease 3.2s both}
    .lens-still{display:none}
    .tick{opacity:0;animation:flash .08s step-end}
    @keyframes flash{0%,100%{opacity:1}}
    .hold{opacity:0;animation:flash .5s step-end .96s}
    .loader{animation:gone .01s 1.4s forwards}
    @keyframes gone{to{opacity:0;visibility:hidden}}
    .px rect{opacity:0;animation-name:flash;animation-timing-function:step-end}
    ${DRAW}
    @media (prefers-reduced-motion:reduce){
      .intro,.px,.lens-move{display:none}.lens-still{display:inline}
      .row,.on,.rise,.draw,.ty,.caret2{animation:none}.caret{display:none}}`;

  const outline = text(F.display, 'PREVOT', 40, 640, 250, { ls: 0.01 });
  const place = text(F.text, 'Rio de Janeiro', X, 62, 15);
  const body = `${card(W, H)}
<path d="${outline.d}" fill="none" stroke="${T.orchid}" stroke-opacity=".28" stroke-width="1.5"/>
<path d="${place.d}" fill="${T.muted}"/>
<g>${rows}</g>
${lenses}
<g fill="${T.paper}">${typed.join('')}</g>
<rect class="caret" width="7" height="${r1(ch)}" fill="${T.accent}" transform="translate(${r1(last.x + last.w + 5)} ${r1(last.base - ch)})"/>
${brushLine('u', X - 4, mx1 + 10, 388, 12, r2(typeEnd + 0.1))}
<g fill="${T.paper}">${loopSvg}</g>
<rect class="caret2" width="3" height="${r1(lch + 6)}" fill="${T.accent}" transform="translate(${r1(end0.x + end0.w + 2)} ${r1(LY - lch - 2)})"/>
${note(tr('esse sou eu', 'that’s me'), 590, 150, { rot: -7, delay: 3.0, fill: T.paper, arrow: arrowPath(712, 132, 760, 118, 790, 172) })}
<g class="intro loader"><rect width="${W}" height="${H}" rx="12" fill="${T.ink}"/>${loader}<path d="${sub.d}" fill="${T.muted}"/></g>
<g class="intro px">${pixels}</g>`;

  save('topo.svg', svg(W, H, `${tr('Olá, eu sou', 'Hello, I’m')} Cristian Prevot. ${PHRASES.join(' ')} Rio de Janeiro. ${tr('Retrato desenhado com caracteres, com uma lente que mostra a foto.', 'Portrait drawn in characters, with a lens that shows the photo.')}`, css, body));
}

// ── Fitas: duas faixas que se cruzam, com o texto correndo nelas ──
// Cada letra toca o mesmo clipe de keyframes com atraso negativo (a posição dela na fita).
function fitas() {
  const W = 1000, H = 300, SIZE = 30, DUR = 34;
  const bez = (p, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); };
  const along = (segs) => {
    const pts = [];
    segs.forEach((s, j) => { for (let i = j ? 1 : 0; i <= 300; i++) pts.push(bez(s, i / 300)); });
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const at = (d) => {
      let i = 1;
      while (i < acc.length - 1 && acc[i] < d) i++;
      const [a, b] = [pts[i - 1], pts[i]], k = (d - acc[i - 1]) / (acc[i] - acc[i - 1] || 1);
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, deg: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI };
    };
    const dPath = `M${segs[0][0].join(' ')}` + segs.map((s) => `C${s[1].join(' ')} ${s[2].join(' ')} ${s[3].join(' ')}`).join('');
    return { len: acc.at(-1), at, dPath };
  };
  const bands = [
    { id: 'a', band: T.violet, ink: T.paper, dir: -1, segs: [[[-160, 250], [120, 250], [250, 58], [528, 84]], [[528, 84], [806, 110], [900, 232], [1160, 56]]],
      say: tr('SISTEMAS WEB × REACT E NEXT.JS × APIS EM NODE E PHP × SUPABASE E POSTGRESQL × ', 'WEB SYSTEMS × REACT AND NEXT.JS × APIS IN NODE AND PHP × SUPABASE AND POSTGRESQL × ') },
    { id: 'b', band: T.accent, ink: T.ink, dir: 1, segs: [[[-160, 58], [150, 30], [290, 250], [570, 226]], [[570, 226], [850, 202], [920, 76], [1160, 252]]],
      say: tr('RIO DE JANEIRO × AUTOMAÇÃO × AGENTES DE IA × AS FERRAMENTAS QUE FALTAM × ', 'RIO DE JANEIRO × AUTOMATION × AI AGENTS × THE TOOLS THAT ARE MISSING × ') },
  ];
  const defs = new Map();
  let css = '', body = '';
  for (const b of bands) {
    const path = along(b.segs);
    const unit = letters(F.display, b.say, 0, 0, SIZE, 0.02);
    const unitW = unit.at(-1).x + unit.at(-1).w;
    const reps = Math.max(1, Math.floor(path.len / unitW));
    const extra = (path.len - reps * unitW) / (reps * unit.length);
    let kf = '';
    for (let f = 0; f <= 120; f++) {
      const d = b.dir < 0 ? path.len * (1 - f / 120) : (path.len * f) / 120, p = path.at(Math.min(path.len, d));
      kf += `${r2((f / 120) * 100)}%{transform:translate(${r1(p.x)}px,${r1(p.y)}px) rotate(${r1(p.deg)}deg)}`;
    }
    css += `@keyframes f${b.id}{${kf}}.f${b.id}{animation:f${b.id} ${DUR}s linear infinite}`;
    let uses = '', s = 0;
    for (let r = 0; r < reps; r++) for (const g of unit) {
      const mid = s + g.w / 2;
      if (g.d) {
        const key = `${b.id}${g.ch}`;
        if (!defs.has(key)) defs.set(key, { id: `g${defs.size}`, d: letters(F.display, g.ch, -g.w / 2, capH(F.display, SIZE) / 2, SIZE)[0].d, fill: b.ink });
        const phase = b.dir < 0 ? 1 - mid / path.len : mid / path.len;
        uses += `<use href="#${defs.get(key).id}" class="f${b.id}" style="animation-delay:-${r2(phase * DUR)}s"/>`;
      }
      s += g.w + extra;
    }
    body += `<path d="${path.dPath}" fill="none" stroke="${b.band}" stroke-width="58"/>\n<g>${uses}</g>\n`;
  }
  const defsSvg = `<defs>${[...defs.values()].map((g) => `<path id="${g.id}" d="${g.d}" fill="${g.fill}"/>`).join('')}</defs>`;
  css += `@media (prefers-reduced-motion:reduce){use{animation-play-state:paused}}`;
  save('fitas.svg', svg(W, H, `${tr('Duas fitas que se cruzam', 'Two crossing ribbons')}: ${bands.map((b) => b.say.replace(/ × $/, '').toLowerCase()).join('; ')}.`, css, `${card(W, H)}\n${defsSvg}\n${body}`));
}

// ── Títulos de seção com o eco violeta e magenta do "Muito prazer." ──
const fit = (s, max = 920) => { const w = text(F.display, s, 0, 0, 150, { ls: 0.005 }).w; return w > max ? Math.floor((150 * max) / w) : 150; };
function titulo(name, s, { note: n, chips = [], h = 210 } = {}) {
  const W = 1000, H = h, SIZE = fit(s), t = text(F.display, s, 40, 162, SIZE, { ls: 0.005 }), off = r1(SIZE * 0.42);
  const chipSvg = chips.map(([label, fill, ink, x, y, rot], i) => {
    const l = text(F.semi, label, 0, 0, 17), w = l.w + 36;
    return `<g class="bob" style="animation-delay:${r2(0.9 + i * 0.12)}s,${r2(i * 0.7)}s"><g transform="translate(${x} ${y}) rotate(${rot})"><rect x="${r1(-w / 2)}" y="-19" width="${r1(w)}" height="38" rx="19" fill="${fill}"/><path transform="translate(${r1(-l.w / 2)} 6)" d="${l.d}" fill="${ink}"/></g></g>`;
  }).join('');
  const css = `
    .ghost{opacity:0}.g1{animation:g1 1.4s ${T.power1In} .2s both}.g2{animation:g2 1.4s ${T.power1In} .2s both}
    @keyframes g1{from{transform:translateY(-${off}px);opacity:1}to{transform:none;opacity:0}}
    @keyframes g2{from{transform:translateY(${off}px);opacity:1}to{transform:none;opacity:0}}
    .rise{animation:rise 1s ${T.expoOut} both}
    @keyframes rise{from{transform:translateY(14px);opacity:0}}
    .bob{animation:rise 1s ${T.expoOut} both,bob 4s ease-in-out infinite alternate}
    @keyframes bob{to{transform:translateY(-5px)}}
    ${DRAW}
    @media (prefers-reduced-motion:reduce){.ghost,.g1,.g2{animation:none}.rise,.bob,.draw{animation:none}}`;
  const body = `${card(W, H)}
<path class="ghost g1" d="${t.d}" fill="${T.violet}"/><path class="ghost g2" d="${t.d}" fill="${T.accent}"/>
<path d="${t.d}" fill="${T.paper}"/>
${n ? note(n.text, n.x, n.y, { rot: n.rot ?? -5, delay: 1.1, arrow: n.arrow }) : ''}${chipSvg}`;
  save(`${name}.svg`, svg(W, H, s.charAt(0) + s.slice(1).toLowerCase(), css, body));
}

// ── Projeto: o print com as cruzes de registro do eixo e a separação RGB que assenta ──
function projeto(name, file, n, total, alt) {
  const b = foto(file), { width: w, height: h } = jpeg.decode(b, { useTArray: true });
  const W = 1000, P = 40, iw = W - 2 * P, ih = Math.round((iw * h) / w), H = ih + 2 * P + 34;
  const cross = (x, y) => `M${x - 8} ${y}h16M${x} ${y - 8}v16`;
  const num = text(F.semi, `${String(n).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, W - P, H - 26, 15, { anchor: 'end' });
  const split = (dx) => `<feOffset dx="0"><animate attributeName="dx" values="${dx};0" dur="1.1s" begin="0s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".16 1 .3 1"/></feOffset>`;
  const css = `
    .shot{animation:rise 1s ${T.expoOut} both}
    @keyframes rise{from{transform:translateY(18px);opacity:0}}
    @media (prefers-reduced-motion:reduce){.shot{animation:none}.shot image{filter:none}}`;
  const body = `${card(W, H)}
<defs><clipPath id="r"><rect x="${P}" y="${P}" width="${iw}" height="${ih}" rx="8"/></clipPath>
<filter id="rgb" x="-3%" y="0" width="106%" height="100%" color-interpolation-filters="sRGB">
<feColorMatrix in="SourceGraphic" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"/>${split(14).replace('<feOffset', '<feOffset result="R"')}
<feColorMatrix in="SourceGraphic" values="0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0"/>${split(-14).replace('<feOffset', '<feOffset result="GB"')}
<feBlend in="R" in2="GB" mode="screen"/></filter></defs>
<g class="shot"><g clip-path="url(#r)"><image href="${dataUri(b)}" x="${P}" y="${P}" width="${iw}" height="${ih}" filter="url(#rgb)"/></g></g>
<path d="${[cross(P - 14, P - 14), cross(W - P + 14, P - 14), cross(P - 14, P + ih + 14), cross(W - P + 14, P + ih + 14)].join('')}" stroke="${T.muted}" stroke-width="1.5"/>
<path d="${num.d}" fill="${T.muted}"/>`;
  save(`${name}.svg`, svg(W, H, alt, css, body));
}

// ── Ferramentas: os logos em papel sobre a tinta ──
function ferramentas() {
  const W = 1000, H = 236;
  const tools = [
    ['python', 'Python'], ['javascript', 'JavaScript'], ['typescript', 'TypeScript'], ['react', 'React'],
    ['nextdotjs', 'Next.js'], ['tailwindcss', 'Tailwind'], ['threedotjs', 'Three.js'], ['nodedotjs', 'Node.js'],
    ['supabase', 'Supabase'], ['postgresql', 'PostgreSQL'], ['zabbix', 'Zabbix'], ['grafana', 'Grafana'],
    ['php', 'PHP'], ['streamlit', 'Streamlit'], ['vercel', 'Vercel'], ['git', 'Git'],
  ];
  const col = 110, x0 = (W - 8 * col) / 2;
  const items = tools.map(([slug, label], i) => {
    const cx = x0 + (i % 8) * col + col / 2, y = 34 + Math.floor(i / 8) * 100;
    const ic = slug === 'zabbix'
      ? `<rect x="${cx - 15}" y="${y}" width="30" height="30" rx="4" fill="${T.paper}"/><path d="${text(F.display, 'Z', cx, y + 24, 24, { anchor: 'middle' }).d}" fill="${T.ink}"/>`
      : `<path transform="translate(${cx - 15} ${y}) scale(${30 / 24})" fill="${T.paper}" d="${si['si' + slug[0].toUpperCase() + slug.slice(1)].path}"/>`;
    return `<g class="rise" style="animation-delay:${r2(0.05 * i)}s">${ic}<path d="${text(F.text, label, cx, y + 56, 14, { anchor: 'middle' }).d}" fill="${T.muted}"/></g>`;
  }).join('\n');
  const css = `.rise{animation:rise .9s ${T.expoOut} both}@keyframes rise{from{transform:translateY(10px);opacity:0}}
    @media (prefers-reduced-motion:reduce){.rise{animation:none}}`;
  save('ferramentas.svg', svg(W, H, `Ferramentas: ${tools.map((t) => t[1]).join(', ')}.`, css, `${card(W, H)}\n${items}`));
}

// ── Contato: o letreiro "Vamos conversar?" que corre, com o X em degradê ──
function contato() {
  const W = 1000, H = 330, SIZE = 128, Y = 168;
  const word = text(F.display, tr('VAMOS CONVERSAR?', 'SHALL WE TALK?'), 0, Y, SIZE, { ls: 0.005 });
  const x = text(F.display, '×', 0, Y, SIZE);
  const gap = 40, unit = word.w + gap + x.w + gap;
  const strip = [0, 1, 2].map((i) => `<path transform="translate(${r1(i * unit)} 0)" d="${word.d}" fill="${T.paper}"/><path transform="translate(${r1(i * unit + word.w + gap)} 0)" d="${x.d}" fill="url(#x)"/>`).join('');
  const pill = text(F.semi, tr('Falar comigo no LinkedIn', 'Talk to me on LinkedIn'), 0, 0, 18), pw = pill.w + 44;
  const css = `
    .run{animation:run 16s linear infinite}
    @keyframes run{to{transform:translateX(-${r1(unit)}px)}}
    .rise{animation:rise 1s ${T.expoOut} both}
    @keyframes rise{from{transform:translateY(14px);opacity:0}}
    ${DRAW}
    @media (prefers-reduced-motion:reduce){.run{animation-play-state:paused}.rise,.draw{animation:none}}`;
  const body = `${card(W, H)}
<defs><linearGradient id="x" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${T.violet}"/><stop offset="1" stop-color="${T.accent}"/></linearGradient></defs>
<g class="run">${strip}</g>
${note(tr('é por aqui', 'right here'), 470, 268, { rot: -4, delay: 0.6, arrow: arrowPath(600, 256, 650, 226, 690, 262) })}
<g class="rise" style="animation-delay:.4s"><rect x="${W - 48 - pw}" y="236" width="${r1(pw)}" height="52" rx="26" fill="${T.accent}"/><path transform="translate(${r1(W - 48 - pw + 22)} 268)" d="${pill.d}" fill="${T.ink}"/></g>
<path d="${text(F.text, 'Rio de Janeiro', 48, 268, 15).d}" fill="${T.muted}"/>`;
  save('contato.svg', svg(W, H, tr('Vamos conversar? Falar comigo no LinkedIn.', 'Shall we talk? Talk to me on LinkedIn.'), css, body));
}

// ── Métricas: calendário isométrico e números do último ano, com dados reais da API ──
const shade = (hex, f) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');

async function metricas(login) {
  const query = `query($login: String!) { user(login: $login) {
    contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionCount weekday } } } }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) { totalCount nodes {
      languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } } } } }`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'perfil-metricas' },
    body: JSON.stringify({ query, variables: { login } }),
  });
  const u = (await res.json()).data?.user;
  if (!u) throw new Error(`GraphQL sem dados (HTTP ${res.status})`);

  const cal = u.contributionsCollection.contributionCalendar;
  const days = cal.weeks.flatMap((w) => w.contributionDays);
  const max = Math.max(1, ...days.map((d) => d.contributionCount));
  let best = 0, run = 0, cur = 0;
  for (const d of days) { run = d.contributionCount ? run + 1 : 0; best = Math.max(best, run); }
  // A sequência atual termina hoje, ou ontem se hoje ainda está zerado.
  for (let i = days.length - (days.at(-1).contributionCount ? 1 : 2); i >= 0 && days[i].contributionCount; i--) cur++;
  const top = days.reduce((a, d) => (d.contributionCount > a.contributionCount ? d : a));
  const wk = [0, 0, 0, 0, 0, 0, 0];
  days.forEach((d) => { wk[d.weekday] += d.contributionCount; });
  const lang = {};
  for (const r of u.repositories.nodes) for (const e of r.languages.edges) lang[e.node.name] = (lang[e.node.name] || 0) + e.size;
  const ltot = Object.values(lang).reduce((a, b) => a + b, 0) || 1;
  let langs = Object.entries(lang).sort((a, b) => b[1] - a[1]);
  if (langs.length > 5) langs = [...langs.slice(0, 4), ['Outras', langs.slice(4).reduce((a, l) => a + l[1], 0)]];

  for (LANG of ['pt', 'en']) {
  const W = 1000, H = 576;
  // Isometria: semana anda para a direita e para baixo, dia da semana para a esquerda e para baixo.
  const s = 10.2, a = s * Math.cos(Math.PI / 6), b = s / 2, ox = 105, oy = 84, g = 0.1;
  const P = (w, d, z) => `${r1(ox + (w - d) * a)},${r1(oy + (w + d) * b - z)}`;
  const tops = ['#2a2236', '#3b1f7a', T.violet, T.orchid, T.accent];
  const cols = cal.weeks.map((wd, w) => {
    const boxes = wd.contributionDays.map((day) => {
      const c = day.contributionCount, d = day.weekday;
      const lvl = c ? Math.min(4, Math.ceil((4 * c) / max)) : 0;
      const h = c ? 4 + 34 * Math.sqrt(c / max) : 1.4;
      const [w0, w1, d0, d1] = [w + g, w + 1 - g, d + g, d + 1 - g], t = tops[lvl];
      // Dia sem contribuição vira só o losango de cima: as laterais teriam 1px e pesam no arquivo.
      if (!c) return `<path fill="${t}" d="M${P(w0, d0, 0)}L${P(w1, d0, 0)}L${P(w1, d1, 0)}L${P(w0, d1, 0)}Z"/>`;
      return `<path fill="${shade(t, 0.78)}" d="M${P(w0, d1, 0)}L${P(w1, d1, 0)}L${P(w1, d1, h)}L${P(w0, d1, h)}Z"/>`
        + `<path fill="${shade(t, 0.6)}" d="M${P(w1, d0, 0)}L${P(w1, d1, 0)}L${P(w1, d1, h)}L${P(w1, d0, h)}Z"/>`
        + `<path fill="${t}" d="M${P(w0, d0, h)}L${P(w1, d0, h)}L${P(w1, d1, h)}L${P(w0, d1, h)}Z"/>`;
    }).join('');
    return `<g class="col" style="animation-delay:${r2(0.1 + w * 0.018)}s">${boxes}</g>`;
  }).join('\n');

  const paths = [];
  const put = (f, str, x, y, size, o = {}, fill = T.paper) => { paths.push(`<path d="${text(f, str, x, y, size, o).d}" fill="${fill}"/>`); };
  const plural = (n, um, varios) => `${n} ${n === 1 ? tr(um, 'day') : tr(varios, 'days')}`;
  const [yy, mm, dd] = top.date.split('-');

  // Coluna da direita: o total e as linhas.
  const RX = 640, RR = 960;
  put(F.display, String(cal.totalContributions), RX, 116, 92);
  put(F.text, tr('contribuições no último ano', 'contributions in the last year'), RX, 146, 17, {}, T.muted);
  const rows = [
    [tr('sequência atual', 'current streak'), plural(cur, 'dia', 'dias')],
    [tr('maior sequência', 'longest streak'), plural(best, 'dia', 'dias')],
    [tr('melhor dia', 'best day'), top.contributionCount ? tr(`${top.contributionCount} em ${dd}/${mm}/${yy}`, `${top.contributionCount} on ${mm}/${dd}/${yy}`) : tr('nenhum ainda', 'none yet')],
    [tr('repositórios públicos', 'public repositories'), String(u.repositories.totalCount)],
  ];
  const lines = rows.map(([k, v], i) => {
    const y = 200 + i * 46;
    put(F.text, k, RX, y, 16, {}, T.muted);
    put(F.semi, v, RR, y, 17, { anchor: 'end' });
    return `<rect x="${RX}" y="${y - 30}" width="${RR - RX}" height="1" fill="${T.line}"/>`;
  }).join('');

  // Embaixo: dias da semana e linguagens.
  put(F.semi, tr('por dia da semana', 'by weekday'), 40, 446, 16);
  const wmax = Math.max(1, ...wk);
  const bars = tr(['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']).map((n, i) => {
    const x = 40 + i * 74, bh = wk[i] ? Math.max(3, (wk[i] / wmax) * 52) : 1;
    put(F.text, n, x + 22, 546, 14, { anchor: 'middle' }, T.muted);
    if (wk[i]) put(F.semi, String(wk[i]), x + 22, 520 - bh - 7, 13, { anchor: 'middle' });
    return `<rect class="bar" style="animation-delay:${r2(1 + i * 0.06)}s" x="${x + 4}" y="${520 - bh}" width="36" height="${r1(bh)}" rx="2" fill="${wk[i] === wmax ? T.accent : T.violet}"/>`;
  }).join('');
  put(F.semi, tr('linguagens', 'languages'), RX, 446, 16);
  const swatch = [T.accent, T.violet, T.orchid, T.accentSoft, T.muted];
  let lx = RX;
  const seg = langs.map(([n, v], i) => {
    const w = ((RR - RX) * v) / ltot, x = lx; lx += w;
    const cx = RX + (i % 2) * 170, cy = 500 + Math.floor(i / 2) * 24;
    put(F.text, `${n === 'Outras' ? tr('Outras', 'Other') : n} ${Math.round((100 * v) / ltot)}%`, cx + 20, cy, 14);
    return `<rect class="seg" style="animation-delay:${r2(1.1 + i * 0.08)}s" x="${r1(x)}" y="462" width="${r1(Math.max(1, w - 2))}" height="12" fill="${swatch[i]}"/>`
      + `<rect x="${cx}" y="${cy - 11}" width="12" height="12" rx="2" fill="${swatch[i]}"/>`;
  }).join('');

  const css = `
    .col{animation:rise .9s ${T.expoOut} both}
    .bar{transform-box:fill-box;transform-origin:50% 100%;animation:up .8s ${T.expoOut} both}
    .seg{transform-box:fill-box;transform-origin:0 50%;animation:out .9s ${T.expoOut} both}
    @keyframes rise{from{transform:translateY(14px);opacity:0}}
    @keyframes up{from{transform:scaleY(0)}}
    @keyframes out{from{transform:scaleX(0)}}
    @media (prefers-reduced-motion:reduce){.col,.bar,.seg{animation:none}}`;
  const label = tr(`${cal.totalContributions} contribuições no último ano, sequência atual de ${plural(cur, 'dia', 'dias')} e maior de ${plural(best, 'dia', 'dias')}. `, `${cal.totalContributions} contributions in the last year, current streak of ${plural(cur, 'dia', 'dias')} and longest of ${plural(best, 'dia', 'dias')}. `)
    + `${tr('Linguagens', 'Languages')}: ${langs.map(([n, v]) => `${n} ${Math.round((100 * v) / ltot)}%`).join(', ')}.`;
  save('metricas.svg', svg(W, H, label, css, `${card(W, H)}\n${cols}\n${lines}${bars}${seg}\n${paths.join('\n')}`));
  }
  LANG = 'pt';
}

if (MODE === 'metricas') await metricas('cristianprevot05-web');
else {
  for (LANG of ['pt', 'en']) {
    topo();
    titulo('titulo-prazer', tr('MUITO PRAZER.', 'NICE TO MEET YOU.'), { h: 270, chips: [[tr('sistemas web', 'web systems'), T.violet, T.paper, 170, 222, -3], ['Rio de Janeiro', T.accent, T.ink, 420, 230, 4], [tr('código aberto', 'open source'), T.paper, T.ink, 620, 218, -2]] });
    fitas();
    titulo('titulo-projetos', tr('PROJETOS', 'PROJECTS'), { note: { text: tr('dá pra abrir o código', 'you can open the code'), x: 640, y: 92, arrow: arrowPath(800, 110, 850, 150, 830, 188) } });
    titulo('titulo-ferramentas', tr('FERRAMENTAS', 'TOOLS'));
    titulo('titulo-atividade', tr('ATIVIDADE', 'ACTIVITY'), { note: { text: tr('atualiza todo dia', 'updates every day'), x: 640, y: 96, rot: -4 } });
    contato();
  }
  LANG = 'pt';
  projeto('projeto-central', 'central.jpg', 1, 3, 'Tela inicial da Central de Comunicados: 118 clientes sem internet, status da rede nos últimos 30 dias e o resumo das quedas.');
  projeto('projeto-monitoramento', 'monitoramento.jpg', 2, 3, 'Dois painéis no Grafana: à esquerda, três eventos de OLT abertos, todos de PON perto do limite de ONUs; à direita, a fila de reparo de CTO vinda do IXC, sem OS no momento.');
  projeto('projeto-sofia', 'sofia.jpg', 3, 3, 'Tela da Sofia, o Agente FlexNet, com a mensagem de boas-vindas e o campo para a consulta técnica.');
  ferramentas();
}
