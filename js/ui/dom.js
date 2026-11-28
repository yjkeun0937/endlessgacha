// 화면 공통 부품: 요소 만들기, 아이콘, 별, 카드, 창과 메시지 박스
import { STAR_COLORS, starTier, NEED } from '../core/rules.js';
import { coinFullAt, formatFullAt } from '../core/coins.js';

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export function svgEl(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstChild;
}

export const fmt = new Intl.NumberFormat('ko-KR');
export const n = (v) => fmt.format(v);

// ------------------------------------------------------------ 아이콘 (기획서 '아이콘' 가안을 새로 그림)
const ticketPath = (w, hh, r) => {
  const c = 4, x0 = -w / 2, x1 = w / 2, y0 = -hh / 2, y1 = hh / 2;
  return `M${x0 + c} ${y0}H${x1 - c}Q${x1} ${y0} ${x1} ${y0 + c}V${-r}A${r} ${r} 0 0 0 ${x1} ${r}V${y1 - c}Q${x1} ${y1} ${x1 - c} ${y1}H${x0 + c}Q${x0} ${y1} ${x0} ${y1 - c}V${r}A${r} ${r} 0 0 0 ${x0} ${-r}V${y0 + c}Q${x0} ${y0} ${x0 + c} ${y0}Z`;
};

