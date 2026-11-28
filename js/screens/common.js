// 뽑기 화면과 도감 화면이 함께 쓰는 부품: 위쪽 막대, 계통 목록(정렬 포함)
import { h, icons, avgStars, coinLabel, n } from '../ui/dom.js';
import { lineageStats, allTo5 } from '../core/game.js';
import { defaultSort } from '../core/save.js';

export function topbar(app, extra = []) {
  const coin = coinLabel(app);
  const bar = h('div', { class: 'topbar' },
    h('button', { class: 'btn small', onclick: () => app.go('start') }, icons.home(22), '홈'),
    coin.el, ...extra);
  return { el: bar, off: coin.off };
}

const SORTS = [['order', '연 순서'], ['name', '이름'], ['rate', '수집률'], ['avg', '평균 성급']];

function sortIds(app, ids, sort) {
  const key = (id) => {
    const L = app.L(id), st = app.st(id);
    if (sort.by === 'name') return L.name;
    if (sort.by === 'order') return app.save.opened.indexOf(id);
    const s = lineageStats(L, st);
    return sort.by === 'rate' ? s.owned / s.total : s.avg;
  };
  const arr = ids.map((id) => ({ id, k: key(id) }));
  arr.sort((a, b) => (typeof a.k === 'string' ? a.k.localeCompare(b.k, 'ko') : a.k - b.k) || app.save.opened.indexOf(a.id) - app.save.opened.indexOf(b.id));
  if (sort.dir === 'desc') arr.reverse();
  return arr.map((x) => x.id);
}

// which: 'pull' | 'book' (두 화면의 정렬은 따로 기억된다)
export function lineageList(app, which, { onSelect, footer }) {
  const panel = h('div', { class: 'leftpanel' });
  const list = h('div', { class: `linlist ${which}` });
  const sort = app.save.sort[which];
  const selBy = h('select', { 'aria-label': '정렬 기준' }, SORTS.map(([v, t]) => h('option', { value: v, selected: sort.by === v }, t)));
  const selDir = h('select', { 'aria-label': '정렬 방향' }, h('option', { value: 'asc', selected: sort.dir === 'asc' }, '오름차순'), h('option', { value: 'desc', selected: sort.dir === 'desc' }, '내림차순'));
  const reset = h('button', { class: 'btn', title: '기본값으로', onclick: () => { app.save.sort[which] = defaultSort(); selBy.value = 'order'; selDir.value = 'asc'; app.persist(); refresh(); } }, icons.reset(18));
  selBy.addEventListener('change', () => { app.save.sort[which].by = selBy.value; app.persist(); refresh(); });
  selDir.addEventListener('change', () => { app.save.sort[which].dir = selDir.value; app.persist(); refresh(); });
  panel.append(h('div', { class: 'sortbar' }, h('span', { class: 'label' }, '계통'), selBy, selDir, reset), list);
  if (footer) panel.append(footer);

  function refresh() {
    list.innerHTML = '';
    for (const id of sortIds(app, app.openedIds(), app.save.sort[which])) {
      const L = app.L(id), st = app.st(id);
      const s = lineageStats(L, st);
      const cls = `linbtn${s.allComplete ? ' gold' : ''}${app.save.selected === id ? ' sel' : ''}`;
      const pick = () => { app.save.selected = id; app.persist(); refresh(); onSelect(id); };
      let b;
      if (which === 'book') {
        // 도감: 다이아는 오른쪽 위, 오른쪽 아래에는 그룹·카드 수.
        // 모은 다이아로 모든 카드를 5성으로 만들 수 있으면 다이아가 반짝이고 ‘모든 카드 5성 돌파 가능’이 깜빡인다
        const can = allTo5(L, st).possible;
        b = h('button', { class: `${cls} book${can ? ' can5' : ''}`, onclick: pick },
          can ? h('div', { class: 'can5tag' }, '모든 카드 5성 돌파 가능') : null,
          h('div', { class: 'top' }, h('div', { class: 'nm' }, L.name),
            h('span', { class: `dia num${can ? ' blink' : ''}` }, icons.gem(16), n(st.dia))),
          h('div', { class: 'row' }, avgStars(s.avg, 16),
            h('span', { class: 'cnt num' }, `${app.phase(id) === 'start' ? '시작 · ' : ''}그룹 ${n(L.groups.length)} / 카드 ${n(L.cards.length)}`)));
      } else {
        b = h('button', { class: cls, onclick: pick },
          h('div', { class: 'nm' }, L.name),
          h('div', { class: 'row' }, avgStars(s.avg, 16),
            h('span', { class: 'dia num' }, icons.gem(16), n(st.dia))));
      }
      list.append(b);
    }
  }
  refresh();
  return { el: panel, refresh };
}
