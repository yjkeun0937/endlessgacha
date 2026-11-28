// v0.12 큰 계통의 시작 계통 고르기 창. 처음 뽑기 버튼을 누를 때 뜬다(처음 가진 가축 동물도, 새로 연 큰 계통도).
import { h, dialog, openOverlay, n } from '../ui/dom.js';
import { SMALL_COMPLETE_PIECES } from '../core/rules.js';

export async function pickStart(app, id) {
  const full = app.fullL(id);
  const si = await new Promise((resolve) => {
    let ov;
    const pick = (i) => { ov.close(); resolve(i); };
    const grid = h('div', { class: 'startgrid' }, full.starts.map((s, i) => h('button', { class: 'startpick', onclick: () => pick(i) },
      h('div', { class: 'nm' }, s.n),
      h('div', { class: 'cnt num' }, `카드 ${n(s.cards)}장 · 그룹 ${n(s.groups)}개`),
      h('div', { class: 'inf' }, s.i))));
    const d = h('div', { class: 'dialog startdlg' }, h('h2', {}, `시작 계통 고르기: ${full.name}`),
      h('div', { class: 'body' },
        `‘${full.name}’은 카드 ${n(full.cards.length)}장의 큰 계통입니다. 먼저 아래 시작 계통 가운데 하나로 시작합니다.`,
        h('br'), `시작 계통을 컴플리트하면 계통 뽑기 조각 ${SMALL_COMPLETE_PIECES}개를 받고, ‘${full.name}’ 전체로 넓어집니다.`),
      grid,
      h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => pick(-1) }, '나중에')));
    ov = openOverlay(app, d);
  });
  if (si < 0) return false;
  const s = full.starts[si];
  const ok = await dialog(app, '시작 계통', h('div', {}, h('b', {}, `‘${s.n}’`), `(카드 ${n(s.cards)}장)으로 시작합니다. 시작한 뒤에는 바꿀 수 없습니다.`),
    [{ label: '다시 고르기', value: false }, { label: '시작', value: true, cls: 'solid' }]);
  if (!ok) return pickStart(app, id);
  app.chooseStart(id, si);
  return true;
}

// 계통 단계 안내 한 줄 (뽑기 화면·도감 계통 정보에 쓴다). 전체 단계의 큰 계통·작은 계통은 크기만
export function phaseNote(app, id) {
  const full = app.fullL(id), L = app.L(id);
  const ph = app.phase(id);
  if (ph === 'start') {
    return h('div', { class: 'phasenote start' }, h('b', {}, `시작 계통: ${L.sub.name}`),
      ` · 카드 ${n(L.cards.length)}장 / 전체 ${n(full.cards.length)}장. 컴플리트하면 조각 ${SMALL_COMPLETE_PIECES}개를 받고 전체로 넓어집니다.`);
  }
  if (ph === 'choose') {
    return h('div', { class: 'phasenote choose' }, h('b', {}, '큰 계통'),
      ` · 처음 뽑을 때 시작 계통(${full.starts.map((s) => s.n).join(' / ')}) 가운데 하나를 고릅니다.`);
  }
  return h('div', { class: 'phasenote' }, full.size === 'small'
    ? `작은 계통 · 컴플리트하면 조각 ${SMALL_COMPLETE_PIECES}개` : '큰 계통 · 컴플리트하면 금색 티켓 1장');
}
