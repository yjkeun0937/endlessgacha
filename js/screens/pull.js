// 뽑기 화면: 왼쪽 계통 목록, 오른쪽 선택한 계통의 정보와 뽑기 버튼. 배경에 계통수가 희미하게 떠다닌다.
import { h, icons, dialog, n } from '../ui/dom.js';
import { isMaxed, rollDraws, resolvePull } from '../core/game.js';
import { lineageStatsEl } from '../ui/lininfo.js';
import { spendCoins, wholeCoins } from '../core/coins.js';
import { PULL_SIZES, DISCOVERY_RATE, COIN_UNIT } from '../core/rules.js';
import { buildWorld, makeCamera } from '../ui/world.js';
import { topbar, lineageList } from './common.js';
import { addButtons } from './open.js';
import { pickStart, phaseNote } from './startpick.js';

export function pullScreen(app, root) {
  const tb = topbar(app);
  const right = h('div', { class: 'rightpanel' });
  const adds = addButtons(app, () => list.refresh());
  const list = lineageList(app, 'pull', { onSelect: () => renderInfo(), footer: adds.el });
  root.append(tb.el, h('div', { class: 'split' }, list.el, right));

  let pullBtns = [];
  function renderInfo() {
    right.innerHTML = '';
    const id = app.save.selected;
    const L = app.L(id), st = app.st(id);
    // 배경: 이 계통의 계통수(이름 없이)가 희미하게 떠다닌다
    const bg = h('div', { class: 'bgtree nolabels' });
    const world = buildWorld(L, st, { labels: false });
    bg.append(world.el);
    requestAnimationFrame(() => { const c = makeCamera(bg, world.el); c.set(c.fitBoundsTarget(world.layout.bounds, 0, 1.0)); });
    const maxed = isMaxed(L, st);
    pullBtns = PULL_SIZES.map((k) => {
      const b = h('button', { class: 'pullbtn', disabled: maxed, onclick: () => confirmPull(k) },
        h('div', { class: 't' }, `${k}회`), h('div', { class: 'c' }, icons.coin(16), n(k)));
      b.dataset.k = k;
      return b;
    });
    right.append(bg, h('div', { class: 'lininfo' },
      h('h1', {}, L.name),
      phaseNote(app, id),
      h('div', { class: 'desc' }, L.desc),
      h('div', { class: 'flavor' }, L.flavor),
      lineageStatsEl(L, st)),
    h('div', { class: 'pullbtns' }, pullBtns));
    if (maxed) right.append(h('div', { class: 'pullnote' }, '모든 카드가 5성이라 더 뽑을 수 없습니다'));
    updateButtons();
  }

  // 골드코인이 모자라는 뽑기 버튼은 누를 수 없다
  function updateButtons() {
    const have = wholeCoins(app.coinUnits());
    const maxed = isMaxed(app.L(app.save.selected), app.st(app.save.selected));
    pullBtns.forEach((b) => { b.disabled = maxed || Number(b.dataset.k) > have; });
  }
  const offTick = app.onTick(updateButtons);

  async function confirmPull(k) {
    // 큰 계통을 처음 뽑을 때: 시작 계통부터 고른다
    if (app.phase(app.save.selected) === 'choose') {
      const chosen = await pickStart(app, app.save.selected);
      renderInfo();
      list.refresh();
      if (!chosen) return;
    }
    const cur = app.coinUnits();
    const ok = await dialog(app, `${k}회 뽑기`,
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', fontSize: '26px' } }, icons.coin(30),
        h('span', { class: 'num' }, `${n(wholeCoins(cur))} → ${n(wholeCoins(cur - k * COIN_UNIT))}`)),
      [{ label: '취소', value: false }, { label: '확인', value: true, cls: 'solid' }]);
    if (!ok) return;
    const now = app.now();
    const coin = spendCoins(app.save.coin, now, k);
    if (!coin) { updateButtons(); return; }
    const id = app.save.selected;
    const L = app.L(id), st = app.st(id);
    // 확인을 누른 순간 결과(획득, 조각, 돌파, 컴플리트)를 모두 계산해 저장한다. 두 화면은 보여 주기만 한다.
    const snapshot = { stars: st.stars.slice(), shards: st.shards.slice(), dia: st.dia };
    const rate = app.save.dev.discovery ?? DISCOVERY_RATE;
    const draws = rollDraws(L, k, Math.random, rate);
    const res = resolvePull(L, st, draws);
    app.save.coin = coin;
    app.save.stats.pulls += k;
    app.persistLin(id);
    app.applyRewards(id, res);
    app.persist();
    app.go('result', { id, res, snapshot });
  }

  renderInfo();
  return { destroy: () => { tb.off(); offTick(); } };
}