export const icons = {
  coin: (s = 26) => svgEl(`<svg width="${s}" height="${s}" viewBox="-26 -26 52 52" aria-label="골드코인"><circle r="24" fill="#F4C542" stroke="#9A6B00" stroke-width="3"/><circle r="17.5" fill="none" stroke="#B98300" stroke-width="2"/><text y="9" text-anchor="middle" font-size="25" font-weight="800" fill="#7A5300" font-family="Arial, sans-serif">G</text></svg>`),
  gem: (s = 24) => svgEl(`<svg width="${s}" height="${s}" viewBox="0 0 44 44" aria-label="다이아몬드"><polygon points="4,16 13,5 31,5 40,16 22,40" fill="#8FD3F5" stroke="#2A7FB8" stroke-width="2.6" stroke-linejoin="round"/><path d="M4 16H40M13 5L17 16L22 40L27 16L31 5" fill="none" stroke="#2A7FB8" stroke-width="1.6" stroke-linejoin="round"/><polygon points="17,16 22,5 27,16" fill="#D6F0FC"/></svg>`),
  gold: (s = 30) => svgEl(`<svg width="${s * 1.7}" height="${s}" viewBox="-50 -29 100 58" aria-label="금색 티켓"><path d="${ticketPath(94, 52, 8)}" fill="#F7CD4A" stroke="#9A6B00" stroke-width="3" stroke-linejoin="round"/><path d="${ticketPath(80, 40, 6)}" fill="none" stroke="#B98300" stroke-width="1.5" stroke-dasharray="4 3"/><text y="6" text-anchor="middle" font-size="16" font-weight="800" fill="#6B4A00" font-family="Arial, sans-serif" textLength="60" lengthAdjust="spacingAndGlyphs">✓ TICKET</text></svg>`),
  silver: (s = 30) => svgEl(`<svg width="${s * 1.7}" height="${s}" viewBox="-50 -29 100 58" aria-label="은색 티켓"><path d="${ticketPath(94, 52, 8)}" fill="#DDE2E9" stroke="#59606B" stroke-width="3" stroke-linejoin="round"/><path d="${ticketPath(80, 40, 6)}" fill="none" stroke="#8890A0" stroke-width="1.5" stroke-dasharray="4 3"/><text y="6" text-anchor="middle" font-size="16" font-weight="800" fill="#3F4652" font-family="Arial, sans-serif" textLength="60" lengthAdjust="spacingAndGlyphs">(?) TICKET</text></svg>`),
  piece: (s = 28) => svgEl(`<svg width="${s}" height="${s}" viewBox="290 62 62 64" aria-label="계통 뽑기 조각"><defs><clipPath id="pc${s}"><path d="M294 75Q294 70 299 70H313A9 9 0 1 1 327 70H341Q346 70 346 75V89A9 9 0 1 1 346 103V117Q346 122 341 122H299Q294 122 294 117V103A9 9 0 1 0 294 89Z"/></clipPath></defs><rect x="290" y="62" width="62" height="64" fill="#EDE6F8" clip-path="url(#pc${s})"/><g clip-path="url(#pc${s})"><path transform="translate(318 97) rotate(-30) scale(1.0)" d="${ticketPath(70, 40, 6)}" fill="#C9B6EC" stroke="#5B3F96" stroke-width="2.5" stroke-linejoin="round"/></g><path d="M294 75Q294 70 299 70H313A9 9 0 1 1 327 70H341Q346 70 346 75V89A9 9 0 1 1 346 103V117Q346 122 341 122H299Q294 122 294 117V103A9 9 0 1 0 294 89Z" fill="none" stroke="#5B3F96" stroke-width="3" stroke-linejoin="round"/></svg>`),
  home: (s = 26) => svgEl(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>`),
  full: (s = 26) => svgEl(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>`),
  gear: (s = 26) => svgEl(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`),
  // v0.8 화면 분할: 1 = 한 칸, 2 = 좌우 두 칸, 4 = 2×2
  split: (k, s = 24) => svgEl(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/>${k >= 2 ? '<path d="M12 4v16"/>' : ''}${k >= 4 ? '<path d="M3 12h18"/>' : ''}</svg>`),
  pause: (s = 22) => svgEl(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.2"/><rect x="14" y="4" width="5" height="16" rx="1.2"/></svg>`),
  play: (s = 22) => svgEl(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>`),
  reset: (s = 20) => svgEl(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>`),
};

// ------------------------------------------------------------ 별
// 둥근 끝의 별 하나 (기획서: 별의 뾰족한 끝 5개는 살짝 둥글게)
function starPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}
let clipSeq = 0;
// mode: 'card'(정수 현재 성급), 'avg'(평균, 0.5 단위로 내림), 'plain'(일반 흰 별)
export function stars(value, { size = 20, mode = 'card', count = 5, gap = 3 } = {}) {
  const tier = mode === 'avg' ? starTier(value) : Math.max(1, Math.min(5, Math.round(value)));
  const col = mode === 'plain' ? { line: '#9A9A9A', fill: '#FFFFFF' } : STAR_COLORS[tier];
  const filled = mode === 'avg' ? Math.floor(value * 2) / 2 : value;
  const r = size / 2 - 1;
  const w = count * size + (count - 1) * gap;
  let body = '';
  const id = `sc${++clipSeq}`;
  for (let i = 0; i < count; i++) {
    const cx = i * (size + gap) + size / 2, cy = size / 2;
    const pts = starPoints(cx, cy + 0.6, r);
    if (filled >= i + 1) body += `<polygon points="${pts}" fill="${col.fill}"/>`;
    else if (filled >= i + 0.5) body += `<clipPath id="${id}-${i}"><rect x="${cx - r - 1}" y="0" width="${r + 1}" height="${size}"/></clipPath><polygon points="${pts}" fill="${col.fill}" clip-path="url(#${id}-${i})"/>`;
    body += `<polygon points="${pts}" fill="none" stroke="${col.line}" stroke-width="${Math.max(1.2, size / 13)}" stroke-linejoin="round"/>`;
  }
  const el = svgEl(`<svg width="${w}" height="${size}" viewBox="0 0 ${w} ${size}">${body}</svg>`);
  return h('span', { class: 'stars' }, el);
}

export function avgStars(value, size = 20) {
  return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '10px' } },
    stars(value, { size, mode: 'avg' }), h('span', { class: 'num', style: { fontWeight: 700 } }, value.toFixed(1)));
}

