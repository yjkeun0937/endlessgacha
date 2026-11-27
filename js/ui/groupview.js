// 그룹 카드 묶음: 머리줄(이름·카드 수·평균 성급) + 카드 격자(5장까지 한 줄, 6장부터 두 줄로 가장 좁게).
// 뽑기 후 처리와 도감이 함께 쓴다. 계통수 노드 안에 넣을 때는 이 고유 크기로 만든 뒤 노드에 맞게 줄인다.
import { h, cardEl, unknownCard, avgStars } from './dom.js';
import { NEED } from '../core/rules.js';
import { groupStats } from '../core/game.js';

export const CONTENT_CARD_W = 128;

export function groupCols(count) {
  return count <= 5 ? count : Math.ceil(count / 2);
}

export function barEl(s, from, to) {
  if (s >= 5) return h('div', { class: 'maxtag' }, 'MAX');
  const need = NEED[s];
  return h('div', { class: 'bar' },
    h('i', { class: 'new', style: { width: `${(to / need) * 100}%` } }),
    h('i', { class: 'old', style: { width: `${(from / need) * 100}%` } }));
}

export function slotFor(app, L, ci, s, sh, cw) {
  const card = s > 0 ? cardEl(app, L, ci, s, { size: cw, variant: cw < 100 ? 'small' : 'full' }) : unknownCard(cw, L, ci);
  const status = h('div', { class: 'status' });
  if (s > 0 && L.cards[ci].c < 0) {
    status.append(barEl(s, sh, 0), h('div', { class: 'bartext num' }, s >= 5 ? '' : `${sh}/${NEED[s]}`));
  }
  const el = h('div', { class: 'slot', style: { width: `${cw}px` } }, card, status);
  el.dataset.ci = ci;
  return { el, card, status };
}

// 반환: { el, slots: Map(ci → slot), renderSub() }
export function groupContent(app, L, st, gi, { cw = CONTENT_CARD_W, header = true } = {}) {
  const g = L.groups[gi];
  const grid = h('div', { class: 'groupgrid', style: { gridTemplateColumns: `repeat(${groupCols(g.cards.length)}, auto)` } });
  const slots = new Map();
  for (const ci of g.cards) {
    const s = slotFor(app, L, ci, st.stars[ci], st.shards[ci], cw);
    slots.set(ci, s);
    grid.append(s.el);
  }
  const sub = h('div', { class: 'gsub' });
  const renderSub = () => {
    const gs = groupStats(L, st, gi);
    sub.innerHTML = '';
    sub.append(h('span', { class: 'num' }, `카드 ${gs.owned} / ${gs.total}`), avgStars(gs.avg, 18));
    if (gs.complete) sub.append(h('span', { style: { color: '#D99A00', fontWeight: 800 } }, '컴플리트'));
  };
  renderSub();
  const el = h('div', { class: 'gview' }, header ? h('div', { class: 'ghead' }, h('h2', {}, g.n), sub) : null, grid);
  el.dataset.g = gi;
  return { el, slots, renderSub, grid };
}
