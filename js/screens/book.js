// 도감 화면: 왼쪽 계통 목록(아래에 잠긴 계통 버튼), 오른쪽 계통수. 그룹을 누르면 카드 목록(2×10),
// 얻은 카드를 누르면 글 팝업과 다이아몬드 변환 창이 함께 나온다.
import { h, icons, cardEl, avgStars, openOverlay, n } from '../ui/dom.js';
import { STAR_COLORS, NEED } from '../core/rules.js';
import { groupStats, convertUnit, maxConvert, shardsTo5, convertDiamonds, shardSegments } from '../core/game.js';
import { renderTree, makePanZoom } from '../ui/tree.js';
import { topbar, lineageList } from './common.js';
import { lockedWindow } from './open.js';
import { slotFor, groupCols } from './process.js';

export function bookScreen(app, root) {
  const tb = topbar(app);
  const right = h('div', { class: 'rightpanel' });
  const lockedBtn = h('button', { class: 'lockedbtn' });
  const footer = h('div', { class: 'addbtns' }, lockedBtn);
  const renderLocked = () => {
    lockedBtn.innerHTML = '';
    lockedBtn.append(h('div', { class: 't' }, '잠긴 계통'), h('div', { class: 'c num' }, `${app.lockedIds().length}개`));
  };
  lockedBtn.addEventListener('click', () => lockedWindow(app));
  renderLocked();
  const list = lineageList(app, 'book', { onSelect: () => showTree(), footer });
  root.append(tb.el, h('div', { class: 'split' }, list.el, right));

  let pz = null;
  function showTree() {
    right.innerHTML = '';
    const id = app.save.selected;
    const L = app.L(id), st = app.st(id);
    const wrap = h('div', { class: 'treewrap' });
    const tree = renderTree(L, st, { labels: true });
    wrap.append(tree.svg);
    right.append(wrap, h('div', { style: { position: 'absolute', left: '20px', bottom: '14px', fontSize: '16px', color: '#9A9A94', pointerEvents: 'none' } },
      '그룹을 누르면 카드 목록 · 끌어서 옮기기 · 휠이나 두 손가락으로 확대'));
    pz = makePanZoom(app, wrap, tree, (gi) => showGroup(gi));
    requestAnimationFrame(() => pz.fit());
  }

  function showGroup(gi, focusCi = -1) {
    right.innerHTML = '';
    const id = app.save.selected;
    const L = app.L(id), st = app.st(id);
    const g = L.groups[gi];
    const gs = groupStats(L, st, gi);
    const W = right.clientWidth || app.view.W - 344;
    const cw = Math.min(124, Math.floor((W - 60 - 9 * 12) / 10));
    const grid = h('div', { class: 'groupgrid', style: { gridTemplateColumns: `repeat(${groupCols(g.cards.length)}, auto)` } });
    const slots = new Map();
    for (const ci of g.cards) {
      const s = slotFor(app, L, ci, st.stars[ci], st.shards[ci], cw);
      s.el.style.cursor = st.stars[ci] > 0 ? 'pointer' : 'default';
      s.el.addEventListener('click', () => { if (st.stars[ci] > 0) inspect(ci); });
      slots.set(ci, s);
      grid.append(s.el);
    }
    const inspectBox = h('div', {});
    const head = h('div', { class: 'head' },
      h('h2', {}, g.n), avgStars(gs.avg, 20),
      h('span', { class: 'num', style: { fontSize: '18px', color: '#6A6A66' } }, `카드 ${gs.owned} / ${gs.total}`),
      gs.complete ? h('span', { style: { color: '#D99A00', fontWeight: 800, fontSize: '18px' } }, '컴플리트') : null,
      g.parent >= 0 ? h('button', { class: 'btn small', onclick: () => showGroup(g.parent) }, `↑ 상위 그룹: ${L.groups[g.parent].n}`) : null,
      h('button', { class: 'btn icon x', title: '계통수로', onclick: () => showTree() }, '×'));
    right.append(h('div', { class: 'cardlist' }, head, grid), inspectBox);

    function inspect(ci) {
      inspectBox.innerHTML = '';
      slots.forEach((s, k) => { s.card.style.outline = k === ci ? '4px solid #3D6BE0' : ''; s.card.style.outlineOffset = '3px'; });
      const c = L.cards[ci];
      const s = st.stars[ci];
      const col = STAR_COLORS[s];
      // 팝업 글: 3성 미만 요약, 3성 상세 일부, 4성 이상 전체
      const lines = s >= 4 ? c.t : s >= 3 ? c.t.slice(0, 2) : c.t.slice(0, 1);
      const lvl = s >= 4 ? '모든 내용' : s >= 3 ? '요약 + 상세 일부' : '요약';
      const pop = h('div', { class: 'popup' },
        h('h3', {}, `${c.n} · ${c.e}`, h('span', { class: 'lvl' }, `${s}성: ${lvl}`)),
        ...lines.filter(Boolean).map((t) => h('div', {}, t)),
        s < 4 ? h('div', { style: { color: '#888', fontSize: '15px', marginTop: '6px' } }, s < 3 ? '3성이 되면 상세 내용이 더 보입니다.' : '4성이 되면 모든 내용이 보입니다.') : null,
        h('div', { class: 'src' }, '출처: 그림 임시(자체 제작) · 글 데이터로 자동 생성 · 개 품종 이름과 분류 FCI'));
      pop.style.setProperty('--c-line', col.line);
      pop.style.setProperty('--c-tint', col.tint);
      const panel = h('div', { class: 'inspect' }, pop);
      if (c.c >= 0) {
        panel.append(h('div', { class: 'convert', style: { borderColor: '#CFCFC9', background: '#F6F6F2' } },
          h('div', { style: { fontWeight: 800 } }, '연결 카드'),
          h('div', { class: 'why' }, '연결 카드는 하위 그룹의 평균 성급으로 오르며 다이아몬드로 변환할 수 없습니다.'),
          h('div', { class: 'row' }, h('button', { class: 'btn small primary', onclick: () => showGroup(c.c) }, `↓ 하위 그룹: ${L.groups[c.c].n}`))));
      } else {
        panel.append(convertPanel(ci));
      }
      panel.append(h('button', { class: 'btn icon', style: { alignSelf: 'flex-start' }, title: '닫기', onclick: () => { inspectBox.innerHTML = ''; slots.forEach((x) => { x.card.style.outline = ''; }); } }, '×'));
      inspectBox.append(panel);
    }

    function convertPanel(ci) {
      const unit = convertUnit(L, ci);
      const s = st.stars[ci];
      const box = h('div', { class: 'convert' });
      const max = maxConvert(L, st, ci);
      let amt = max > 0 ? unit : 0;
      const amtEl = h('div', { class: 'amt num' });
      const resEl = h('div', { class: 'num', style: { fontWeight: 700 } });
      const prevEl = h('div', { style: { marginTop: '8px' } });
      const go = h('button', { class: 'btn small solid', style: { marginLeft: 'auto' } }, '변환');
      const minus = h('button', { class: 'btn small icon', style: { width: '44px' } }, '−');
      const plus = h('button', { class: 'btn small icon', style: { width: '44px' } }, '+');
      const maxB = h('button', { class: 'btn small' }, '최대');
      const draw = () => {
        amtEl.textContent = n(amt);
        resEl.textContent = `→ 조각 +${n(amt / unit || 0)}`;
        prevEl.innerHTML = '';
        if (s < 5) {
          const segs = shardSegments(s, st.shards[ci], amt / unit);
          const last = segs[segs.length - 1];
          const endStar = segs.filter((x) => x.breakthrough).length + s;
          const after = endStar >= 5 ? h('span', { class: 'maxtag' }, '5성 MAX') :
            h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
              h('span', {}, `변환 뒤 ${endStar}성`),
              h('div', { class: 'bar', style: { width: '200px' } },
                h('i', { class: 'new', style: { width: `${((last && last.star === endStar ? last.to : st.shards[ci]) / NEED[endStar]) * 100}%` } }),
                h('i', { class: 'old', style: { width: `${(endStar === s ? st.shards[ci] / NEED[s] : 0) * 100}%` } })),
              h('span', { class: 'bartext num' }, `${last && last.star === endStar ? last.to : st.shards[ci]}/${NEED[endStar]}`));
          prevEl.append(after);
        }
        minus.disabled = amt <= unit;
        plus.disabled = amt + unit > max;
        maxB.disabled = amt >= max;
        go.disabled = amt <= 0;
      };
      minus.onclick = () => { amt = Math.max(unit, amt - unit); draw(); };
      plus.onclick = () => { amt = Math.min(max, amt + unit); draw(); };
      maxB.onclick = () => { amt = max; draw(); };
      go.onclick = async () => {
        const r = convertDiamonds(L, st, ci, amt);
        if (!r) return;
        app.persistLin(id);
        list.refresh(); // 왼쪽 계통 버튼의 다이아몬드 수
        showGroup(gi, ci);
        // 돌파 연출과 연결 카드 성급 메시지 (아래 계층부터)
        if (r.s1 > r.s0) {
          const slot = rootSlot(ci);
          if (slot) {
            const b = h('div', { class: 'burst' });
            b.style.setProperty('--bc', STAR_COLORS[r.s1].fill);
            slot.prepend(b);
            slot.append(h('div', { class: 'tag', style: { color: STAR_COLORS[r.s1].line } }, '돌파!'));
          }
        }
        for (const u of r.upgrades) await connMessage(u);
      };
      box.append(
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, h('b', {}, '변환'),
          h('span', { style: { marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: '6px' }, class: 'num' }, '보유', icons.gem(18), n(st.dia), ' · 5성까지', icons.gem(18), n(shardsTo5(st, ci) * unit))),
      );
      if (s >= 5) box.append(h('div', { class: 'why' }, '5성(MAX) 카드는 변환할 수 없습니다.'));
      else if (max <= 0) box.append(h('div', { class: 'why' }, `다이아몬드가 모자랍니다. 이 카드는 ${n(unit)}개 단위로 조각 1개가 됩니다.`));
      else {
        box.append(h('div', { class: 'row' }, minus, amtEl, plus, maxB, resEl), prevEl, h('div', { class: 'row' },
          h('span', { class: 'why', style: { marginTop: 0 } }, `태생 ${L.cards[ci].s}성: ${n(unit)}개 = 조각 1개`), go));
        draw();
      }
      return box;
    }

    function rootSlot(ci) {
      const all = right.querySelectorAll('.slot');
      const idx = g.cards.indexOf(ci);
      return all[idx];
    }

    function connMessage(u) {
      return new Promise((resolve) => {
        const c = L.cards[u.ci];
        const d = h('div', { class: 'dialog' }, h('div', { class: 'msgcard' },
          cardEl(app, L, u.ci, u.to, { size: 150 }),
          h('div', { style: { fontSize: '26px', fontWeight: 700, maxWidth: '520px', lineHeight: 1.4 } }, `‘${c.n}’ 연결 카드가 ${u.to}성이 되었다`)),
        h('div', { class: 'hint' }, '아무 곳이나 누르면 닫힙니다'));
        openOverlay(app, d, { tapToClose: true, onClose: resolve });
      });
    }

    if (focusCi >= 0 && st.stars[focusCi] > 0) inspect(focusCi);
  }

  showTree();
  return { destroy: () => tb.off() };
}