// ------------------------------------------------------------ 카드
// opts.size: 카드 폭(px). opts.variant: 'full' | 'small' | 'mini'
export function cardEl(app, L, ci, star, opts = {}) {
  const c = L.cards[ci];
  const width = opts.size || 120;
  const variant = opts.variant || (width < 110 ? 'small' : 'full');
  const shown = star > 0 ? star : (opts.natalIfUnowned ? Math.max(1, c.s) : 0);
  const col = STAR_COLORS[Math.max(1, shown)];
  const isConn = c.c >= 0;
  const el = h('div', {
    class: `card ${variant}${isConn ? ' conn' : ''}${variant === 'small' && app.save.dev.hideSmallEn && width <= 70 ? ' hide-en' : ''}`,
    style: { fontSize: `${width / 10}px`, '--c-line': col.line, '--c-tint': col.tint },
  });
  el.style.setProperty('--c-line', col.line);
  el.style.setProperty('--c-tint', col.tint);
  if (variant !== 'mini') el.append(h('div', { class: 'cs' }, stars(shown, { size: width * 0.11, mode: 'card' })));
  // 긴 이름은 글자를 줄여 두 줄 안에 넣는다
  const len = [...c.n].length;
  const nmSize = variant === 'mini' ? null : len > 14 ? '0.92em' : len > 10 ? '1.08em' : null;
  el.append(h('div', { class: 'nm', style: nmSize ? { fontSize: nmSize } : null }, c.n), h('div', { class: 'en' }, c.e));
  el.append(spriteEl(app, L, ci));
  // 작은 카드는 아래 칸에 태생 성급만 보이므로, hideNatal이면 칸째 뺀다
  if (variant !== 'mini' && !(opts.hideNatal && variant === 'small' && !isConn)) {
    const tb = h('div', { class: 'tb' });
    if (isConn) tb.append(h('b', {}, '연결 카드'), h('span', {}, L.groups[c.c].n));
    else {
      // hideNatal: 위쪽 성급이 곧 태생 성급인 곳(뽑기 결과 요약)에서는 겹치는 태생 표시를 뺀다
      if (!opts.hideNatal) tb.append(h('b', {}, '태생', stars(c.s, { size: width * 0.085, count: c.s, gap: 1 })));
      tb.append(h('span', {}, c.i || ''), h('span', {}, L.groups[c.g].n));
    }
    el.append(tb);
    if (variant === 'full') el.append(h('div', { class: 'cr' }, '그림 임시 · 글 자동 생성'));
  }
  return el;
}

export function spriteEl(app, L, ci) {
  const sp = L.sprite;
  const p = L.cards[ci].p;
  const T = 4.6; // em
  const el = h('div', { class: 'img' });
  el.style.backgroundImage = `url(assets/sprites/${sp.sheet}-${app.save.dev.palette}.png)`;
  el.style.backgroundSize = `${sp.cols * T}em ${sp.rows * T}em`;
  el.style.backgroundPosition = `-${(p % sp.cols) * T}em -${Math.floor(p / sp.cols) * T}em`;
  return el;
}

// 아직 얻지 못한 카드: ? 아래에 태생 성급(별 수와 색, 얻은 카드 위쪽 성급 표시와 같은 크기), 연결 카드는 글자로
export function unknownCard(width, L, ci) {
  const c = L && ci != null ? L.cards[ci] : null;
  const isConn = c && c.c >= 0;
  const el = h('div', { class: `card unknown${isConn ? ' conn' : ''}`, style: { fontSize: `${width / 10}px` } }, h('div', { class: 'q' }, '?'));
  if (c) {
    el.append(isConn ? h('div', { class: 'uk-conn' }, '연결 카드')
      : h('div', { class: 'uk-stars' }, stars(c.s, { size: width * 0.11, count: c.s, mode: 'card' })));
  }
  return el;
}

// 조각 막대: 현재 성급 s, 조각 sh, (이번에 새로 찬 양 add)
export function shardBar(s, sh, add = 0) {
  if (s >= 5) return h('div', { class: 'maxtag' }, 'MAX');
  const need = NEED[s];
  const bar = h('div', { class: 'bar' },
    h('i', { class: 'new', style: { width: `${Math.min(100, ((sh + add) / need) * 100)}%` } }),
    h('i', { class: 'old', style: { width: `${(sh / need) * 100}%` } }));
  return bar;
}

