// 계통 개방 창: [계통 선택 추가](금색 티켓), [계통 랜덤 추가](은색 티켓 / 조각 100개), 잠긴 계통 창(도감)
import { h, icons, dialog, messageBox, openOverlay, n } from '../ui/dom.js';
import { openLineage, openRandom } from '../core/game.js';
import { PIECES_PER_OPEN } from '../core/rules.js';

function openedMessage(app, id) {
  return messageBox(app, null, h('div', { style: { textAlign: 'center' } },
    h('div', { style: { fontSize: '22px', color: '#6A6A66' } }, '개방:'),
    h('div', { style: { fontSize: '40px', fontWeight: 800, marginTop: '6px' } }, app.L(id).name),
    app.phase(id) === 'choose' ? h('div', { style: { fontSize: '18px', color: '#6A6A66', marginTop: '10px' } }, '큰 계통입니다. 처음 뽑을 때 시작 계통을 고릅니다.') : null));
}

export function addButtons(app, onChange) {
  const box = h('div', { class: 'addbtns' });
  const render = () => {
    box.innerHTML = '';
    const t = app.save.tickets;
    const locked = app.lockedIds().length;
    const canSel = locked > 0 && t.gold > 0;
    const canRnd = locked > 0 && (t.silver > 0 || t.pieces >= PIECES_PER_OPEN);
    box.append(
      h('button', { class: `addbtn${canSel ? ' hot' : ''}`, disabled: !canSel, onclick: () => selectWindow(app, () => { render(); onChange(); }) },
        h('div', { class: 't' }, '계통 선택 추가'),
        h('div', { class: 'c' }, icons.gold(20), h('span', { class: 'num' }, `: ${n(t.gold)}/1`))),
      h('button', { class: `addbtn${canRnd ? ' hot' : ''}`, disabled: !canRnd, onclick: () => randomWindow(app, () => { render(); onChange(); }) },
        h('div', { class: 't' }, '계통 랜덤 추가'),
        h('div', { class: 'c' }, icons.silver(20), h('span', { class: 'num' }, `: ${n(t.silver)}/1`),
          h('span', { style: { width: '10px' } }), icons.piece(24), h('span', { class: 'num' }, `: ${n(t.pieces)}/${PIECES_PER_OPEN}`))),
    );
  };
  render();
  return { el: box, render };
}

// 계통 버튼: 이름 아래 줄에 계통 안의 카드 수
function linButton(app, id, onclick) {
  const L = app.fullL(id);
  return h('button', { class: 'linpick', onclick }, h('span', { class: 'nm' }, L.name),
    h('span', { class: 'cnt num' }, `${L.size === 'small' ? '작은' : '큰'} 계통 · 카드 ${n(L.cards.length)}장`));
}

async function selectWindow(app, done) {
  const ids = app.lockedIds();
  const chosen = await new Promise((resolve) => {
    let ov;
    const grid = h('div', { class: 'grid3' }, ids.map((id) => linButton(app, id, () => { ov.close(); resolve(id); })));
    const d = h('div', { class: 'dialog' }, h('h2', {}, '계통 선택 추가'),
      h('div', { class: 'body', style: { marginBottom: '12px' } }, '열 계통을 고르세요. 금색 티켓 1장을 씁니다.'), grid,
      h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => { ov.close(); resolve(null); } }, '취소')));
    ov = openOverlay(app, d);
  });
  if (!chosen) return;
  const ok = await dialog(app, '계통 열기', h('div', {}, '금색 티켓 1장으로 ', h('b', {}, `‘${app.L(chosen).name}’`), ' 계통을 엽니다.'),
    [{ label: '취소', value: false }, { label: '열기', value: true, cls: 'solid' }]);
  if (!ok) return;
  if (openLineage(app.save, chosen, 'gold')) {
    app.persist();
    done();
    await openedMessage(app, chosen);
  }
}

async function randomWindow(app, done) {
  const t = app.save.tickets;
  const via = await dialog(app, '계통 랜덤 추가', '무엇으로 열까요? 아직 열리지 않은 계통 하나가 무작위로 열립니다.', [
    { label: '취소', value: null },
    { label: h('span', { style: { display: 'inline-flex', gap: '8px', alignItems: 'center' } }, icons.silver(20), '은색 티켓 1장으로 열기'), value: 'silver', cls: 'primary', disabled: t.silver < 1 },
    { label: h('span', { style: { display: 'inline-flex', gap: '8px', alignItems: 'center' } }, icons.piece(24), `조각 ${PIECES_PER_OPEN}개로 열기`), value: 'pieces', cls: 'primary', disabled: t.pieces < PIECES_PER_OPEN },
  ]);
  if (!via) return;
  const id = openRandom(app.save, app.order, via, Math.random);
  if (id) {
    app.persist();
    done();
    await openedMessage(app, id);
  }
}

// 도감: 잠긴 계통 전체를 3열로, 누르면 소개와 카드·그룹 수
export function lockedWindow(app) {
  const ids = app.lockedIds();
  let ov;
  const body = h('div', {});
  const showList = () => {
    body.innerHTML = '';
    if (!ids.length) { body.append(h('div', { class: 'body' }, '잠긴 계통이 없습니다.')); return; }
    body.append(h('div', { class: 'grid3' }, ids.map((id) => linButton(app, id, () => showOne(id)))));
  };
  const showOne = (id) => {
    const L = app.fullL(id);
    body.innerHTML = '';
    body.append(h('div', { style: { minWidth: '760px' } },
      h('h3', { style: { fontSize: '30px', margin: '4px 0 12px' } }, L.name),
      h('div', { class: 'body', style: { color: '#555', fontStyle: 'italic' } }, L.flavor),
      h('div', { class: 'body', style: { marginTop: '16px' } }, `${L.size === 'small' ? '작은' : '큰'} 계통 · 카드 ${n(L.cards.length)}장 · 그룹 ${n(L.groups.length)}개`),
      L.starts && L.starts.length ? h('div', { class: 'body', style: { marginTop: '8px' } }, `시작 계통: ${L.starts.map((x) => `${x.n}(${n(x.cards)}장)`).join(' · ')}`) : null,
      h('div', { class: 'btns', style: { justifyContent: 'flex-start' } }, h('button', { class: 'btn small', onclick: showList }, '← 목록'))));
  };
  showList();
  const d = h('div', { class: 'dialog' }, h('h2', {}, `잠긴 계통 (${ids.length}개)`), body,
    h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => ov.close() }, '닫기')));
  ov = openOverlay(app, d);
}