// ------------------------------------------------------------ 창과 메시지 박스
// 고를 버튼이 없는 메시지 박스는 화면 아무 곳이나 누르면 닫힌다.
// tapToClose: 어디를 눌러도 닫힘. outside: 상자 바깥(누르기 시작과 뗀 곳이 모두 바깥)을 눌러야 닫힘
export function openOverlay(app, content, { tapToClose = false, outside = false, autoClose = 0, clear = false, onClose } = {}) {
  const ov = h('div', { class: `overlay${clear ? ' clear' : ''}` });
  ov.append(content);
  let closed = false;
  let timer;
  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    ov.remove();
    onClose && onClose();
  };
  if (tapToClose) ov.addEventListener('pointerup', (e) => { e.stopPropagation(); close(); });
  if (outside) {
    let downOutside = false;
    ov.addEventListener('pointerdown', (e) => { downOutside = e.target === ov; });
    ov.addEventListener('pointerup', (e) => { e.stopPropagation(); if (downOutside && e.target === ov) close(); downOutside = false; });
  }
  if (autoClose) timer = setTimeout(close, autoClose);
  app.stage.append(ov);
  return { el: ov, close };
}

export function messageBox(app, title, body, opts = {}) {
  return new Promise((resolve) => {
    const d = h('div', { class: 'dialog' }, title ? h('h2', {}, title) : null, h('div', { class: 'body' }, body),
      h('div', { class: 'hint' }, '아무 곳이나 누르면 닫힙니다'));
    openOverlay(app, d, { tapToClose: true, onClose: resolve, ...opts });
  });
}

// buttons: [{label, value, cls, disabled}]
export function dialog(app, title, body, buttons) {
  return new Promise((resolve) => {
    let ov;
    const btns = h('div', { class: 'btns' }, buttons.map((b) => h('button', {
      class: `btn ${b.cls || ''}`, disabled: b.disabled,
      onclick: () => { ov.close(); resolve(b.value); },
    }, b.label)));
    const d = h('div', { class: 'dialog' }, title ? h('h2', {}, title) : null, h('div', { class: 'body' }, body), btns);
    ov = openOverlay(app, d);
  });
}

export function toast(app, text, ms = 2200) {
  const t = h('div', { class: 'toast' }, text);
  app.stage.append(t);
  setTimeout(() => t.remove(), ms);
}

// 코인 개수를 누르면 '10초당 1회 충전' 작은 메시지 박스 (3초 또는 바깥을 누르면 닫힘)
export function coinHint(app, anchor, { showFull = false } = {}) {
  const pop = h('div', { class: 'popover' }, '10초당 1회 충전');
  if (showFull) {
    const at = coinFullAt(app.save.coin);
    pop.append(h('div', { class: 'num' }, at <= app.now() ? '충전 완료: 가득 참' : `충전 완료: ${formatFullAt(at)}`));
  }
  const ov = openOverlay(app, pop, { tapToClose: true, autoClose: 3000, clear: true });
  // 회전 상태에서도 맞도록 무대(논리) 좌표로 놓는다: 코인 표시 바로 아래 가운데
  let x = anchor.offsetWidth / 2, y = anchor.offsetHeight, e = anchor;
  while (e && e !== app.stage) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
  pop.style.left = `${x}px`;
  pop.style.top = `${y + 8}px`;
  pop.style.transform = 'translateX(-50%)';
  return ov;
}

export function coinLabel(app, { precise = false, size = 26, showFull = false } = {}) {
  const val = h('span', { class: 'num' });
  const box = h('span', { class: 'coinbox' }, icons.coin(size), val, h('span', { class: 'max' }, ` / ${app.fmtMax}`));
  box.addEventListener('click', () => coinHint(app, box, { showFull }));
  const update = () => { val.textContent = precise ? app.coinPrecise() : app.coinWhole(); };
  update();
  const off = app.onTick(update);
  return { el: box, off };
}
